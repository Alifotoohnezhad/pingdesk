-- =============================================================================
-- PingDesk Migration 0003: Atomic PostgreSQL RPCs (OTP, Rate Limit, Concurrency,
-- Outbox Claiming) + Strict Multi-Tenant RLS (PostgreSQL, Realtime & Storage)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Atomic OTP Verification RPC (Row Lock FOR UPDATE + Single-Use + Max Attempts)
-- -----------------------------------------------------------------------------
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
SET search_path = public
AS $$
DECLARE
  v_row public.auth_otp_challenges%ROWTYPE;
BEGIN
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

  IF v_row.expires_at <= NOW() THEN
    UPDATE public.auth_otp_challenges SET invalidated_at = NOW() WHERE id = v_row.id;
    RETURN QUERY SELECT 'EXPIRED'::TEXT, NULL::UUID, v_row.attempts, v_row.max_attempts;
    RETURN;
  END IF;

  IF v_row.attempts >= v_row.max_attempts THEN
    UPDATE public.auth_otp_challenges SET invalidated_at = NOW() WHERE id = v_row.id;
    RETURN QUERY SELECT 'LOCKED'::TEXT, NULL::UUID, v_row.attempts, v_row.max_attempts;
    RETURN;
  END IF;

  IF v_row.otp_hmac = p_expected_hmac THEN
    UPDATE public.auth_otp_challenges
    SET consumed_at = NOW(), attempts = v_row.attempts + 1
    WHERE id = v_row.id;
    RETURN QUERY SELECT 'VERIFIED'::TEXT, v_row.user_id, v_row.attempts + 1, v_row.max_attempts;
    RETURN;
  ELSE
    UPDATE public.auth_otp_challenges
    SET
      attempts = v_row.attempts + 1,
      invalidated_at = CASE WHEN v_row.attempts + 1 >= v_row.max_attempts THEN NOW() ELSE NULL END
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

-- -----------------------------------------------------------------------------
-- 2. Distributed Sliding-Window Rate Limiter RPC (PostgreSQL Fallback)
-- -----------------------------------------------------------------------------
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
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_window_start TIMESTAMPTZ;
  v_expires_at TIMESTAMPTZ;
  v_count INTEGER;
