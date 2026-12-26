-- =============================================================================
-- PingDesk Migration 0004 (Forward-Only Final Security Remediation):
-- 1. Non-destructive schema refinements:
--    - outbox_events observability & lease columns (processed_at, last_error, locked_at, locked_by)
--    - widget_configs draft/published separation (published_config nullable, published_version >= 0)
--    - audit_logs database-enforced idempotency unique index for outbox events
--    - partial index on messages for fast non-internal SSE incremental queries
-- 2. Authoritative membership & access helpers (SET search_path = pg_catalog):
--    - Enforce BOTH active workspace (w.status = 'ACTIVE' & wm.status = 'ACTIVE')
--      AND active site (s.status = 'ACTIVE' & sm.status = 'ACTIVE') — blocks PAUSED & ARCHIVED
-- 3. Strict database-side widget config schema validation (matches widgetConfigDtoSchema 1:1)
-- 4. Database-enforced integrity triggers:
--    - profiles immutable id/email protection
--    - departments default-protection & immutable system flags (is_default, is_custom)
--    - messages -> conversations atomic sync (GREATEST timestamp, no internal-note leakage)
-- 5. Hardened SECURITY DEFINER RPCs:
--    - consume_otp_challenge_atomic, consume_rate_limit_atomic, claim_outbox_events (service_role ONLY)
--    - update_conversation_atomic, save_widget_draft_atomic, publish_widget_config_atomic,
--      get_site_analytics_summary (authenticated ONLY)
--    - get_public_widget_bootstrap (anon, authenticated, service_role — public fields ONLY)
-- 6. Strict schema, table, column, sequence, function & ALTER DEFAULT PRIVILEGES boundaries
-- 7. Complete tenant-isolated & assigned-scoped RLS + Realtime + Storage policies
--
-- Rollback Considerations:
-- - All column additions use ADD COLUMN IF NOT EXISTS and are non-destructive.
-- - Dropping NOT NULL on widget_configs.published_config is backward-compatible with existing rows.
-- - Forward-fix is strongly preferred over rolling back to 0003 (which had permissive bypasses).
-- =============================================================================

REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- -----------------------------------------------------------------------------
-- 1. Non-Destructive Schema Additions & Indexes
-- -----------------------------------------------------------------------------
ALTER TABLE public.outbox_events
  ADD COLUMN IF NOT EXISTS processed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_error TEXT,
  ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS locked_by TEXT;

CREATE INDEX IF NOT EXISTS idx_outbox_stale_processing
  ON public.outbox_events (locked_at)
  WHERE status = 'PROCESSING';

-- Separate Draft from Published: a brand-new draft has published_config = NULL, published_version = 0
ALTER TABLE public.widget_configs
  ALTER COLUMN published_config DROP NOT NULL;

ALTER TABLE public.widget_configs
  DROP CONSTRAINT IF EXISTS widget_configs_published_version_check;

ALTER TABLE public.widget_configs
  ADD CONSTRAINT widget_configs_published_version_check CHECK (published_version >= 0);

-- Real PostgreSQL UNIQUE constraint for Outbox Audit Log Idempotency
CREATE UNIQUE INDEX IF NOT EXISTS idx_audit_logs_outbox_idempotency
  ON public.audit_logs ((metadata->>'outboxIdempotencyKey'))
  WHERE metadata ? 'outboxIdempotencyKey';

-- Partial index accelerating public Widget SSE incremental polling (excludes internal notes)
CREATE INDEX IF NOT EXISTS idx_messages_public_conv_seq
  ON public.messages (conversation_id, seq_number ASC)
  WHERE is_internal_note = FALSE;

