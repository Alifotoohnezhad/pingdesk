-- =============================================================================
-- PingDesk Migration 0005 (Forward-Only Pre-Staging Completion):
-- 1. L-1: Remove allowed_domains from public anon get_public_widget_bootstrap RPC
-- 2. C-1: Add service_role-only get_widget_embed_csp_domains RPC for dynamic CSP
-- 3. M-2: Allow SIGNUP_VERIFY purpose in auth_otp_challenges
-- 4. C-2: Atomic team invitation inspection & acceptance RPCs + site status/domain RPCs
-- 5. M-1: Atomic workspace & site creation RPCs recording initial widget v1 history & audit
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. L-1: Minimize Public Widget Bootstrap RPC (NO site_domains exposed to anon)
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_public_widget_bootstrap(TEXT);

CREATE OR REPLACE FUNCTION public.get_public_widget_bootstrap(p_site_key TEXT)
RETURNS TABLE (
  site_name TEXT,
  published_version INTEGER,
  published_config JSONB,
  departments JSONB
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_site_id UUID;
  v_site_name TEXT;
BEGIN
  IF p_site_key IS NULL OR p_site_key !~ '^pk_(live|test)_[a-zA-Z0-9_-]{8,64}$' THEN
    RETURN;
  END IF;

  SELECT s.id, s.name INTO v_site_id, v_site_name
  FROM public.sites s
  JOIN public.workspaces w ON w.id = s.workspace_id
  WHERE s.site_key = p_site_key
    AND s.status = 'ACTIVE'
    AND w.status = 'ACTIVE';

  IF v_site_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    v_site_name,
    COALESCE(wc.published_version, 0),
    wc.published_config,
    COALESCE(
      (
        SELECT pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'id', d.id,
            'name', d.name,
            'description', d.description,
            'emoji', d.emoji,
            'color', d.color,
            'greeting_message', d.greeting_message
          )
          ORDER BY d.sort_order ASC
        )
        FROM public.departments d
        WHERE d.site_id = v_site_id
          AND d.is_enabled = TRUE
      ),
      '[]'::JSONB
    )
  FROM (SELECT 1) AS _one
  LEFT JOIN public.widget_configs wc ON wc.site_id = v_site_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_widget_bootstrap(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_widget_bootstrap(TEXT) TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2. C-1: Server-Only Widget Embed CSP Domains Resolver (service_role ONLY)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_widget_embed_csp_domains(p_site_key TEXT)
RETURNS TABLE (
  site_active BOOLEAN,
  allowed_domains JSONB
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_site_id UUID;
BEGIN
  IF p_site_key IS NULL OR p_site_key !~ '^pk_(live|test)_[a-zA-Z0-9_-]{8,64}$' THEN
    RETURN QUERY SELECT FALSE, '[]'::JSONB;
    RETURN;
  END IF;

  SELECT s.id INTO v_site_id
  FROM public.sites s
  JOIN public.workspaces w ON w.id = s.workspace_id
  WHERE s.site_key = p_site_key
    AND s.status = 'ACTIVE'
    AND w.status = 'ACTIVE';

  IF v_site_id IS NULL THEN
    RETURN QUERY SELECT FALSE, '[]'::JSONB;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    TRUE,
    COALESCE(
      (
        SELECT pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'hostname', sd.hostname,
            'allowSubdomains', sd.allow_subdomains
          )
        )
        FROM public.site_domains sd
        WHERE sd.site_id = v_site_id
      ),
      '[]'::JSONB
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_widget_embed_csp_domains(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_widget_embed_csp_domains(TEXT) TO service_role;

-- -----------------------------------------------------------------------------
-- 3. M-2: Allow SIGNUP_VERIFY Purpose in auth_otp_challenges
-- -----------------------------------------------------------------------------
ALTER TABLE public.auth_otp_challenges
  DROP CONSTRAINT IF EXISTS auth_otp_challenges_purpose_check;

ALTER TABLE public.auth_otp_challenges
  ADD CONSTRAINT auth_otp_challenges_purpose_check
  CHECK (purpose IN ('LOGIN_OTP', 'PASSWORD_RECOVERY', 'SIGNUP_VERIFY'));

-- -----------------------------------------------------------------------------
-- 4. C-2: Atomic Team Invitation Inspection & Acceptance RPCs
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.inspect_site_invitation_by_hash(p_token_hash TEXT)
RETURNS TABLE (
  status TEXT,
  role TEXT,
  email TEXT,
  workspace_name TEXT,
  workspace_slug TEXT,
  site_name TEXT,
  expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_inv RECORD;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN QUERY SELECT 'NOT_FOUND'::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  SELECT
    i.role,
    i.email,
    i.expires_at,
    i.accepted_at,
    i.revoked_at,
    w.name AS ws_name,
    w.slug AS ws_slug,
    w.status AS ws_status,
    s.name AS s_name,
    s.status AS s_status
  INTO v_inv
  FROM public.site_invitations i
  JOIN public.workspaces w ON w.id = i.workspace_id
  JOIN public.sites s ON s.id = i.site_id AND s.workspace_id = i.workspace_id
  WHERE i.token_hash = p_token_hash;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  IF v_inv.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT 'REVOKED'::TEXT, v_inv.role, v_inv.email, v_inv.ws_name, v_inv.ws_slug, v_inv.s_name, v_inv.expires_at;
    RETURN;
  END IF;

  IF v_inv.accepted_at IS NOT NULL THEN
    RETURN QUERY SELECT 'ALREADY_ACCEPTED'::TEXT, v_inv.role, v_inv.email, v_inv.ws_name, v_inv.ws_slug, v_inv.s_name, v_inv.expires_at;
    RETURN;
  END IF;

  IF v_inv.expires_at <= pg_catalog.now() THEN
    RETURN QUERY SELECT 'EXPIRED'::TEXT, v_inv.role, v_inv.email, v_inv.ws_name, v_inv.ws_slug, v_inv.s_name, v_inv.expires_at;
    RETURN;
  END IF;

  IF v_inv.ws_status <> 'ACTIVE' OR v_inv.s_status <> 'ACTIVE' THEN
    RETURN QUERY SELECT 'TENANT_INACTIVE'::TEXT, v_inv.role, v_inv.email, v_inv.ws_name, v_inv.ws_slug, v_inv.s_name, v_inv.expires_at;
    RETURN;
  END IF;

  RETURN QUERY SELECT 'VALID'::TEXT, v_inv.role, v_inv.email, v_inv.ws_name, v_inv.ws_slug, v_inv.s_name, v_inv.expires_at;
END;
$$;

REVOKE ALL ON FUNCTION public.inspect_site_invitation_by_hash(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_site_invitation_by_hash(TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.accept_site_invitation_atomic(p_token_hash TEXT)
RETURNS TABLE (
  outcome TEXT,
  workspace_id UUID,
  workspace_slug TEXT,
  site_id UUID,
  role TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
#variable_conflict use_column
DECLARE
  v_caller_uid UUID := auth.uid();
  v_caller_email TEXT;
  v_inv public.site_invitations%ROWTYPE;
  v_ws_status TEXT;
  v_ws_slug TEXT;
  v_site_status TEXT;
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN QUERY SELECT 'UNAUTHORIZED'::TEXT, NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN QUERY SELECT 'NOT_FOUND'::TEXT, NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  SELECT pg_catalog.lower(p.email) INTO v_caller_email
  FROM public.profiles p
  WHERE p.id = v_caller_uid;

  IF v_caller_email IS NULL THEN
    RETURN QUERY SELECT 'UNAUTHORIZED'::TEXT, NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  SELECT * INTO v_inv
  FROM public.site_invitations i
  WHERE i.token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::TEXT, NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  IF v_inv.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT 'REVOKED'::TEXT, NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  IF v_inv.accepted_at IS NOT NULL THEN
    RETURN QUERY SELECT 'ALREADY_ACCEPTED'::TEXT, NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  IF v_inv.expires_at <= pg_catalog.now() THEN
    RETURN QUERY SELECT 'EXPIRED'::TEXT, NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  IF pg_catalog.lower(v_inv.email) <> v_caller_email THEN
    RETURN QUERY SELECT 'EMAIL_MISMATCH'::TEXT, NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  SELECT w.status, w.slug, s.status INTO v_ws_status, v_ws_slug, v_site_status
  FROM public.workspaces w
  JOIN public.sites s ON s.workspace_id = w.id AND s.id = v_inv.site_id
  WHERE w.id = v_inv.workspace_id;

  IF v_ws_status IS DISTINCT FROM 'ACTIVE' OR v_site_status IS DISTINCT FROM 'ACTIVE' THEN
    RETURN QUERY SELECT 'TENANT_INACTIVE'::TEXT, NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  UPDATE public.site_invitations
  SET accepted_at = pg_catalog.now()
  WHERE id = v_inv.id;

  INSERT INTO public.workspace_members (workspace_id, user_id, role, status)
  VALUES (v_inv.workspace_id, v_caller_uid, v_inv.role, 'ACTIVE')
  ON CONFLICT (workspace_id, user_id) DO UPDATE
  SET
    status = 'ACTIVE',
    role = CASE
      WHEN public.workspace_members.role = 'OWNER' THEN 'OWNER'
      WHEN public.workspace_members.role = 'ADMIN' AND EXCLUDED.role <> 'OWNER' THEN 'ADMIN'
      ELSE EXCLUDED.role
    END,
    updated_at = pg_catalog.now();

  INSERT INTO public.site_members (workspace_id, site_id, user_id, role, status)
  VALUES (v_inv.workspace_id, v_inv.site_id, v_caller_uid, v_inv.role, 'ACTIVE')
  ON CONFLICT (workspace_id, site_id, user_id) DO UPDATE
  SET
    status = 'ACTIVE',
    role = EXCLUDED.role,
    updated_at = pg_catalog.now();

  INSERT INTO public.audit_logs (
    workspace_id, site_id, actor_user_id, action, resource_type, resource_id, metadata
  )
  VALUES (
    v_inv.workspace_id,
    v_inv.site_id,
    v_caller_uid,
    'team.invitation_accepted',
    'site_invitation',
    v_inv.id::TEXT,
    pg_catalog.jsonb_build_object('role', v_inv.role)
  );

  RETURN QUERY SELECT 'ACCEPTED'::TEXT, v_inv.workspace_id, v_ws_slug, v_inv.site_id, v_inv.role;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_site_invitation_atomic(TEXT) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.accept_site_invitation_atomic(TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. C-2: Atomic Site Status & Domain Management RPCs (authenticated OWNER/ADMIN)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_site_status_atomic(
  p_workspace_id UUID,
  p_site_id UUID,
  p_status TEXT
)
RETURNS TABLE (
  id UUID,
  status TEXT,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
#variable_conflict use_column
DECLARE
  v_caller_uid UUID := auth.uid();
  v_prev_status TEXT;
  v_updated_at TIMESTAMPTZ;
BEGIN
  IF v_caller_uid IS NULL THEN
    RAISE EXCEPTION 'Forbidden: authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_status NOT IN ('ACTIVE', 'PAUSED', 'ARCHIVED') THEN
    RAISE EXCEPTION 'Invalid site status' USING ERRCODE = '22023';
  END IF;

  -- Require ACTIVE workspace + ACTIVE OWNER/ADMIN workspace membership (so PAUSED sites can be reactivated safely)
  IF NOT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    JOIN public.workspaces w ON w.id = wm.workspace_id
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = v_caller_uid
      AND wm.status = 'ACTIVE'
      AND wm.role IN ('OWNER', 'ADMIN')
      AND w.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Forbidden: workspace OWNER or ADMIN role required' USING ERRCODE = '42501';
  END IF;

  SELECT s.status INTO v_prev_status
  FROM public.sites s
  WHERE s.id = p_site_id
    AND s.workspace_id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Site not found in workspace' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.sites s
  SET status = p_status, updated_at = pg_catalog.now()
  WHERE s.id = p_site_id
    AND s.workspace_id = p_workspace_id
  RETURNING s.updated_at INTO v_updated_at;

  INSERT INTO public.audit_logs (
    workspace_id, site_id, actor_user_id, action, resource_type, resource_id, metadata
  )
  VALUES (
    p_workspace_id,
    p_site_id,
    v_caller_uid,
    'site.status_updated',
    'site',
    p_site_id::TEXT,
    pg_catalog.jsonb_build_object('from', v_prev_status, 'to', p_status)
  );

  RETURN QUERY SELECT p_site_id, p_status, v_updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.update_site_status_atomic(UUID, UUID, TEXT) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.update_site_status_atomic(UUID, UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.manage_site_domain_atomic(
  p_workspace_id UUID,
  p_site_id UUID,
  p_action TEXT,
  p_hostname TEXT,
  p_allow_subdomains BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  id UUID,
  hostname TEXT,
  allow_subdomains BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
#variable_conflict use_column
DECLARE
  v_caller_uid UUID := auth.uid();
  v_norm TEXT := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_hostname, '')));
  v_row public.site_domains%ROWTYPE;
BEGIN
  IF v_caller_uid IS NULL OR NOT public.has_site_role(p_site_id, ARRAY['OWNER', 'ADMIN']) THEN
    RAISE EXCEPTION 'Forbidden: active site OWNER or ADMIN role required' USING ERRCODE = '42501';
  END IF;

  IF p_action NOT IN ('add', 'remove') THEN
    RAISE EXCEPTION 'Invalid domain action' USING ERRCODE = '22023';
  END IF;

  IF pg_catalog.char_length(v_norm) NOT BETWEEN 3 AND 253 OR v_norm !~ '^[a-z0-9.-]+$' THEN
    RAISE EXCEPTION 'Invalid hostname format' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.sites s
    WHERE s.id = p_site_id AND s.workspace_id = p_workspace_id AND s.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Active site not found in workspace' USING ERRCODE = 'P0002';
  END IF;

  IF p_action = 'add' THEN
    INSERT INTO public.site_domains (workspace_id, site_id, hostname, allow_subdomains)
    VALUES (p_workspace_id, p_site_id, v_norm, COALESCE(p_allow_subdomains, FALSE))
    ON CONFLICT (site_id, hostname) DO UPDATE
    SET allow_subdomains = EXCLUDED.allow_subdomains
    RETURNING * INTO v_row;

    INSERT INTO public.audit_logs (
      workspace_id, site_id, actor_user_id, action, resource_type, resource_id, metadata
    )
    VALUES (
      p_workspace_id, p_site_id, v_caller_uid, 'site.domain_added', 'site_domain', v_row.id::TEXT,
      pg_catalog.jsonb_build_object('hostname', v_norm, 'allowSubdomains', v_row.allow_subdomains)
    );

    RETURN QUERY SELECT v_row.id, v_row.hostname, v_row.allow_subdomains;
  ELSE
    DELETE FROM public.site_domains sd
    WHERE sd.workspace_id = p_workspace_id
      AND sd.site_id = p_site_id
      AND sd.hostname = v_norm
    RETURNING * INTO v_row;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Domain not found on site' USING ERRCODE = 'P0002';
    END IF;

    INSERT INTO public.audit_logs (
      workspace_id, site_id, actor_user_id, action, resource_type, resource_id, metadata
    )
    VALUES (
      p_workspace_id, p_site_id, v_caller_uid, 'site.domain_removed', 'site_domain', v_row.id::TEXT,
      pg_catalog.jsonb_build_object('hostname', v_norm)
    );

    RETURN QUERY SELECT v_row.id, v_row.hostname, v_row.allow_subdomains;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.manage_site_domain_atomic(UUID, UUID, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.manage_site_domain_atomic(UUID, UUID, TEXT, TEXT, BOOLEAN) TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. M-1: Atomic Workspace & Site Creation RPCs with Widget Version 1 History & Audit
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_workspace_atomic(
  p_owner_user_id UUID,
  p_name TEXT,
  p_slug TEXT,
  p_initial_site_name TEXT,
  p_initial_site_key TEXT,
  p_initial_domain TEXT,
  p_default_widget_config JSONB,
  p_enabled_dept_keys TEXT[] DEFAULT ARRAY['sales', 'technical', 'billing', 'general']
)
RETURNS TABLE (
  workspace_id UUID,
  workspace_name TEXT,
  workspace_slug TEXT,
  site_id UUID,
  site_name TEXT,
  site_key TEXT,
  site_status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_ws_id UUID;
  v_site_id UUID;
  v_widget_cfg_id UUID;
  v_enabled TEXT[] := COALESCE(p_enabled_dept_keys, ARRAY['sales', 'technical', 'billing', 'general']);
BEGIN
  IF p_owner_user_id IS NULL THEN
    RAISE EXCEPTION 'Owner user id is required' USING ERRCODE = '22023';
  END IF;

  IF NOT public.validate_widget_config_jsonb(p_default_widget_config) THEN
    RAISE EXCEPTION 'Initial widget configuration failed schema validation' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.workspaces (name, slug, status, created_by)
  VALUES (p_name, p_slug, 'ACTIVE', p_owner_user_id)
  RETURNING id INTO v_ws_id;

  INSERT INTO public.workspace_members (workspace_id, user_id, role, status)
  VALUES (v_ws_id, p_owner_user_id, 'OWNER', 'ACTIVE');

  INSERT INTO public.workspace_subscriptions (workspace_id, plan_id, status)
  VALUES (v_ws_id, 'FREE', 'ACTIVE');

  INSERT INTO public.sites (workspace_id, name, site_key, status)
  VALUES (v_ws_id, p_initial_site_name, p_initial_site_key, 'ACTIVE')
  RETURNING id INTO v_site_id;

  INSERT INTO public.site_members (workspace_id, site_id, user_id, role, status)
  VALUES (v_ws_id, v_site_id, p_owner_user_id, 'OWNER', 'ACTIVE');

  IF p_initial_domain IS NOT NULL AND pg_catalog.btrim(p_initial_domain) <> '' THEN
    INSERT INTO public.site_domains (workspace_id, site_id, hostname, allow_subdomains)
    VALUES (v_ws_id, v_site_id, pg_catalog.lower(pg_catalog.btrim(p_initial_domain)), FALSE);
  END IF;

  INSERT INTO public.departments (
    workspace_id, site_id, name, description, emoji, color, is_default, is_custom, is_enabled, sort_order
  )
  VALUES
    (v_ws_id, v_site_id, 'فروش و مشاوره خرید', 'راهنمایی برای انتخاب پلن، تخفیف‌ها و ثبت سفارش', '💼', '#6366F1', TRUE, FALSE, 'sales' = ANY(v_enabled), 1),
    (v_ws_id, v_site_id, 'پشتیبانی فنی و باگ', 'رفع خطاهای سایت، نصب اسکریپت و مشکلات فنی', '🛠️', '#22D3EE', TRUE, FALSE, 'technical' = ANY(v_enabled), 2),
    (v_ws_id, v_site_id, 'امور مالی و فاکتور', 'پیگیری پرداخت‌ها، استرداد وجه و صدور فاکتور', '💳', '#10B981', TRUE, FALSE, 'billing' = ANY(v_enabled), 3),
    (v_ws_id, v_site_id, 'مشاوره دوره‌ها و آموزش', 'سوالات مربوط به سرفصل‌ها، دسترسی دوره و مدرک', '🎓', '#F59E0B', TRUE, FALSE, 'courses' = ANY(v_enabled), 4),
    (v_ws_id, v_site_id, 'پشتیبانی عمومی', 'سایر سوالات، پیشنهادات و همکاری تجاری', '💬', '#A855F7', TRUE, FALSE, 'general' = ANY(v_enabled), 5);

  INSERT INTO public.widget_configs (
    workspace_id, site_id, draft_config, published_config, published_version, updated_by
  )
  VALUES (
    v_ws_id, v_site_id, p_default_widget_config, p_default_widget_config, 1, p_owner_user_id
  )
  RETURNING id INTO v_widget_cfg_id;

  -- M-1: Record immutable v1 snapshot so Rollback to v1 always succeeds
  INSERT INTO public.widget_config_versions (
    widget_config_id, workspace_id, site_id, version_number, config_snapshot, published_by
  )
  VALUES (
    v_widget_cfg_id, v_ws_id, v_site_id, 1, p_default_widget_config, p_owner_user_id
  );

  INSERT INTO public.audit_logs (
    workspace_id, site_id, actor_user_id, action, resource_type, resource_id, metadata
  )
  VALUES
    (v_ws_id, NULL, p_owner_user_id, 'workspace.created', 'workspace', v_ws_id::TEXT, '{}'::JSONB),
    (v_ws_id, v_site_id, p_owner_user_id, 'widget.published', 'widget_config', v_widget_cfg_id::TEXT, pg_catalog.jsonb_build_object('version', 1, 'action', 'initial'));

  RETURN QUERY SELECT v_ws_id, p_name, p_slug, v_site_id, p_initial_site_name, p_initial_site_key, 'ACTIVE'::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.create_workspace_atomic(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_workspace_atomic(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT[]) TO service_role;

CREATE OR REPLACE FUNCTION public.create_site_atomic(
  p_workspace_id UUID,
  p_actor_user_id UUID,
  p_actor_role TEXT,
  p_name TEXT,
  p_site_key TEXT,
  p_hostname TEXT,
  p_default_widget_config JSONB
)
RETURNS TABLE (
  id UUID,
  workspace_id UUID,
  name TEXT,
  site_key TEXT,
  status TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_site public.sites%ROWTYPE;
  v_widget_cfg_id UUID;
BEGIN
  IF p_actor_user_id IS NULL OR p_actor_role NOT IN ('OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Forbidden: workspace OWNER or ADMIN role required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.workspaces w
    JOIN public.workspace_members wm ON wm.workspace_id = w.id
    WHERE w.id = p_workspace_id
      AND w.status = 'ACTIVE'
      AND wm.user_id = p_actor_user_id
      AND wm.status = 'ACTIVE'
      AND wm.role IN ('OWNER', 'ADMIN')
  ) THEN
    RAISE EXCEPTION 'Forbidden: active workspace membership required' USING ERRCODE = '42501';
  END IF;

  IF NOT public.validate_widget_config_jsonb(p_default_widget_config) THEN
    RAISE EXCEPTION 'Initial widget configuration failed schema validation' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.sites (workspace_id, name, site_key, status)
  VALUES (p_workspace_id, p_name, p_site_key, 'ACTIVE')
  RETURNING * INTO v_site;

  INSERT INTO public.site_members (workspace_id, site_id, user_id, role, status)
  VALUES (p_workspace_id, v_site.id, p_actor_user_id, p_actor_role, 'ACTIVE');

  IF p_hostname IS NOT NULL AND pg_catalog.btrim(p_hostname) <> '' THEN
    INSERT INTO public.site_domains (workspace_id, site_id, hostname, allow_subdomains)
    VALUES (p_workspace_id, v_site.id, pg_catalog.lower(pg_catalog.btrim(p_hostname)), FALSE);
  END IF;

  INSERT INTO public.departments (
    workspace_id, site_id, name, description, emoji, color, is_default, is_custom, is_enabled, sort_order
  )
  VALUES
    (p_workspace_id, v_site.id, 'فروش و مشاوره خرید', 'راهنمایی برای انتخاب پلن، تخفیف‌ها و ثبت سفارش', '💼', '#6366F1', TRUE, FALSE, TRUE, 1),
    (p_workspace_id, v_site.id, 'پشتیبانی فنی و باگ', 'رفع خطاهای سایت، نصب اسکریپت و مشکلات فنی', '🛠️', '#22D3EE', TRUE, FALSE, TRUE, 2),
    (p_workspace_id, v_site.id, 'امور مالی و فاکتور', 'پیگیری پرداخت‌ها، استرداد وجه و صدور فاکتور', '💳', '#10B981', TRUE, FALSE, TRUE, 3),
    (p_workspace_id, v_site.id, 'مشاوره دوره‌ها و آموزش', 'سوالات مربوط به سرفصل‌ها، دسترسی دوره و مدرک', '🎓', '#F59E0B', TRUE, FALSE, FALSE, 4),
    (p_workspace_id, v_site.id, 'پشتیبانی عمومی', 'سایر سوالات، پیشنهادات و همکاری تجاری', '💬', '#A855F7', TRUE, FALSE, TRUE, 5);

  INSERT INTO public.widget_configs (
    workspace_id, site_id, draft_config, published_config, published_version, updated_by
  )
  VALUES (
    p_workspace_id, v_site.id, p_default_widget_config, p_default_widget_config, 1, p_actor_user_id
  )
  RETURNING public.widget_configs.id INTO v_widget_cfg_id;

  -- M-1: Record immutable v1 snapshot so Rollback to v1 always succeeds
  INSERT INTO public.widget_config_versions (
    widget_config_id, workspace_id, site_id, version_number, config_snapshot, published_by
  )
  VALUES (
    v_widget_cfg_id, p_workspace_id, v_site.id, 1, p_default_widget_config, p_actor_user_id
  );

  INSERT INTO public.audit_logs (
    workspace_id, site_id, actor_user_id, action, resource_type, resource_id, metadata
  )
  VALUES
    (p_workspace_id, v_site.id, p_actor_user_id, 'site.created', 'site', v_site.id::TEXT, '{}'::JSONB),
    (p_workspace_id, v_site.id, p_actor_user_id, 'widget.published', 'widget_config', v_widget_cfg_id::TEXT, pg_catalog.jsonb_build_object('version', 1, 'action', 'initial'));

  RETURN QUERY SELECT v_site.id, v_site.workspace_id, v_site.name, v_site.site_key, v_site.status, v_site.created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.create_site_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_site_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, JSONB) TO service_role;
