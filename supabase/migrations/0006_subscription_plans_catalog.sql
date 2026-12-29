-- =============================================================================
-- PingDesk Migration 0006 (Forward-Only Reference Catalog):
-- Ensures canonical subscription_plans catalog rows exist in every environment
-- (production, staging, local) without requiring dev_seed.sql.
-- Required by workspace_subscriptions.plan_id FK and create_workspace_atomic.
-- =============================================================================

INSERT INTO public.subscription_plans (
  id,
  name,
  max_sites,
  max_agents,
  max_monthly_conversations,
  max_storage_mb,
  allow_custom_branding,
  allow_sla_policies
)
VALUES
  ('FREE', 'رایگان (Free)', 1, 2, 500, 100, FALSE, FALSE),
  ('PRO', 'حرفه‌ای (Pro)', 5, 10, 10000, 2048, TRUE, TRUE),
  ('TEAM', 'تیمی (Team)', 20, 50, 100000, 10240, TRUE, TRUE),
  ('ENTERPRISE', 'سازمانی (Enterprise)', 100, 500, 1000000, 102400, TRUE, TRUE)
ON CONFLICT (id) DO NOTHING;
