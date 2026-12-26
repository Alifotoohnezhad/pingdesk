import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATION_0004_PATH = path.resolve(
  process.cwd(),
  "supabase/migrations/0004_remediation_rpc_rls_outbox.sql",
);

describe("PostgreSQL SECURITY DEFINER & Privilege Static Invariants (Migration 0004)", () => {
  const sql = fs.readFileSync(MIGRATION_0004_PATH, "utf8");

  it("configures strict SET search_path = pg_catalog (no public in search_path) on EVERY SECURITY DEFINER function", () => {
    const fnBlocks = sql.split(/CREATE OR REPLACE FUNCTION\s+/i).slice(1);
    expect(fnBlocks.length).toBeGreaterThanOrEqual(15);

    for (const block of fnBlocks) {
      const fnBody = block.split(/\$\$\s*;/)[0] ?? block;
      const nameMatch = /^([a-zA-Z0-9_.]+)/.exec(fnBody);
      const fnName = nameMatch?.[1] ?? "unknown";
      if (/SECURITY DEFINER/i.test(fnBody)) {
        expect(fnBody, `Function ${fnName} must set search_path = pg_catalog`).toMatch(
          /SET\s+search_path\s*=\s*pg_catalog\s*\n/i,
        );
        expect(fnBody, `Function ${fnName} must not use dynamic EXECUTE`).not.toMatch(
          /\bEXECUTE\s+('|"|\$|format\()/i,
        );
      }
    }
  });

  it("enforces ALTER DEFAULT PRIVILEGES, s.status = 'ACTIVE', widget schema validation, and analytics RPC", () => {
    expect(sql).toContain(
      "ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;",
    );
    expect(sql).toContain(
      "ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;",
    );
    expect(sql).not.toContain("s.status <> 'ARCHIVED'");
    expect(sql).toContain("public.validate_widget_config_jsonb");
    expect(sql).toContain("public.get_site_analytics_summary");
    expect(sql).toContain("public.get_public_widget_bootstrap");
    expect(sql).toContain("idx_audit_logs_outbox_idempotency");
    expect(sql).not.toContain('CREATE POLICY "conversations_update_agent"');
  });

  it("locks service-only RPCs and prevents service_role impersonation on authenticated RPCs", () => {
    for (const sig of [
      "public.consume_otp_challenge_atomic(UUID, TEXT)",
      "public.consume_rate_limit_atomic(TEXT, INTEGER, INTEGER)",
      "public.claim_outbox_events(INTEGER, TEXT, INTEGER)",
    ]) {
      expect(sql).toContain(`REVOKE ALL ON FUNCTION ${sig} FROM PUBLIC, anon, authenticated;`);
      expect(sql).toContain(`GRANT EXECUTE ON FUNCTION ${sig} TO service_role;`);
    }

    expect(sql).toMatch(
      /REVOKE ALL ON FUNCTION public\.update_conversation_atomic\([\s\S]*?\)\s*FROM PUBLIC, anon, service_role;/,
    );
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.get_site_analytics_summary(UUID, UUID) FROM PUBLIC, anon, service_role;",
    );
  });
});