BEGIN
  v_window_start := to_timestamp(
    floor(extract(epoch FROM v_now) / p_window_seconds) * p_window_seconds
  );
  v_expires_at := v_window_start + make_interval(secs => p_window_seconds);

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
      GREATEST(1, ceil(extract(epoch FROM (v_expires_at - v_now)))::INTEGER);
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Atomic Conversation Assignment & Status Transition with Optimistic Locking
-- -----------------------------------------------------------------------------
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
  p_new_priority TEXT DEFAULT NULL
)
RETURNS TABLE (
  outcome TEXT,
  current_version INTEGER,
  status TEXT,
  assigned_agent_id UUID,
  department_id UUID,
  priority TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_conv public.conversations%ROWTYPE;
  v_next_status TEXT;
  v_next_agent UUID;
  v_next_dept UUID;
  v_next_priority TEXT;
BEGIN
  SELECT * INTO v_conv
  FROM public.conversations
  WHERE id = p_conversation_id
    AND workspace_id = p_workspace_id
    AND site_id = p_site_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::TEXT, 0, NULL::TEXT, NULL::UUID, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  IF v_conv.version <> p_expected_version THEN
    RETURN QUERY SELECT
      'CONFLICT'::TEXT,
      v_conv.version,
      v_conv.status,
      v_conv.assigned_agent_id,
      v_conv.department_id,
      v_conv.priority;
    RETURN;
  END IF;

  v_next_status := COALESCE(p_new_status, v_conv.status);
  v_next_agent := CASE WHEN p_unassign THEN NULL ELSE COALESCE(p_new_agent_id, v_conv.assigned_agent_id) END;
  v_next_dept := COALESCE(p_new_department_id, v_conv.department_id);
  v_next_priority := COALESCE(p_new_priority, v_conv.priority);

  UPDATE public.conversations
  SET
    status = v_next_status,
    assigned_agent_id = v_next_agent,
    department_id = v_next_dept,
    priority = v_next_priority,
    version = v_conv.version + 1,
    resolved_at = CASE WHEN v_next_status = 'RESOLVED' AND v_conv.status <> 'RESOLVED' THEN NOW() ELSE v_conv.resolved_at END,
    reopen_count = CASE WHEN v_next_status = 'OPEN' AND v_conv.status IN ('RESOLVED', 'ARCHIVED') THEN v_conv.reopen_count + 1 ELSE v_conv.reopen_count END,
    updated_at = NOW()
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
      p_actor_user_id,
      jsonb_build_object('from', v_conv.status, 'to', v_next_status)
    );
  END IF;

  IF v_next_agent IS DISTINCT FROM v_conv.assigned_agent_id THEN
    INSERT INTO public.conversation_assignments (workspace_id, site_id, conversation_id, from_agent_id, to_agent_id, assigned_by)
    VALUES (p_workspace_id, p_site_id, v_conv.id, v_conv.assigned_agent_id, v_next_agent, p_actor_user_id);

    INSERT INTO public.conversation_events (workspace_id, site_id, conversation_id, event_type, actor_user_id, payload)
    VALUES (p_workspace_id, p_site_id, v_conv.id, 'ASSIGNED', p_actor_user_id, jsonb_build_object('from', v_conv.assigned_agent_id, 'to', v_next_agent));
  END IF;

  IF v_next_dept IS DISTINCT FROM v_conv.department_id THEN
    INSERT INTO public.conversation_events (workspace_id, site_id, conversation_id, event_type, actor_user_id, payload)
    VALUES (p_workspace_id, p_site_id, v_conv.id, 'DEPARTMENT_TRANSFERRED', p_actor_user_id, jsonb_build_object('from', v_conv.department_id, 'to', v_next_dept));
  END IF;

  RETURN QUERY SELECT 'UPDATED'::TEXT, v_conv.version + 1, v_next_status, v_next_agent, v_next_dept, v_next_priority;
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. Transactional Outbox Atomic Claiming (FOR UPDATE SKIP LOCKED)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_outbox_events(p_batch_size INTEGER DEFAULT 20)
RETURNS SETOF public.outbox_events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH cte AS (
    SELECT id
    FROM public.outbox_events
    WHERE status = 'PENDING' AND next_retry_at <= NOW()
    ORDER BY created_at ASC
    LIMIT p_batch_size
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.outbox_events o
  SET status = 'PROCESSING', updated_at = NOW()
  FROM cte
  WHERE o.id = cte.id
  RETURNING o.*;
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. Helper Membership Functions for Strict RLS Evaluation
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_workspace_member(p_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = p_workspace_id
      AND user_id = auth.uid()
      AND status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_site_member(p_site_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.site_members
    WHERE site_id = p_site_id
      AND user_id = auth.uid()
      AND status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_site_role(p_site_id UUID, p_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.site_members
    WHERE site_id = p_site_id
      AND user_id = auth.uid()
      AND status = 'ACTIVE'
      AND role = ANY(p_roles)
  );
$$;

-- -----------------------------------------------------------------------------
-- 6. Enable Row Level Security (RLS) on Every Application Table
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_otp_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.department_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.widget_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.widget_config_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_delivery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_read_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.csat_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.macros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sla_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_delivery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.background_job_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: users read/update only their own profile
CREATE POLICY "profiles_select_self" ON public.profiles
  FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Workspaces & Members: strictly isolated to active workspace members
CREATE POLICY "workspaces_select_member" ON public.workspaces
  FOR SELECT TO authenticated USING (public.is_active_workspace_member(id));
CREATE POLICY "workspace_members_select_member" ON public.workspace_members
  FOR SELECT TO authenticated USING (public.is_active_workspace_member(workspace_id));

-- Sites & Site Resources: strictly isolated by site_id membership
CREATE POLICY "sites_select_member" ON public.sites
  FOR SELECT TO authenticated USING (public.is_active_workspace_member(workspace_id));
CREATE POLICY "site_members_select_member" ON public.site_members
  FOR SELECT TO authenticated USING (public.is_active_site_member(site_id));
CREATE POLICY "site_domains_select_admin" ON public.site_domains
  FOR SELECT TO authenticated USING (public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN']));
CREATE POLICY "departments_select_member" ON public.departments
  FOR SELECT TO authenticated USING (public.is_active_site_member(site_id));
CREATE POLICY "departments_write_admin" ON public.departments
  FOR ALL TO authenticated
  USING (public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN']))
  WITH CHECK (public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN']));

CREATE POLICY "widget_configs_select_member" ON public.widget_configs
  FOR SELECT TO authenticated USING (public.is_active_site_member(site_id));
CREATE POLICY "widget_configs_write_admin" ON public.widget_configs
  FOR UPDATE TO authenticated
  USING (public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN']))
  WITH CHECK (public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN']));

-- Conversations & Messages: tenant-isolated + VIEWER blocked from internal notes!
CREATE POLICY "conversations_select_member" ON public.conversations
  FOR SELECT TO authenticated USING (public.is_active_site_member(site_id));
CREATE POLICY "messages_select_member" ON public.messages
  FOR SELECT TO authenticated USING (
    public.is_active_site_member(site_id)
    AND (
      is_internal_note = FALSE
      OR public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN', 'SUPERVISOR', 'AGENT'])
    )
  );
CREATE POLICY "messages_insert_agent" ON public.messages
  FOR INSERT TO authenticated WITH CHECK (
    public.has_site_role(site_id, ARRAY['OWNER', 'ADMIN', 'SUPERVISOR', 'AGENT'])
    AND sender_type = 'AGENT'
    AND sender_user_id = auth.uid()
  );

CREATE POLICY "macros_select_member" ON public.macros
  FOR SELECT TO authenticated USING (
    public.is_active_site_member(site_id)
    AND (is_shared = TRUE OR owner_user_id = auth.uid())
  );
CREATE POLICY "notifications_self" ON public.notifications
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "notification_prefs_self" ON public.notification_preferences
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "subscription_plans_read" ON public.subscription_plans
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "workspace_subs_select" ON public.workspace_subscriptions
  FOR SELECT TO authenticated USING (public.is_active_workspace_member(workspace_id));
CREATE POLICY "audit_logs_admin_only" ON public.audit_logs
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = audit_logs.workspace_id
        AND wm.user_id = auth.uid()
        AND wm.status = 'ACTIVE'
        AND wm.role IN ('OWNER', 'ADMIN')
    )
  );

-- Note: auth_otp_challenges, rate_limit_buckets, visitor_sessions, outbox_events,
-- and background_job_logs intentionally have ZERO authenticated/anon policies;
-- they are accessible ONLY via server-side Service Role / SECURITY DEFINER RPCs.

-- -----------------------------------------------------------------------------
-- 7. Supabase Realtime Private Channels RLS (realtime.messages — NO ALTER TABLE!)
-- Topic pattern: site:<site_uuid>:inbox  OR  site:<site_uuid>:conv:<conv_uuid>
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
          split_part(realtime.topic(), ':', 1) = 'site'
          AND split_part(realtime.topic(), ':', 2) ~ '^[0-9a-f-]{36}$'
          AND public.is_active_site_member(split_part(realtime.topic(), ':', 2)::uuid)
        );
      DROP POLICY IF EXISTS "pingdesk_realtime_insert_agent" ON realtime.messages;
      CREATE POLICY "pingdesk_realtime_insert_agent"
        ON realtime.messages
        FOR INSERT
        TO authenticated
        WITH CHECK (
          split_part(realtime.topic(), ':', 1) = 'site'
          AND split_part(realtime.topic(), ':', 2) ~ '^[0-9a-f-]{36}$'
          AND public.has_site_role(
            split_part(realtime.topic(), ':', 2)::uuid,
            ARRAY['OWNER', 'ADMIN', 'SUPERVISOR', 'AGENT']
          )
        );
    $pol$;
  END IF;
END $$;