-- -----------------------------------------------------------------------------
-- 2. Authoritative Membership & Access Helpers (SET search_path = pg_catalog)
--    Strictly require w.status = 'ACTIVE', wm.status = 'ACTIVE',
--    s.status = 'ACTIVE' (blocks PAUSED and ARCHIVED), and sm.status = 'ACTIVE'.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_workspace_member(p_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    JOIN public.workspaces w
      ON w.id = wm.workspace_id
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = auth.uid()
      AND wm.status = 'ACTIVE'
      AND w.status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_site_member(p_site_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.site_members sm
    JOIN public.workspace_members wm
      ON wm.workspace_id = sm.workspace_id
     AND wm.user_id = sm.user_id
    JOIN public.workspaces w
      ON w.id = sm.workspace_id
    JOIN public.sites s
      ON s.id = sm.site_id
     AND s.workspace_id = sm.workspace_id
    WHERE sm.site_id = p_site_id
      AND sm.user_id = auth.uid()
      AND sm.status = 'ACTIVE'
      AND wm.status = 'ACTIVE'
      AND w.status = 'ACTIVE'
      AND s.status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_site_role(p_site_id UUID, p_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.site_members sm
    JOIN public.workspace_members wm
      ON wm.workspace_id = sm.workspace_id
     AND wm.user_id = sm.user_id
    JOIN public.workspaces w
      ON w.id = sm.workspace_id
    JOIN public.sites s
      ON s.id = sm.site_id
     AND s.workspace_id = sm.workspace_id
    WHERE sm.site_id = p_site_id
      AND sm.user_id = auth.uid()
      AND sm.status = 'ACTIVE'
      AND wm.status = 'ACTIVE'
      AND w.status = 'ACTIVE'
      AND s.status = 'ACTIVE'
      AND sm.role = ANY(p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_conversation(p_conversation_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversations c
    JOIN public.site_members sm
      ON sm.workspace_id = c.workspace_id
     AND sm.site_id = c.site_id
     AND sm.user_id = auth.uid()
    JOIN public.workspace_members wm
      ON wm.workspace_id = c.workspace_id
     AND wm.user_id = auth.uid()
    JOIN public.workspaces w
      ON w.id = c.workspace_id
    JOIN public.sites s
      ON s.id = c.site_id
     AND s.workspace_id = c.workspace_id
    WHERE c.id = p_conversation_id
      AND sm.status = 'ACTIVE'
      AND wm.status = 'ACTIVE'
      AND w.status = 'ACTIVE'
      AND s.status = 'ACTIVE'
      AND (
        sm.role IN ('OWNER', 'ADMIN', 'SUPERVISOR')
        OR c.assigned_agent_id = auth.uid()
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_site_conversation(
  p_site_id UUID,
  p_conversation_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversations c
    WHERE c.id = p_conversation_id
      AND c.site_id = p_site_id
      AND public.can_access_conversation(c.id)
  );
$$;

-- -----------------------------------------------------------------------------
-- 3. Strict Database-Side Widget Config JSONB Schema Validator (1:1 with Zod)
--    Rejects unknown keys, missing keys, nested objects, bad colors, bad enums,
--    non-integer/out-of-range numbers, wrong types, and oversized payloads.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_widget_config_jsonb(p_config JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog
AS $$
DECLARE
  v_allowed_keys CONSTANT TEXT[] := ARRAY[
    'brandHex',
    'opacity',
    'widgetTheme',
    'launcherStyle',
    'position',
    'offsetX',
    'offsetY',
    'borderRadius',
    'headerTitle',
    'welcomeMessage',
    'enableDeptRouting',
    'enableOfflineForm',
    'enableAttachments',
    'enableTeamAvatars',
    'showBranding'
  ];
  v_key TEXT;
  v_key_count INTEGER := 0;
  v_num NUMERIC;
  v_str TEXT;
BEGIN
  IF p_config IS NULL
     OR pg_catalog.jsonb_typeof(p_config) <> 'object'
     OR pg_catalog.octet_length(p_config::TEXT) > 16384 THEN
    RETURN FALSE;
  END IF;

  -- Reject any unknown key and count exact keys
  FOR v_key IN SELECT k FROM pg_catalog.jsonb_object_keys(p_config) AS k LOOP
    IF NOT (v_key = ANY(v_allowed_keys)) THEN
      RETURN FALSE;
    END IF;
    v_key_count := v_key_count + 1;
  END LOOP;

  -- All 15 canonical keys are mandatory (rejects {} or partial objects)
  IF v_key_count <> pg_catalog.array_length(v_allowed_keys, 1) THEN
    RETURN FALSE;
  END IF;

  -- brandHex: strict 6-digit hex color
  IF pg_catalog.jsonb_typeof(p_config->'brandHex') <> 'string'
     OR (p_config->>'brandHex') !~ '^#[0-9a-fA-F]{6}$' THEN
    RETURN FALSE;
  END IF;

  -- opacity: integer 25..100
  IF pg_catalog.jsonb_typeof(p_config->'opacity') <> 'number' THEN
    RETURN FALSE;
  END IF;
  v_num := (p_config->>'opacity')::NUMERIC;
  IF pg_catalog.floor(v_num) <> v_num OR v_num < 25 OR v_num > 100 THEN
    RETURN FALSE;
  END IF;

  -- widgetTheme: dark | light
  IF pg_catalog.jsonb_typeof(p_config->'widgetTheme') <> 'string'
     OR (p_config->>'widgetTheme') NOT IN ('dark', 'light') THEN
    RETURN FALSE;
  END IF;

  -- launcherStyle: bubble | squircle | pill | card | tab
  IF pg_catalog.jsonb_typeof(p_config->'launcherStyle') <> 'string'
     OR (p_config->>'launcherStyle') NOT IN ('bubble', 'squircle', 'pill', 'card', 'tab') THEN
    RETURN FALSE;
  END IF;

  -- position: end | start
  IF pg_catalog.jsonb_typeof(p_config->'position') <> 'string'
     OR (p_config->>'position') NOT IN ('end', 'start') THEN
    RETURN FALSE;
  END IF;

  -- offsetX: integer 8..64
  IF pg_catalog.jsonb_typeof(p_config->'offsetX') <> 'number' THEN
    RETURN FALSE;
  END IF;
  v_num := (p_config->>'offsetX')::NUMERIC;
  IF pg_catalog.floor(v_num) <> v_num OR v_num < 8 OR v_num > 64 THEN
    RETURN FALSE;
  END IF;

  -- offsetY: integer 8..64
  IF pg_catalog.jsonb_typeof(p_config->'offsetY') <> 'number' THEN
    RETURN FALSE;
  END IF;
  v_num := (p_config->>'offsetY')::NUMERIC;
  IF pg_catalog.floor(v_num) <> v_num OR v_num < 8 OR v_num > 64 THEN
    RETURN FALSE;
  END IF;

  -- borderRadius: integer 8..28
  IF pg_catalog.jsonb_typeof(p_config->'borderRadius') <> 'number' THEN
    RETURN FALSE;
  END IF;
  v_num := (p_config->>'borderRadius')::NUMERIC;
  IF pg_catalog.floor(v_num) <> v_num OR v_num < 8 OR v_num > 28 THEN
    RETURN FALSE;
  END IF;

  -- headerTitle: trimmed string 2..60
  IF pg_catalog.jsonb_typeof(p_config->'headerTitle') <> 'string' THEN
    RETURN FALSE;
  END IF;
  v_str := pg_catalog.btrim(p_config->>'headerTitle');
  IF pg_catalog.char_length(v_str) < 2 OR pg_catalog.char_length(v_str) > 60 THEN
    RETURN FALSE;
  END IF;

  -- welcomeMessage: trimmed string 2..240
  IF pg_catalog.jsonb_typeof(p_config->'welcomeMessage') <> 'string' THEN
    RETURN FALSE;
  END IF;
  v_str := pg_catalog.btrim(p_config->>'welcomeMessage');
  IF pg_catalog.char_length(v_str) < 2 OR pg_catalog.char_length(v_str) > 240 THEN
    RETURN FALSE;
  END IF;

  -- Booleans: strict JSON boolean type (rejects strings/numbers/objects)
  IF pg_catalog.jsonb_typeof(p_config->'enableDeptRouting') <> 'boolean'
     OR pg_catalog.jsonb_typeof(p_config->'enableOfflineForm') <> 'boolean'
     OR pg_catalog.jsonb_typeof(p_config->'enableAttachments') <> 'boolean'
     OR pg_catalog.jsonb_typeof(p_config->'enableTeamAvatars') <> 'boolean'
     OR pg_catalog.jsonb_typeof(p_config->'showBranding') <> 'boolean' THEN
    RETURN FALSE;
  END IF;

  RETURN TRUE;
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. Database-Enforced Integrity Triggers
-- -----------------------------------------------------------------------------

-- 4a. Protect immutable columns on public.profiles
CREATE OR REPLACE FUNCTION public.protect_profile_immutable_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Direct modification of profile id or email is forbidden'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protect_immutable ON public.profiles;
CREATE TRIGGER trg_profiles_protect_immutable
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_immutable_columns();

-- 4b. Protect default departments from deletion and system flags from tampering
CREATE OR REPLACE FUNCTION public.protect_department_system_invariants()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF auth.uid() IS NOT NULL AND (OLD.is_default = TRUE OR OLD.is_custom = FALSE) THEN
      RAISE EXCEPTION 'Default departments cannot be deleted'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF auth.uid() IS NOT NULL THEN
      IF NEW.is_default IS DISTINCT FROM OLD.is_default
         OR NEW.is_custom IS DISTINCT FROM OLD.is_custom
         OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
         OR NEW.site_id IS DISTINCT FROM OLD.site_id THEN
        RAISE EXCEPTION 'System department flags and tenant identifiers are immutable'
          USING ERRCODE = '42501';
      END IF;
    END IF;
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_departments_protect_defaults ON public.departments;
CREATE TRIGGER trg_departments_protect_defaults
  BEFORE UPDATE OR DELETE ON public.departments
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_department_system_invariants();

-- 4c. Atomically sync conversation metadata on non-internal message insert
--     - Never leaks internal notes into last_message_preview or first_response_at
--     - Monotonic last_message_at via GREATEST (backdated messages never rewind preview/timestamp)
--     - Atomic rollback with parent INSERT if update fails
CREATE OR REPLACE FUNCTION public.sync_conversation_on_message_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.is_internal_note = FALSE THEN
    UPDATE public.conversations
    SET
      last_message_preview = CASE
        WHEN NEW.created_at >= last_message_at THEN pg_catalog.left(NEW.content, 140)
        ELSE last_message_preview
      END,
      last_message_at = GREATEST(last_message_at, NEW.created_at),
      first_response_at = CASE
        WHEN NEW.sender_type = 'AGENT' AND first_response_at IS NULL THEN NEW.created_at
        ELSE first_response_at
      END,
      updated_at = GREATEST(updated_at, NEW.created_at)
    WHERE id = NEW.conversation_id
      AND workspace_id = NEW.workspace_id
      AND site_id = NEW.site_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_sync_conversation ON public.messages;
CREATE TRIGGER trg_messages_sync_conversation
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_conversation_on_message_insert();

-- -----------------------------------------------------------------------------
-- 5. Hardened SECURITY DEFINER RPCs (SET search_path = pg_catalog)
-- -----------------------------------------------------------------------------

-- 5a. Atomic OTP Verification RPC (service_role ONLY)
CREATE OR REPLACE FUNCTION public.consume_otp_challenge_atomic(
  p_challenge_id UUID,
  p_expected_hmac TEXT
)
RETURNS TABLE (
  outcome TEXT,
  user_id UUID,
  attempts_used INTEGER,
  max_attempts INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_row public.auth_otp_challenges%ROWTYPE;
BEGIN
  IF p_challenge_id IS NULL OR p_expected_hmac IS NULL OR p_expected_hmac !~ '^[0-9a-f]{64}$' THEN
    RETURN QUERY SELECT 'INVALID'::TEXT, NULL::UUID, 0, 5;
    RETURN;
  END IF;

  SELECT * INTO v_row
  FROM public.auth_otp_challenges
  WHERE id = p_challenge_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::TEXT, NULL::UUID, 0, 5;
    RETURN;
  END IF;

  IF v_row.consumed_at IS NOT NULL OR v_row.invalidated_at IS NOT NULL THEN
    RETURN QUERY SELECT 'CONSUMED'::TEXT, NULL::UUID, v_row.attempts, v_row.max_attempts;
    RETURN;
  END IF;

  IF v_row.expires_at <= pg_catalog.now() THEN
    UPDATE public.auth_otp_challenges SET invalidated_at = pg_catalog.now() WHERE id = v_row.id;
    RETURN QUERY SELECT 'EXPIRED'::TEXT, NULL::UUID, v_row.attempts, v_row.max_attempts;
    RETURN;
  END IF;

  IF v_row.attempts >= v_row.max_attempts THEN
    UPDATE public.auth_otp_challenges SET invalidated_at = pg_catalog.now() WHERE id = v_row.id;
    RETURN QUERY SELECT 'LOCKED'::TEXT, NULL::UUID, v_row.attempts, v_row.max_attempts;
    RETURN;
  END IF;

  IF v_row.otp_hmac = p_expected_hmac THEN
    UPDATE public.auth_otp_challenges
    SET consumed_at = pg_catalog.now(), attempts = v_row.attempts + 1
    WHERE id = v_row.id;
    RETURN QUERY SELECT 'VERIFIED'::TEXT, v_row.user_id, v_row.attempts + 1, v_row.max_attempts;
    RETURN;
  ELSE
    UPDATE public.auth_otp_challenges
    SET
      attempts = v_row.attempts + 1,
      invalidated_at = CASE WHEN v_row.attempts + 1 >= v_row.max_attempts THEN pg_catalog.now() ELSE NULL END
    WHERE id = v_row.id;
    RETURN QUERY SELECT
      CASE WHEN v_row.attempts + 1 >= v_row.max_attempts THEN 'LOCKED'::TEXT ELSE 'INVALID'::TEXT END,
      NULL::UUID,
      v_row.attempts + 1,
      v_row.max_attempts;
    RETURN;
  END IF;
END;
$$;

-- 5b. Distributed Sliding-Window Rate Limiter RPC (service_role ONLY)
CREATE OR REPLACE FUNCTION public.consume_rate_limit_atomic(
  p_bucket_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
)
RETURNS TABLE (
  allowed BOOLEAN,
  remaining INTEGER,
  retry_after_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
  v_window_start TIMESTAMPTZ;
  v_expires_at TIMESTAMPTZ;
  v_count INTEGER;
BEGIN
  IF p_bucket_key IS NULL OR pg_catalog.char_length(p_bucket_key) = 0 OR p_limit < 1 OR p_window_seconds < 1 THEN
    RETURN QUERY SELECT FALSE, 0, 60;
    RETURN;
  END IF;

  v_window_start := pg_catalog.to_timestamp(
    pg_catalog.floor(EXTRACT(EPOCH FROM v_now) / p_window_seconds) * p_window_seconds
  );
  v_expires_at := v_window_start + pg_catalog.make_interval(secs => p_window_seconds);

  INSERT INTO public.rate_limit_buckets (bucket_key, window_start, request_count, expires_at)
  VALUES (p_bucket_key, v_window_start, 1, v_expires_at)
  ON CONFLICT (bucket_key, window_start)
  DO UPDATE SET request_count = public.rate_limit_buckets.request_count + 1
  RETURNING request_count INTO v_count;

  IF v_count <= p_limit THEN
    RETURN QUERY SELECT TRUE, GREATEST(0, p_limit - v_count), 0;
  ELSE
    RETURN QUERY SELECT
      FALSE,
      0,
      GREATEST(1, pg_catalog.ceil(EXTRACT(EPOCH FROM (v_expires_at - v_now)))::INTEGER);
  END IF;
END;
$$;

-- 5c. Atomic Conversation Update RPC (authenticated ONLY)
DROP FUNCTION IF EXISTS public.update_conversation_atomic(
  UUID, UUID, UUID, INTEGER, UUID, TEXT, UUID, BOOLEAN, UUID, TEXT
);
DROP FUNCTION IF EXISTS public.update_conversation_atomic(
  UUID, UUID, UUID, INTEGER, UUID, TEXT, UUID, BOOLEAN, UUID, BOOLEAN, TEXT, TEXT[]
);

CREATE OR REPLACE FUNCTION public.update_conversation_atomic(
  p_workspace_id UUID,
  p_site_id UUID,
  p_conversation_id UUID,
  p_expected_version INTEGER,
  p_actor_user_id UUID,
  p_new_status TEXT DEFAULT NULL,
  p_new_agent_id UUID DEFAULT NULL,
  p_unassign BOOLEAN DEFAULT FALSE,
  p_new_department_id UUID DEFAULT NULL,
  p_clear_department BOOLEAN DEFAULT FALSE,
  p_new_priority TEXT DEFAULT NULL,
  p_new_tags TEXT[] DEFAULT NULL
)
RETURNS TABLE (
  outcome TEXT,
  current_version INTEGER,
  status TEXT,
  assigned_agent_id UUID,
  department_id UUID,
  priority TEXT,
  tags TEXT[]
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_caller_uid UUID := auth.uid();
  v_actor_role TEXT;
  v_conv public.conversations%ROWTYPE;
  v_next_status TEXT;
  v_next_agent UUID;
  v_next_dept UUID;
  v_next_priority TEXT;
  v_next_tags TEXT[];
  v_transition_ok BOOLEAN := TRUE;
  v_tag TEXT;
BEGIN
  IF v_caller_uid IS NULL OR p_actor_user_id IS DISTINCT FROM v_caller_uid THEN
    RETURN QUERY SELECT 'FORBIDDEN'::TEXT, 0, NULL::TEXT, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT[];
    RETURN;
  END IF;

  -- Strictly require ACTIVE workspace AND ACTIVE site (blocks PAUSED and ARCHIVED)
  SELECT sm.role INTO v_actor_role
  FROM public.site_members sm
  JOIN public.workspace_members wm
    ON wm.workspace_id = sm.workspace_id
   AND wm.user_id = sm.user_id
  JOIN public.workspaces w
    ON w.id = sm.workspace_id
  JOIN public.sites s
    ON s.id = sm.site_id
   AND s.workspace_id = sm.workspace_id
  WHERE sm.workspace_id = p_workspace_id
    AND sm.site_id = p_site_id
    AND sm.user_id = v_caller_uid
    AND sm.status = 'ACTIVE'
    AND wm.status = 'ACTIVE'
    AND w.status = 'ACTIVE'
    AND s.status = 'ACTIVE';

  IF v_actor_role IS NULL OR v_actor_role = 'VIEWER' THEN
    RETURN QUERY SELECT 'FORBIDDEN'::TEXT, 0, NULL::TEXT, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT[];
    RETURN;
  END IF;

  IF (p_unassign OR p_new_agent_id IS NOT NULL)
     AND v_actor_role NOT IN ('OWNER', 'ADMIN', 'SUPERVISOR') THEN
    RETURN QUERY SELECT 'FORBIDDEN'::TEXT, 0, NULL::TEXT, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT[];
    RETURN;
  END IF;

  IF p_new_priority IS NOT NULL
     AND v_actor_role NOT IN ('OWNER', 'ADMIN', 'SUPERVISOR') THEN
    RETURN QUERY SELECT 'FORBIDDEN'::TEXT, 0, NULL::TEXT, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT[];
    RETURN;
  END IF;

  IF p_new_priority IS NOT NULL AND p_new_priority NOT IN ('LOW', 'NORMAL', 'HIGH', 'URGENT') THEN
    RETURN QUERY SELECT 'INVALID_TARGET'::TEXT, 0, NULL::TEXT, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT[];
    RETURN;
  END IF;

  IF p_new_tags IS NOT NULL THEN
    IF pg_catalog.cardinality(p_new_tags) > 15 THEN
      RETURN QUERY SELECT 'INVALID_TARGET'::TEXT, 0, NULL::TEXT, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT[];
      RETURN;
    END IF;
    FOREACH v_tag IN ARRAY p_new_tags LOOP
      IF v_tag IS NULL OR pg_catalog.char_length(pg_catalog.btrim(v_tag)) NOT BETWEEN 1 AND 32 THEN
        RETURN QUERY SELECT 'INVALID_TARGET'::TEXT, 0, NULL::TEXT, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT[];
        RETURN;
      END IF;
    END LOOP;
  END IF;

  SELECT * INTO v_conv
  FROM public.conversations c
  WHERE c.id = p_conversation_id
    AND c.workspace_id = p_workspace_id
    AND c.site_id = p_site_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::TEXT, 0, NULL::TEXT, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT[];
    RETURN;
  END IF;

  IF v_actor_role = 'AGENT' AND v_conv.assigned_agent_id IS DISTINCT FROM v_caller_uid THEN
    RETURN QUERY SELECT 'FORBIDDEN'::TEXT, 0, NULL::TEXT, NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT[];
    RETURN;
  END IF;

  IF v_conv.version <> p_expected_version THEN
    RETURN QUERY SELECT
      'CONFLICT'::TEXT,
      v_conv.version,
      v_conv.status,
      v_conv.assigned_agent_id,
      v_conv.department_id,
      v_conv.priority,
      v_conv.tags;
    RETURN;
  END IF;

  v_next_status := COALESCE(p_new_status, v_conv.status);
  v_next_agent := CASE WHEN p_unassign THEN NULL ELSE COALESCE(p_new_agent_id, v_conv.assigned_agent_id) END;
  v_next_dept := CASE WHEN p_clear_department THEN NULL ELSE COALESCE(p_new_department_id, v_conv.department_id) END;
  v_next_priority := COALESCE(p_new_priority, v_conv.priority);
  v_next_tags := COALESCE(p_new_tags, v_conv.tags);

  IF p_new_status IS NOT NULL AND p_new_status <> v_conv.status THEN
    v_transition_ok := CASE v_conv.status
      WHEN 'OPEN' THEN p_new_status IN ('PENDING', 'RESOLVED')
      WHEN 'PENDING' THEN p_new_status IN ('OPEN', 'RESOLVED')
      WHEN 'RESOLVED' THEN
        (p_new_status = 'OPEN')
        OR (p_new_status = 'ARCHIVED' AND v_actor_role IN ('OWNER', 'ADMIN', 'SUPERVISOR'))
      WHEN 'ARCHIVED' THEN
        (p_new_status = 'OPEN' AND v_actor_role IN ('OWNER', 'ADMIN', 'SUPERVISOR'))
      ELSE FALSE
    END;

    IF NOT v_transition_ok THEN
      RETURN QUERY SELECT
        'INVALID_TRANSITION'::TEXT,
        v_conv.version,
        v_conv.status,
        v_conv.assigned_agent_id,
        v_conv.department_id,
        v_conv.priority,
        v_conv.tags;
      RETURN;
    END IF;
  END IF;

  IF v_next_agent IS NOT NULL AND v_next_agent IS DISTINCT FROM v_conv.assigned_agent_id THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.site_members sm
      JOIN public.workspace_members wm
        ON wm.workspace_id = sm.workspace_id
       AND wm.user_id = sm.user_id
      WHERE sm.workspace_id = p_workspace_id
        AND sm.site_id = p_site_id
        AND sm.user_id = v_next_agent
        AND sm.status = 'ACTIVE'
        AND wm.status = 'ACTIVE'
        AND sm.role IN ('OWNER', 'ADMIN', 'SUPERVISOR', 'AGENT')
    ) THEN
      RETURN QUERY SELECT
        'INVALID_TARGET'::TEXT,
        v_conv.version,
        v_conv.status,
        v_conv.assigned_agent_id,
        v_conv.department_id,
        v_conv.priority,
        v_conv.tags;
      RETURN;
    END IF;
  END IF;

  IF v_next_dept IS NOT NULL AND v_next_dept IS DISTINCT FROM v_conv.department_id THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.departments d
      WHERE d.workspace_id = p_workspace_id
        AND d.site_id = p_site_id
        AND d.id = v_next_dept
    ) THEN
      RETURN QUERY SELECT
        'INVALID_TARGET'::TEXT,
        v_conv.version,
        v_conv.status,
        v_conv.assigned_agent_id,
        v_conv.department_id,
        v_conv.priority,
        v_conv.tags;
      RETURN;
    END IF;
  END IF;

  UPDATE public.conversations
  SET
    status = v_next_status,
    assigned_agent_id = v_next_agent,
    department_id = v_next_dept,
    priority = v_next_priority,
    tags = v_next_tags,
    version = v_conv.version + 1,
    resolved_at = CASE WHEN v_next_status = 'RESOLVED' AND v_conv.status <> 'RESOLVED' THEN pg_catalog.now() ELSE v_conv.resolved_at END,
    reopen_count = CASE WHEN v_next_status = 'OPEN' AND v_conv.status IN ('RESOLVED', 'ARCHIVED') THEN v_conv.reopen_count + 1 ELSE v_conv.reopen_count END,
    updated_at = pg_catalog.now()
  WHERE id = v_conv.id;

  IF v_next_status <> v_conv.status THEN
    INSERT INTO public.conversation_events (workspace_id, site_id, conversation_id, event_type, actor_user_id, payload)
    VALUES (
      p_workspace_id,
      p_site_id,
      v_conv.id,
      CASE
        WHEN v_next_status = 'RESOLVED' THEN 'CONVERSATION_RESOLVED'
        WHEN v_next_status = 'ARCHIVED' THEN 'CONVERSATION_ARCHIVED'
        WHEN v_next_status = 'OPEN' AND v_conv.status IN ('RESOLVED', 'ARCHIVED') THEN 'CONVERSATION_REOPENED'
        ELSE 'STATUS_CHANGED'
      END,
      v_caller_uid,
      pg_catalog.jsonb_build_object('from', v_conv.status, 'to', v_next_status)
    );
  END IF;

  IF v_next_agent IS DISTINCT FROM v_conv.assigned_agent_id THEN
    INSERT INTO public.conversation_assignments (workspace_id, site_id, conversation_id, from_agent_id, to_agent_id, assigned_by)
    VALUES (p_workspace_id, p_site_id, v_conv.id, v_conv.assigned_agent_id, v_next_agent, v_caller_uid);

    INSERT INTO public.conversation_events (workspace_id, site_id, conversation_id, event_type, actor_user_id, payload)
    VALUES (p_workspace_id, p_site_id, v_conv.id, 'ASSIGNED', v_caller_uid, pg_catalog.jsonb_build_object('from', v_conv.assigned_agent_id, 'to', v_next_agent));
  END IF;

  IF v_next_dept IS DISTINCT FROM v_conv.department_id THEN
    INSERT INTO public.conversation_events (workspace_id, site_id, conversation_id, event_type, actor_user_id, payload)
    VALUES (p_workspace_id, p_site_id, v_conv.id, 'DEPARTMENT_TRANSFERRED', v_caller_uid, pg_catalog.jsonb_build_object('from', v_conv.department_id, 'to', v_next_dept));
  END IF;

  IF v_next_priority <> v_conv.priority THEN
    INSERT INTO public.conversation_events (workspace_id, site_id, conversation_id, event_type, actor_user_id, payload)
    VALUES (p_workspace_id, p_site_id, v_conv.id, 'PRIORITY_CHANGED', v_caller_uid, pg_catalog.jsonb_build_object('from', v_conv.priority, 'to', v_next_priority));
  END IF;

  IF v_next_tags IS DISTINCT FROM v_conv.tags THEN
    INSERT INTO public.conversation_events (workspace_id, site_id, conversation_id, event_type, actor_user_id, payload)
    VALUES (p_workspace_id, p_site_id, v_conv.id, 'TAGS_UPDATED', v_caller_uid, pg_catalog.jsonb_build_object('tags', v_next_tags));
  END IF;

  RETURN QUERY SELECT
    'UPDATED'::TEXT,
    v_conv.version + 1,
    v_next_status,
    v_next_agent,
    v_next_dept,
    v_next_priority,
    v_next_tags;
END;
$$;

-- 5d. Atomic Widget Draft Save RPC (authenticated OWNER/ADMIN ONLY)
--     - Full database-side JSONB schema validation (matches Zod 1:1)
--     - NEVER implicitly publishes on initial insert (published_config = NULL, published_version = 0)
--     - Strictly requires ACTIVE site and ACTIVE workspace
CREATE OR REPLACE FUNCTION public.save_widget_draft_atomic(
  p_workspace_id UUID,
  p_site_id UUID,
  p_draft_config JSONB
)
RETURNS TABLE (
  id UUID,
  draft_config JSONB,
  published_version INTEGER,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_caller_uid UUID := auth.uid();
  v_row public.widget_configs%ROWTYPE;
BEGIN
  IF v_caller_uid IS NULL OR NOT public.has_site_role(p_site_id, ARRAY['OWNER', 'ADMIN']) THEN
    RAISE EXCEPTION 'Forbidden: insufficient site role for saving widget draft'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.sites s
    JOIN public.workspaces w ON w.id = s.workspace_id
    WHERE s.id = p_site_id
      AND s.workspace_id = p_workspace_id
      AND s.status = 'ACTIVE'
      AND w.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Active site not found in workspace' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.validate_widget_config_jsonb(p_draft_config) THEN
    RAISE EXCEPTION 'Widget draft configuration failed schema validation' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.widget_configs (
    workspace_id, site_id, draft_config, published_config, published_version, updated_by, updated_at
  )
  VALUES (
    p_workspace_id, p_site_id, p_draft_config, NULL, 0, v_caller_uid, pg_catalog.now()
  )
  ON CONFLICT (site_id) DO UPDATE
  SET
    draft_config = EXCLUDED.draft_config,
    updated_by = v_caller_uid,
    updated_at = pg_catalog.now()
  WHERE public.widget_configs.workspace_id = p_workspace_id
  RETURNING * INTO v_row;

  RETURN QUERY SELECT v_row.id, v_row.draft_config, v_row.published_version, v_row.updated_at;
END;
$$;

-- 5e. Atomic Widget Publish / Rollback RPC (authenticated OWNER/ADMIN ONLY)
--     - Serializes concurrent publishes via FOR UPDATE row lock
--     - Validates snapshot schema before publication
--     - Atomically records immutable widget_config_versions + audit_logs
CREATE OR REPLACE FUNCTION public.publish_widget_config_atomic(
  p_workspace_id UUID,
  p_site_id UUID,
  p_action TEXT,
  p_version_number INTEGER DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  draft_config JSONB,
  published_config JSONB,
  published_version INTEGER,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_caller_uid UUID := auth.uid();
  v_current public.widget_configs%ROWTYPE;
  v_snapshot JSONB;
  v_next_version INTEGER;
  v_updated public.widget_configs%ROWTYPE;
BEGIN
  IF v_caller_uid IS NULL OR NOT public.has_site_role(p_site_id, ARRAY['OWNER', 'ADMIN']) THEN
    RAISE EXCEPTION 'Forbidden: insufficient site role for publishing widget config'
      USING ERRCODE = '42501';
  END IF;

  IF p_action NOT IN ('publish', 'rollback') THEN
    RAISE EXCEPTION 'Invalid widget publish action' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.sites s
    JOIN public.workspaces w ON w.id = s.workspace_id
    WHERE s.id = p_site_id
      AND s.workspace_id = p_workspace_id
      AND s.status = 'ACTIVE'
      AND w.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Active site not found in workspace' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_current
  FROM public.widget_configs wc
  WHERE wc.workspace_id = p_workspace_id
    AND wc.site_id = p_site_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Widget configuration not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_action = 'rollback' THEN
    IF p_version_number IS NULL OR p_version_number < 1 THEN
      RAISE EXCEPTION 'version_number is required for rollback' USING ERRCODE = '22023';
    END IF;

    SELECT v.config_snapshot INTO v_snapshot
    FROM public.widget_config_versions v
    WHERE v.widget_config_id = v_current.id
      AND v.workspace_id = p_workspace_id
      AND v.site_id = p_site_id
      AND v.version_number = p_version_number;

    IF v_snapshot IS NULL THEN
      RAISE EXCEPTION 'Requested widget version was not found' USING ERRCODE = 'P0002';
    END IF;
  ELSE
    v_snapshot := v_current.draft_config;
  END IF;

  IF NOT public.validate_widget_config_jsonb(v_snapshot) THEN
    RAISE EXCEPTION 'Widget configuration snapshot failed schema validation' USING ERRCODE = '22023';
  END IF;

  v_next_version := v_current.published_version + 1;

  INSERT INTO public.widget_config_versions (
    widget_config_id, workspace_id, site_id, version_number, config_snapshot, published_by
  )
  VALUES (
    v_current.id, p_workspace_id, p_site_id, v_next_version, v_snapshot, v_caller_uid
  );

  UPDATE public.widget_configs
  SET
    draft_config = v_snapshot,
    published_config = v_snapshot,
    published_version = v_next_version,
    updated_by = v_caller_uid,
    updated_at = pg_catalog.now()
  WHERE public.widget_configs.id = v_current.id
  RETURNING * INTO v_updated;

  INSERT INTO public.audit_logs (
    workspace_id, site_id, actor_user_id, action, resource_type, resource_id, metadata
  )
  VALUES (
    p_workspace_id,
    p_site_id,
    v_caller_uid,
    CASE WHEN p_action = 'rollback' THEN 'widget.rolled_back' ELSE 'widget.published' END,
    'widget_config',
    v_current.id::TEXT,
    pg_catalog.jsonb_build_object('version', v_next_version, 'action', p_action)
  );

  RETURN QUERY SELECT
    v_updated.id,
    v_updated.draft_config,
    v_updated.published_config,
    v_updated.published_version,
    v_updated.updated_at;
END;
$$;

-- 5f. Aggregate Site Analytics RPC (authenticated ONLY — preserves VIEWER analytics:read
--     WITHOUT weakening conversations/csat_responses RLS and WITHOUT exposing raw conversation data)
CREATE OR REPLACE FUNCTION public.get_site_analytics_summary(
  p_workspace_id UUID,
  p_site_id UUID
)
RETURNS TABLE (
  total_conversations BIGINT,
  open_conversations BIGINT,
  pending_conversations BIGINT,
  resolved_conversations BIGINT,
  avg_first_response_seconds INTEGER,
  avg_csat NUMERIC(4, 2),
  csat_count BIGINT,
  scope TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_caller_uid UUID := auth.uid();
  v_role TEXT;
  v_scope TEXT;
BEGIN
  IF v_caller_uid IS NULL THEN
    RAISE EXCEPTION 'Forbidden: authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT sm.role INTO v_role
  FROM public.site_members sm
  JOIN public.workspace_members wm
    ON wm.workspace_id = sm.workspace_id
   AND wm.user_id = sm.user_id
  JOIN public.workspaces w
    ON w.id = sm.workspace_id
  JOIN public.sites s
    ON s.id = sm.site_id
   AND s.workspace_id = sm.workspace_id
  WHERE sm.workspace_id = p_workspace_id
    AND sm.site_id = p_site_id
    AND sm.user_id = v_caller_uid
    AND sm.status = 'ACTIVE'
    AND wm.status = 'ACTIVE'
    AND w.status = 'ACTIVE'
    AND s.status = 'ACTIVE';

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Forbidden: active site membership required' USING ERRCODE = '42501';
  END IF;

  v_scope := CASE
    WHEN v_role IN ('OWNER', 'ADMIN', 'SUPERVISOR', 'VIEWER') THEN 'SITE'
    ELSE 'SELF'
  END;

  RETURN QUERY
  WITH scoped_convs AS (
    SELECT c.id, c.status, c.created_at, c.first_response_at
    FROM public.conversations c
    WHERE c.workspace_id = p_workspace_id
      AND c.site_id = p_site_id
      AND (v_scope = 'SITE' OR c.assigned_agent_id = v_caller_uid)
  ),
  conv_agg AS (
    SELECT
      pg_catalog.count(*)::BIGINT AS total_count,
      pg_catalog.count(*) FILTER (WHERE sc.status = 'OPEN')::BIGINT AS open_count,
      pg_catalog.count(*) FILTER (WHERE sc.status = 'PENDING')::BIGINT AS pending_count,
      pg_catalog.count(*) FILTER (WHERE sc.status = 'RESOLVED')::BIGINT AS resolved_count,
      COALESCE(
        pg_catalog.round(
          pg_catalog.avg(
            EXTRACT(EPOCH FROM (sc.first_response_at - sc.created_at))
          ) FILTER (WHERE sc.first_response_at IS NOT NULL AND sc.first_response_at >= sc.created_at)
        )::INTEGER,
        0
      ) AS avg_frt
    FROM scoped_convs sc
  ),
  csat_agg AS (
    SELECT
      pg_catalog.count(*)::BIGINT AS votes,
      pg_catalog.round(pg_catalog.avg(r.rating)::NUMERIC, 2) AS avg_rating
    FROM public.csat_responses r
    JOIN scoped_convs sc ON sc.id = r.conversation_id
    WHERE r.workspace_id = p_workspace_id
      AND r.site_id = p_site_id
  )
  SELECT
    conv_agg.total_count,
    conv_agg.open_count,
    conv_agg.pending_count,
    conv_agg.resolved_count,
    conv_agg.avg_frt,
    csat_agg.avg_rating,
    csat_agg.votes,
    v_scope
  FROM conv_agg, csat_agg;
END;
$$;

-- 5g. Strictly Scoped Public Widget Bootstrap RPC (for SSR & public embed)
--     Exposes ONLY published public widget config and enabled departments for ACTIVE sites/workspaces.
CREATE OR REPLACE FUNCTION public.get_public_widget_bootstrap(p_site_key TEXT)
RETURNS TABLE (
  site_name TEXT,
  published_version INTEGER,
  published_config JSONB,
  allowed_domains JSONB,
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
            'hostname', sd.hostname,
            'allowSubdomains', sd.allow_subdomains
          )
        )
        FROM public.site_domains sd
        WHERE sd.site_id = v_site_id
      ),
      '[]'::JSONB
    ),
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

-- 5h. Concurrency-Safe Outbox Claiming with Poison-Pill Dead-Lettering & Fencing (service_role ONLY)
DROP FUNCTION IF EXISTS public.claim_outbox_events(INTEGER);

CREATE OR REPLACE FUNCTION public.claim_outbox_events(
  p_batch_size INTEGER DEFAULT 20,
  p_worker_id TEXT DEFAULT 'outbox-worker',
  p_lease_seconds INTEGER DEFAULT 300
)
RETURNS SETOF public.outbox_events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_safe_batch INTEGER := GREATEST(1, LEAST(COALESCE(p_batch_size, 20), 100));
  v_safe_lease INTEGER := GREATEST(30, LEAST(COALESCE(p_lease_seconds, 300), 3600));
BEGIN
  -- 1. Atomically dead-letter stale poison-pill events whose lease expired at/above max_attempts
  UPDATE public.outbox_events o
  SET
    status = 'DEAD_LETTER',
    dead_lettered_at = pg_catalog.now(),
    last_error = COALESCE(o.last_error, 'LEASE_EXPIRED_MAX_ATTEMPTS: Worker crashed repeatedly'),
    locked_at = NULL,
    locked_by = NULL,
    updated_at = pg_catalog.now()
  WHERE o.status = 'PROCESSING'
    AND o.locked_at IS NOT NULL
    AND o.locked_at <= pg_catalog.now() - pg_catalog.make_interval(secs => v_safe_lease)
    AND o.attempts >= o.max_attempts;

  -- 2. Claim eligible PENDING or stale-lease PROCESSING events below max_attempts
  --    attempts increment serves as a monotonic fencing token alongside locked_by
  RETURN QUERY
  WITH cte AS (
    SELECT o.id
    FROM public.outbox_events o
    WHERE o.attempts < o.max_attempts
      AND (
        (o.status = 'PENDING' AND o.next_retry_at <= pg_catalog.now())
        OR (
          o.status = 'PROCESSING'
          AND o.locked_at IS NOT NULL
          AND o.locked_at <= pg_catalog.now() - pg_catalog.make_interval(secs => v_safe_lease)
        )
      )
    ORDER BY o.created_at ASC
    LIMIT v_safe_batch
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.outbox_events o
  SET
    status = 'PROCESSING',
    attempts = o.attempts + 1,
    locked_at = pg_catalog.now(),
    locked_by = COALESCE(NULLIF(p_worker_id, ''), 'outbox-worker'),
    updated_at = pg_catalog.now()
  FROM cte
  WHERE o.id = cte.id
  RETURNING o.*;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. Strict Function Execution Permissions (Least Privilege)
-- -----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.consume_otp_challenge_atomic(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_otp_challenge_atomic(UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.consume_rate_limit_atomic(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit_atomic(TEXT, INTEGER, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.claim_outbox_events(INTEGER, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_outbox_events(INTEGER, TEXT, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.protect_profile_immutable_columns() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_department_system_invariants() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_conversation_on_message_insert() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.validate_widget_config_jsonb(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_widget_config_jsonb(JSONB) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.update_conversation_atomic(
  UUID, UUID, UUID, INTEGER, UUID, TEXT, UUID, BOOLEAN, UUID, BOOLEAN, TEXT, TEXT[]
) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.update_conversation_atomic(
  UUID, UUID, UUID, INTEGER, UUID, TEXT, UUID, BOOLEAN, UUID, BOOLEAN, TEXT, TEXT[]
) TO authenticated;

REVOKE ALL ON FUNCTION public.save_widget_draft_atomic(UUID, UUID, JSONB) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.save_widget_draft_atomic(UUID, UUID, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION public.publish_widget_config_atomic(UUID, UUID, TEXT, INTEGER) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.publish_widget_config_atomic(UUID, UUID, TEXT, INTEGER) TO authenticated;

REVOKE ALL ON FUNCTION public.get_site_analytics_summary(UUID, UUID) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_site_analytics_summary(UUID, UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.get_public_widget_bootstrap(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_widget_bootstrap(TEXT) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_active_workspace_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_workspace_member(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_active_site_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_site_member(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.has_site_role(UUID, TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_site_role(UUID, TEXT[]) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.can_access_conversation(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_conversation(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.can_access_site_conversation(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_site_conversation(UUID, UUID) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 7. Strict Table, Column, Sequence & Default Privileges (Future-Proof)
-- -----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Lock down future objects created in public schema by the migration role
-- Note: PostgreSQL grants EXECUTE ON FUNCTIONS to PUBLIC globally by default unless
-- explicitly revoked without IN SCHEMA in addition to schema-scoped default privileges.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO service_role;

-- Read-only tables for authenticated
GRANT SELECT ON TABLE
  public.workspaces,
  public.workspace_members,
  public.sites,
  public.site_members,
  public.site_domains,
  public.subscription_plans,
  public.workspace_subscriptions,
  public.audit_logs,
  public.visitor_identities,
  public.conversations,
  public.conversation_events,
  public.conversation_assignments,
  public.message_attachments,
  public.csat_responses,
  public.macros,
  public.widget_configs,
  public.widget_config_versions
TO authenticated;

-- Column-restricted mutations for authenticated
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_path, locale, theme, timezone, updated_at)
  ON TABLE public.profiles TO authenticated;

GRANT SELECT ON TABLE public.notifications TO authenticated;
GRANT UPDATE (read_at) ON TABLE public.notifications TO authenticated;

GRANT SELECT ON TABLE public.site_invitations TO authenticated;
GRANT INSERT (workspace_id, site_id, email, role, token_hash, invited_by, expires_at)
  ON TABLE public.site_invitations TO authenticated;

GRANT SELECT ON TABLE public.messages TO authenticated;
GRANT INSERT (workspace_id, site_id, conversation_id, sender_type, sender_user_id, content, is_internal_note, idempotency_key)
  ON TABLE public.messages TO authenticated;

GRANT SELECT, DELETE ON TABLE public.departments TO authenticated;
GRANT INSERT (workspace_id, site_id, name, description, emoji, color, greeting_message, is_enabled, is_default, is_custom, sort_order)
  ON TABLE public.departments TO authenticated;
GRANT UPDATE (name, description, emoji, color, greeting_message, is_enabled, sort_order, updated_at)
  ON TABLE public.departments TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.department_members,
  public.conversation_read_states,
  public.notification_preferences
TO authenticated;

-- -----------------------------------------------------------------------------
-- 8. Complete Tenant-Isolated, Active-Site & Assigned-Scoped RLS Policies
-- -----------------------------------------------------------------------------

-- 8a. Conversations: ZERO direct UPDATE/INSERT/DELETE policies for authenticated
DROP POLICY IF EXISTS "conversations_update_agent" ON public.conversations;
DROP POLICY IF EXISTS "conversations_select_member" ON public.conversations;
CREATE POLICY "conversations_select_member" ON public.conversations
  FOR SELECT TO authenticated
  USING (
    public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN', 'SUPERVISOR'])
    OR (public.is_active_site_member(site_id) AND assigned_agent_id = auth.uid())
  );

-- 8b. Messages: assigned-only for AGENT/VIEWER, internal notes blocked for VIEWER, no posting to ARCHIVED
DROP POLICY IF EXISTS "messages_select_member" ON public.messages;
CREATE POLICY "messages_select_member" ON public.messages
  FOR SELECT TO authenticated
  USING (
    public.can_access_conversation(conversation_id)
    AND (
      is_internal_note = FALSE
      OR public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN', 'SUPERVISOR', 'AGENT'])
    )
  );

DROP POLICY IF EXISTS "messages_insert_agent" ON public.messages;
CREATE POLICY "messages_insert_agent" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN', 'SUPERVISOR', 'AGENT'])
    AND sender_type = 'AGENT'
    AND sender_user_id = auth.uid()
    AND public.can_access_conversation(conversation_id)
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND c.workspace_id = workspace_id
        AND c.site_id = site_id
        AND c.status <> 'ARCHIVED'
    )
  );

-- 8c. Conversation child tables & Visitor Identities
DROP POLICY IF EXISTS "conversation_events_select_member" ON public.conversation_events;
CREATE POLICY "conversation_events_select_member" ON public.conversation_events
  FOR SELECT TO authenticated
  USING (public.can_access_conversation(conversation_id));

DROP POLICY IF EXISTS "conversation_assignments_select_member" ON public.conversation_assignments;
CREATE POLICY "conversation_assignments_select_member" ON public.conversation_assignments
  FOR SELECT TO authenticated
  USING (public.can_access_conversation(conversation_id));

DROP POLICY IF EXISTS "message_attachments_select_member" ON public.message_attachments;
CREATE POLICY "message_attachments_select_member" ON public.message_attachments
  FOR SELECT TO authenticated
  USING (public.can_access_conversation(conversation_id));

DROP POLICY IF EXISTS "csat_responses_select_member" ON public.csat_responses;
CREATE POLICY "csat_responses_select_member" ON public.csat_responses
  FOR SELECT TO authenticated
  USING (public.can_access_conversation(conversation_id));

DROP POLICY IF EXISTS "visitor_identities_select_member" ON public.visitor_identities;
CREATE POLICY "visitor_identities_select_member" ON public.visitor_identities
  FOR SELECT TO authenticated
  USING (
    public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN', 'SUPERVISOR'])
    OR (
      public.is_active_site_member(site_id)
      AND EXISTS (
        SELECT 1 FROM public.conversations c
        WHERE c.visitor_identity_id = visitor_identities.id
          AND c.site_id = visitor_identities.site_id
          AND c.assigned_agent_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "conversation_read_states_self" ON public.conversation_read_states;
CREATE POLICY "conversation_read_states_self" ON public.conversation_read_states
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.can_access_conversation(conversation_id))
  WITH CHECK (user_id = auth.uid() AND public.can_access_conversation(conversation_id));

-- 8d. Notifications: SELECT + column-restricted read_at UPDATE ONLY
DROP POLICY IF EXISTS "notifications_self" ON public.notifications;
DROP POLICY IF EXISTS "notifications_select_self" ON public.notifications;
CREATE POLICY "notifications_select_self" ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_active_workspace_member(workspace_id));

DROP POLICY IF EXISTS "notifications_update_read_self" ON public.notifications;
CREATE POLICY "notifications_update_read_self" ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.is_active_workspace_member(workspace_id))
  WITH CHECK (user_id = auth.uid() AND public.is_active_workspace_member(workspace_id));

-- 8e. Site Invitations: strict role hierarchy (ONLY OWNER may invite ADMIN)
DROP POLICY IF EXISTS "site_invitations_admin" ON public.site_invitations;
DROP POLICY IF EXISTS "site_invitations_select_admin" ON public.site_invitations;
CREATE POLICY "site_invitations_select_admin" ON public.site_invitations
  FOR SELECT TO authenticated
  USING (public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN']));

DROP POLICY IF EXISTS "site_invitations_insert_hierarchy" ON public.site_invitations;
CREATE POLICY "site_invitations_insert_hierarchy" ON public.site_invitations
  FOR INSERT TO authenticated
  WITH CHECK (
    invited_by = auth.uid()
    AND accepted_at IS NULL
    AND revoked_at IS NULL
    AND expires_at > pg_catalog.now()
    AND expires_at <= pg_catalog.now() + INTERVAL '7 days'
    AND (
      (role = 'ADMIN' AND public.has_site_role(site_id, ARRAY['OWNER']))
      OR (
        role IN ('SUPERVISOR', 'AGENT', 'VIEWER')
        AND public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN'])
      )
    )
  );

-- 8f. Widget Configurations: ZERO direct write policies for authenticated
DROP POLICY IF EXISTS "widget_configs_write_admin" ON public.widget_configs;
DROP POLICY IF EXISTS "widget_configs_insert_admin" ON public.widget_configs;
DROP POLICY IF EXISTS "widget_config_versions_insert_admin" ON public.widget_config_versions;

DROP POLICY IF EXISTS "widget_config_versions_select_member" ON public.widget_config_versions;
CREATE POLICY "widget_config_versions_select_member" ON public.widget_config_versions
  FOR SELECT TO authenticated
  USING (public.is_active_site_member(site_id));

-- 8g. Departments: replace broad FOR ALL with scoped INSERT/UPDATE/DELETE protecting defaults
DROP POLICY IF EXISTS "departments_write_admin" ON public.departments;
DROP POLICY IF EXISTS "departments_insert_custom_admin" ON public.departments;
CREATE POLICY "departments_insert_custom_admin" ON public.departments
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN'])
    AND is_default = FALSE
    AND is_custom = TRUE
  );

DROP POLICY IF EXISTS "departments_update_admin" ON public.departments;
CREATE POLICY "departments_update_admin" ON public.departments
  FOR UPDATE TO authenticated
  USING (public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN']))
  WITH CHECK (public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN']));

DROP POLICY IF EXISTS "departments_delete_custom_admin" ON public.departments;
CREATE POLICY "departments_delete_custom_admin" ON public.departments
  FOR DELETE TO authenticated
  USING (
    public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN'])
    AND is_default = FALSE
    AND is_custom = TRUE
  );

DROP POLICY IF EXISTS "department_members_select_member" ON public.department_members;
CREATE POLICY "department_members_select_member" ON public.department_members
  FOR SELECT TO authenticated
  USING (public.is_active_site_member(site_id));

DROP POLICY IF EXISTS "department_members_write_admin" ON public.department_members;
CREATE POLICY "department_members_write_admin" ON public.department_members
  FOR ALL TO authenticated
  USING (public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN']))
  WITH CHECK (public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN']));

-- 8h. Audit Logs: require active workspace status
DROP POLICY IF EXISTS "audit_logs_admin_only" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_only" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      JOIN public.workspaces w ON w.id = wm.workspace_id
      WHERE wm.workspace_id = audit_logs.workspace_id
        AND wm.user_id = auth.uid()
        AND wm.status = 'ACTIVE'
        AND w.status = 'ACTIVE'
        AND wm.role IN ('OWNER', 'ADMIN')
    )
  );

-- -----------------------------------------------------------------------------
-- 9. Hardened Supabase Realtime Private Channel Authorization
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'realtime' AND table_name = 'messages'
  ) THEN
    EXECUTE $pol$
      DROP POLICY IF EXISTS "pingdesk_realtime_select_site_member" ON realtime.messages;
      CREATE POLICY "pingdesk_realtime_select_site_member"
        ON realtime.messages
        FOR SELECT
        TO authenticated
        USING (
          pg_catalog.split_part(realtime.topic(), ':', 1) = 'site'
          AND pg_catalog.split_part(realtime.topic(), ':', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND (
            (
              pg_catalog.split_part(realtime.topic(), ':', 3) = 'inbox'
              AND pg_catalog.split_part(realtime.topic(), ':', 4) = ''
              AND public.has_site_role(
                pg_catalog.split_part(realtime.topic(), ':', 2)::uuid,
                ARRAY['OWNER', 'ADMIN', 'SUPERVISOR']
              )
            )
            OR (
              pg_catalog.split_part(realtime.topic(), ':', 3) = 'conv'
              AND pg_catalog.split_part(realtime.topic(), ':', 4) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              AND pg_catalog.split_part(realtime.topic(), ':', 5) = ''
              AND public.can_access_site_conversation(
                pg_catalog.split_part(realtime.topic(), ':', 2)::uuid,
                pg_catalog.split_part(realtime.topic(), ':', 4)::uuid
              )
            )
            OR (
              pg_catalog.split_part(realtime.topic(), ':', 3) = 'agent'
              AND pg_catalog.split_part(realtime.topic(), ':', 4) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              AND pg_catalog.split_part(realtime.topic(), ':', 5) = ''
              AND pg_catalog.split_part(realtime.topic(), ':', 4)::uuid = auth.uid()
              AND public.is_active_site_member(pg_catalog.split_part(realtime.topic(), ':', 2)::uuid)
            )
          )
        );

      DROP POLICY IF EXISTS "pingdesk_realtime_insert_agent" ON realtime.messages;
      CREATE POLICY "pingdesk_realtime_insert_agent"
        ON realtime.messages
        FOR INSERT
        TO authenticated
        WITH CHECK (
          pg_catalog.split_part(realtime.topic(), ':', 1) = 'site'
          AND pg_catalog.split_part(realtime.topic(), ':', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND (
            (
              pg_catalog.split_part(realtime.topic(), ':', 3) = 'inbox'
              AND pg_catalog.split_part(realtime.topic(), ':', 4) = ''
              AND public.has_site_role(
                pg_catalog.split_part(realtime.topic(), ':', 2)::uuid,
                ARRAY['OWNER', 'ADMIN', 'SUPERVISOR']
              )
            )
            OR (
              pg_catalog.split_part(realtime.topic(), ':', 3) = 'conv'
              AND pg_catalog.split_part(realtime.topic(), ':', 4) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              AND pg_catalog.split_part(realtime.topic(), ':', 5) = ''
              AND public.has_site_role(
                pg_catalog.split_part(realtime.topic(), ':', 2)::uuid,
                ARRAY['OWNER', 'ADMIN', 'SUPERVISOR', 'AGENT']
              )
              AND public.can_access_site_conversation(
                pg_catalog.split_part(realtime.topic(), ':', 2)::uuid,
                pg_catalog.split_part(realtime.topic(), ':', 4)::uuid
              )
            )
          )
        );
    $pol$;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 10. Private Storage Bucket Configuration (Supabase Storage — Fail-Closed)
--     Direct client access to attachments bucket is denied; downloads go strictly
--     through short-lived server-generated Signed URLs after scan_status = 'CLEAN'.
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'storage' AND table_name = 'buckets'
  ) THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit)
    VALUES ('attachments', 'attachments', FALSE, 5242880)
    ON CONFLICT (id) DO UPDATE
    SET public = FALSE, file_size_limit = 5242880;
  END IF;
END $$;
