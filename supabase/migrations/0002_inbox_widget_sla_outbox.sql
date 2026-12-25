-- =============================================================================
-- PingDesk Migration 0002: Departments, Widget Config Versions, Visitor Identity,
-- Conversations, Messages, Attachments, SLA, CSAT, Macros, Notifications & Outbox
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Departments & Department Members (Selectable Default + Custom Departments)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 80),
  description TEXT NOT NULL DEFAULT '',
  emoji TEXT NOT NULL DEFAULT '💬',
  color TEXT NOT NULL DEFAULT '#6366F1' CHECK (color ~ '^#[0-9a-fA-F]{6}$'),
  greeting_message TEXT NOT NULL DEFAULT '',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, site_id, id),
  FOREIGN KEY (workspace_id, site_id) REFERENCES public.sites(workspace_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_departments_site_enabled ON public.departments (site_id, is_enabled, sort_order);

CREATE TABLE IF NOT EXISTS public.department_members (
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  department_id UUID NOT NULL,
  user_id UUID NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (department_id, user_id),
  FOREIGN KEY (workspace_id, site_id, department_id)
    REFERENCES public.departments(workspace_id, site_id, id) ON DELETE CASCADE,
  FOREIGN KEY (workspace_id, site_id, user_id)
    REFERENCES public.site_members(workspace_id, site_id, user_id) ON DELETE CASCADE
);

-- -----------------------------------------------------------------------------
-- 2. Widget Configurations & Version History (Draft / Publish / Rollback)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.widget_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL UNIQUE,
  draft_config JSONB NOT NULL,
  published_config JSONB NOT NULL,
  published_version INTEGER NOT NULL DEFAULT 1 CHECK (published_version >= 1),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (workspace_id, site_id) REFERENCES public.sites(workspace_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.widget_config_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  widget_config_id UUID NOT NULL REFERENCES public.widget_configs(id) ON DELETE RESTRICT,
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  version_number INTEGER NOT NULL CHECK (version_number >= 1),
  config_snapshot JSONB NOT NULL,
  published_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (widget_config_id, version_number),
  FOREIGN KEY (workspace_id, site_id) REFERENCES public.sites(workspace_id, id) ON DELETE RESTRICT
);

-- -----------------------------------------------------------------------------
-- 3. Visitor Identity & Scoped Sessions (No Third-Party Cookie Dependency)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.visitor_identities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'بازدیدکننده',
  email TEXT,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (workspace_id, site_id, id),
  FOREIGN KEY (workspace_id, site_id) REFERENCES public.sites(workspace_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.visitor_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  visitor_identity_id UUID NOT NULL,
  token_hash TEXT NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  origin_host TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (workspace_id, site_id, visitor_identity_id)
    REFERENCES public.visitor_identities(workspace_id, site_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_visitor_sessions_active
  ON public.visitor_sessions (token_hash, expires_at)
  WHERE revoked_at IS NULL;

-- -----------------------------------------------------------------------------
-- 4. Conversations (Unified 4-State Lifecycle + Optimistic Locking version)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  visitor_identity_id UUID NOT NULL,
  department_id UUID,
  assigned_agent_id UUID,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PENDING', 'RESOLVED', 'ARCHIVED')),
  priority TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  subject TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  current_page_url TEXT,
  referrer_url TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  reopen_count INTEGER NOT NULL DEFAULT 0 CHECK (reopen_count >= 0),
  last_message_preview TEXT NOT NULL DEFAULT '',
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  first_response_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  sla_due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, site_id, id),
  FOREIGN KEY (workspace_id, site_id) REFERENCES public.sites(workspace_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (workspace_id, site_id, visitor_identity_id)
    REFERENCES public.visitor_identities(workspace_id, site_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (workspace_id, site_id, department_id)
    REFERENCES public.departments(workspace_id, site_id, id) ON DELETE SET NULL,
  FOREIGN KEY (workspace_id, site_id, assigned_agent_id)
    REFERENCES public.site_members(workspace_id, site_id, user_id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_conversations_inbox_cursor
  ON public.conversations (site_id, status, last_message_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_agent
  ON public.conversations (site_id, assigned_agent_id, status);
CREATE INDEX IF NOT EXISTS idx_conversations_department
  ON public.conversations (site_id, department_id, status);

-- -----------------------------------------------------------------------------
-- 5. Messages, Delivery Logs, Attachments, Events, Assignments & Read States
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  conversation_id UUID NOT NULL,
  seq_number BIGINT GENERATED ALWAYS AS IDENTITY,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('VISITOR', 'AGENT', 'SYSTEM')),
  sender_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  content TEXT NOT NULL CHECK (char_length(content) <= 8000),
  is_internal_note BOOLEAN NOT NULL DEFAULT FALSE,
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (conversation_id, idempotency_key),
  UNIQUE (workspace_id, site_id, id),
  FOREIGN KEY (workspace_id, site_id, conversation_id)
    REFERENCES public.conversations(workspace_id, site_id, id) ON DELETE RESTRICT,
  -- Visitors can NEVER author internal notes
  CHECK (NOT (sender_type = 'VISITOR' AND is_internal_note = TRUE))
);

CREATE INDEX IF NOT EXISTS idx_messages_conv_seq ON public.messages (conversation_id, seq_number DESC);
CREATE INDEX IF NOT EXISTS idx_messages_search_fts
  ON public.messages USING GIN (to_tsvector('simple', content));

CREATE TABLE IF NOT EXISTS public.message_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  message_id UUID NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('REALTIME', 'SSE', 'EMAIL_FALLBACK')),
  status TEXT NOT NULL CHECK (status IN ('QUEUED', 'DELIVERED', 'FAILED')),
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (workspace_id, site_id, message_id)
    REFERENCES public.messages(workspace_id, site_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.message_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  conversation_id UUID NOT NULL,
  message_id UUID,
  storage_path TEXT NOT NULL UNIQUE,
  safe_file_name TEXT NOT NULL,
  detected_mime TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 5242880),
  scan_status TEXT NOT NULL DEFAULT 'PENDING_SCAN' CHECK (scan_status IN ('PENDING_SCAN', 'CLEAN', 'INFECTED', 'FAILED')),
  uploaded_by_type TEXT NOT NULL CHECK (uploaded_by_type IN ('VISITOR', 'AGENT')),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (workspace_id, site_id, conversation_id)
    REFERENCES public.conversations(workspace_id, site_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (workspace_id, site_id, message_id)
    REFERENCES public.messages(workspace_id, site_id, id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.conversation_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  conversation_id UUID NOT NULL,
  from_agent_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  to_agent_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (workspace_id, site_id, conversation_id)
    REFERENCES public.conversations(workspace_id, site_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.conversation_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  conversation_id UUID NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'CONVERSATION_CREATED',
      'STATUS_CHANGED',
      'CONVERSATION_RESOLVED',
      'CONVERSATION_REOPENED',
      'CONVERSATION_ARCHIVED',
      'ASSIGNED',
      'DEPARTMENT_TRANSFERRED',
      'PRIORITY_CHANGED',
      'TAGS_UPDATED'
    )
  ),
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (workspace_id, site_id, conversation_id)
    REFERENCES public.conversations(workspace_id, site_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_conv_events_conv ON public.conversation_events (conversation_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.conversation_read_states (
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_read_seq BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.csat_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  conversation_id UUID NOT NULL UNIQUE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '' CHECK (char_length(comment) <= 1000),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (workspace_id, site_id, conversation_id)
    REFERENCES public.conversations(workspace_id, site_id, id) ON DELETE RESTRICT
);

-- -----------------------------------------------------------------------------
-- 6. Productivity, SLA, Business Hours, Notifications & Transactional Outbox
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.macros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  owner_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_shared BOOLEAN NOT NULL DEFAULT TRUE,
  shortcut TEXT NOT NULL CHECK (shortcut ~ '^/[a-z0-9_-]{2,32}$'),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 80),
  category TEXT NOT NULL DEFAULT 'general',
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (workspace_id, site_id) REFERENCES public.sites(workspace_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.saved_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 60),
  filters JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (workspace_id, site_id) REFERENCES public.sites(workspace_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.business_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  open_time TIME NOT NULL,
  close_time TIME NOT NULL,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (site_id, day_of_week),
  FOREIGN KEY (workspace_id, site_id) REFERENCES public.sites(workspace_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  holiday_date DATE NOT NULL,
  label TEXT NOT NULL,
  UNIQUE (site_id, holiday_date),
  FOREIGN KEY (workspace_id, site_id) REFERENCES public.sites(workspace_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.sla_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  site_id UUID NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  first_response_minutes INTEGER NOT NULL CHECK (first_response_minutes >= 1),
  resolution_minutes INTEGER NOT NULL CHECK (resolution_minutes >= 5),
  UNIQUE (site_id, priority),
  FOREIGN KEY (workspace_id, site_id) REFERENCES public.sites(workspace_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  browser_push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  muted_event_types TEXT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_path TEXT,
  dedup_key TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, dedup_key)
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS public.notification_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('IN_APP', 'EMAIL', 'BROWSER')),
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'SENT', 'FAILED')),
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.outbox_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'DEAD_LETTER')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 20),
  next_retry_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dead_lettered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_outbox_pending
  ON public.outbox_events (status, next_retry_at)
  WHERE status = 'PENDING';

CREATE TABLE IF NOT EXISTS public.background_job_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outbox_event_id UUID NOT NULL REFERENCES public.outbox_events(id) ON DELETE CASCADE,
  worker_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('STARTED', 'SUCCEEDED', 'FAILED', 'DEAD_LETTERED')),
  duration_ms INTEGER,
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
