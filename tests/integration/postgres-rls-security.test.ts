import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { widgetConfigDtoSchema } from "@/lib/validation/schemas";
import { DEFAULT_WIDGET_CONFIG } from "@/types/database";

const ROOT = process.cwd();
const MIGRATIONS = [
  "supabase/migrations/0001_core_multitenancy.sql",
  "supabase/migrations/0002_inbox_widget_sla_outbox.sql",
  "supabase/migrations/0003_atomic_rpcs_and_rls.sql",
  "supabase/migrations/0004_remediation_rpc_rls_outbox.sql",
  "supabase/migrations/0005_pre_staging_completion.sql",
  "supabase/migrations/0006_subscription_plans_catalog.sql",
];

// Deterministic test UUIDs
const WS_A = "10000000-0000-4000-8000-000000000001";
const WS_B = "10000000-0000-4000-8000-000000000002";
const SITE_A = "20000000-0000-4000-8000-000000000001";
const SITE_B = "20000000-0000-4000-8000-000000000002";
const SITE_FRESH = "20000000-0000-4000-8000-000000000003";

const USER_OWNER = "30000000-0000-4000-8000-000000000001";
const USER_ADMIN = "30000000-0000-4000-8000-000000000002";
const USER_SUPERVISOR = "30000000-0000-4000-8000-000000000003";
const USER_AGENT = "30000000-0000-4000-8000-000000000004";
const USER_VIEWER = "30000000-0000-4000-8000-000000000005";
const USER_SUSPENDED = "30000000-0000-4000-8000-000000000006";
const USER_OUTSIDER = "30000000-0000-4000-8000-000000000007";
const USER_REVOKE_LIVE = "30000000-0000-4000-8000-000000000008";

const VISITOR_A1 = "40000000-0000-4000-8000-000000000001";
const VISITOR_A2 = "40000000-0000-4000-8000-000000000002";
const VISITOR_B1 = "40000000-0000-4000-8000-000000000003";

const CONV_ASSIGNED = "50000000-0000-4000-8000-000000000001";
const CONV_UNASSIGNED = "50000000-0000-4000-8000-000000000002";
const CONV_B = "50000000-0000-4000-8000-000000000003";
const CONV_ARCHIVED = "50000000-0000-4000-8000-000000000004";
const CONV_CONCURRENT = "50000000-0000-4000-8000-000000000005";

const DEPT_DEFAULT = "60000000-0000-4000-8000-000000000001";
const NOTIF_AGENT = "70000000-0000-4000-8000-000000000001";
const NOTIF_SUSPENDED = "70000000-0000-4000-8000-000000000002";

const VALID_CONFIG_JSON = JSON.stringify(DEFAULT_WIDGET_CONFIG);
const VALID_CONFIG_2_JSON = JSON.stringify({
  ...DEFAULT_WIDGET_CONFIG,
  brandHex: "#22D3EE",
  headerTitle: "PingDesk Support v2",
});

function findPgBinDir(): string {
  const candidates = [
    process.env.PG_BIN_DIR,
    "C:\\Program Files\\PostgreSQL\\19\\bin",
    "C:\\Program Files\\PostgreSQL\\17\\bin",
    "C:\\Program Files\\PostgreSQL\\16\\bin",
    "/usr/lib/postgresql/17/bin",
    "/usr/lib/postgresql/16/bin",
    "/usr/local/bin",
    "/opt/homebrew/bin",
  ].filter((x): x is string => Boolean(x));

  for (const dir of candidates) {
    const psqlName = process.platform === "win32" ? "psql.exe" : "psql";
    const initdbName = process.platform === "win32" ? "initdb.exe" : "initdb";
    if (fs.existsSync(path.join(dir, psqlName)) && fs.existsSync(path.join(dir, initdbName))) {
      return dir;
    }
  }
  throw new Error(
    "Local PostgreSQL binaries (psql, initdb, pg_ctl) not found. Set PG_BIN_DIR to run real PostgreSQL tests.",
  );
}

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close();
        reject(new Error("Could not acquire ephemeral port"));
        return;
      }
      const { port } = addr;
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

describe("Real PostgreSQL 19 — Full Security, RLS, Contracts & Multi-Connection Concurrency", () => {
  let pgBin = "";
  let dataDir = "";
  let port = 0;

  const binPath = (name: string) =>
    path.join(pgBin, process.platform === "win32" ? `${name}.exe` : name);

  function execPsql(sql: string, dbName = "pingdesk_test"): string {
    return execFileSync(
      binPath("psql"),
      [
        "-h",
        "127.0.0.1",
        "-p",
        String(port),
        "-U",
        "postgres",
        "-d",
        dbName,
        "-v",
        "ON_ERROR_STOP=1",
        "-q",
        "-X",
        "-t",
        "-A",
        "-c",
        sql,
      ],
      { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] },
    )
      .replace(/\r\n/g, "\n")
      .trim();
  }

  function execPsqlFile(filePath: string, dbName = "pingdesk_test"): void {
    execFileSync(
      binPath("psql"),
      [
        "-h",
        "127.0.0.1",
        "-p",
        String(port),
        "-U",
        "postgres",
        "-d",
        dbName,
        "-v",
        "ON_ERROR_STOP=1",
        "-q",
        "-X",
        "-f",
        filePath,
      ],
      { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] },
    );
  }

  function buildRoleScript(params: {
    role: "anon" | "authenticated" | "service_role";
    userId?: string;
    realtimeTopic?: string;
    sql: string;
  }): string {
    return [
      "BEGIN;",
      `SET LOCAL ROLE ${params.role};`,
      params.userId
        ? `SET LOCAL "request.jwt.claim.sub" = '${params.userId}';`
        : `SET LOCAL "request.jwt.claim.sub" = '';`,
      params.realtimeTopic ? `SET LOCAL "realtime.topic" = '${params.realtimeTopic}';` : "",
      params.sql,
      "COMMIT;",
    ]
      .filter(Boolean)
      .join("\n");
  }

  function runAs(params: {
    role: "anon" | "authenticated" | "service_role";
    userId?: string;
    realtimeTopic?: string;
    sql: string;
  }): { ok: boolean; stdout: string; stderr: string } {
    try {
      const stdout = execFileSync(
        binPath("psql"),
        [
          "-h",
          "127.0.0.1",
          "-p",
          String(port),
          "-U",
          "postgres",
          "-d",
          "pingdesk_test",
          "-v",
          "ON_ERROR_STOP=1",
          "-q",
          "-X",
          "-t",
          "-A",
        ],
        { input: buildRoleScript(params), encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] },
      )
        .replace(/\r\n/g, "\n")
        .trim();
      return { ok: true, stdout, stderr: "" };
    } catch (err) {
      const e = err as { stdout?: string; stderr?: string };
      return { ok: false, stdout: String(e.stdout ?? ""), stderr: String(e.stderr ?? "") };
    }
  }

  /**
   * Spawns a truly independent OS process + TCP PostgreSQL connection for genuine multi-connection concurrency testing.
   */
  function runAsAsync(params: {
    role: "anon" | "authenticated" | "service_role";
    userId?: string;
    realtimeTopic?: string;
    sql: string;
  }): Promise<{ ok: boolean; stdout: string; stderr: string }> {
    return new Promise((resolve) => {
      const child = spawn(
        binPath("psql"),
        [
          "-h",
          "127.0.0.1",
          "-p",
          String(port),
          "-U",
          "postgres",
          "-d",
          "pingdesk_test",
          "-v",
          "ON_ERROR_STOP=1",
          "-q",
          "-X",
          "-t",
          "-A",
        ],
        { stdio: ["pipe", "pipe", "pipe"] },
      );

      let stdout = "";
      let stderr = "";
      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => {
        stdout += chunk;
      });
      child.stderr.on("data", (chunk: string) => {
        stderr += chunk;
      });
      child.on("close", (code) => {
        resolve({
          ok: code === 0,
          stdout: stdout.replace(/\r\n/g, "\n").trim(),
          stderr: stderr.replace(/\r\n/g, "\n").trim(),
        });
      });

      child.stdin.write(buildRoleScript(params));
      child.stdin.end();
    });
  }

  beforeAll(async () => {
    pgBin = findPgBinDir();
    port = await getFreePort();
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "pingdesk-pg-rls-"));

    execFileSync(
      binPath("initdb"),
      ["-D", dataDir, "-U", "postgres", "-A", "trust", "--encoding=UTF8", "--no-locale"],
      { stdio: "pipe" },
    );

    const logFile = path.join(dataDir, "postgres.log");
    execFileSync(
      binPath("pg_ctl"),
      ["-D", dataDir, "-l", logFile, "-w", "-t", "30", "-o", `-p ${port} -h 127.0.0.1`, "start"],
      { stdio: "ignore", timeout: 35_000 },
    );

    execPsql("CREATE DATABASE pingdesk_test;", "postgres");

    // Bootstrap Supabase-compatible roles, auth/realtime/storage schemas & hostile default privileges
    execPsql(`
      CREATE ROLE anon NOLOGIN NOINHERIT;
      CREATE ROLE authenticated NOLOGIN NOINHERIT;
      CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;

      GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT ALL ON TABLES TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;

      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id UUID PRIMARY KEY, email TEXT NOT NULL);
      CREATE OR REPLACE FUNCTION auth.uid()
      RETURNS UUID LANGUAGE sql STABLE AS $fn$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $fn$;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
      GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;

      CREATE SCHEMA realtime;
      CREATE TABLE realtime.messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        topic TEXT NOT NULL,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb
      );
      ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
      CREATE OR REPLACE FUNCTION realtime.topic()
      RETURNS TEXT LANGUAGE sql STABLE AS $fn$
        SELECT COALESCE(current_setting('realtime.topic', true), '');
      $fn$;
      GRANT USAGE ON SCHEMA realtime TO authenticated, service_role;
      GRANT SELECT, INSERT ON TABLE realtime.messages TO authenticated, service_role;
      GRANT EXECUTE ON FUNCTION realtime.topic() TO authenticated, service_role;

      CREATE SCHEMA storage;
      CREATE TABLE storage.buckets (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        public BOOLEAN NOT NULL DEFAULT FALSE,
        file_size_limit BIGINT
      );
    `);

    for (const rel of MIGRATIONS) {
      execPsqlFile(path.resolve(ROOT, rel));
    }

    execPsql(`
      INSERT INTO auth.users (id, email) VALUES
        ('${USER_OWNER}', 'owner@acme.test'),
        ('${USER_ADMIN}', 'admin@acme.test'),
        ('${USER_SUPERVISOR}', 'supervisor@acme.test'),
        ('${USER_AGENT}', 'agent@acme.test'),
        ('${USER_VIEWER}', 'viewer@acme.test'),
        ('${USER_SUSPENDED}', 'suspended@acme.test'),
        ('${USER_OUTSIDER}', 'outsider@other.test'),
        ('${USER_REVOKE_LIVE}', 'revokelive@acme.test');

      INSERT INTO public.profiles (id, email, full_name) VALUES
        ('${USER_OWNER}', 'owner@acme.test', 'Owner User'),
        ('${USER_ADMIN}', 'admin@acme.test', 'Admin User'),
        ('${USER_SUPERVISOR}', 'supervisor@acme.test', 'Supervisor User'),
        ('${USER_AGENT}', 'agent@acme.test', 'Agent User'),
        ('${USER_VIEWER}', 'viewer@acme.test', 'Viewer User'),
        ('${USER_SUSPENDED}', 'suspended@acme.test', 'Suspended Agent'),
        ('${USER_OUTSIDER}', 'outsider@other.test', 'Other Tenant Owner'),
        ('${USER_REVOKE_LIVE}', 'revokelive@acme.test', 'Revoke Live Supervisor');

      INSERT INTO public.workspaces (id, name, slug, created_by) VALUES
        ('${WS_A}', 'Acme Corp', 'acme-corp', '${USER_OWNER}'),
        ('${WS_B}', 'Other Corp', 'other-corp', '${USER_OUTSIDER}');

      INSERT INTO public.workspace_members (workspace_id, user_id, role, status) VALUES
        ('${WS_A}', '${USER_OWNER}', 'OWNER', 'ACTIVE'),
        ('${WS_A}', '${USER_ADMIN}', 'ADMIN', 'ACTIVE'),
        ('${WS_A}', '${USER_SUPERVISOR}', 'SUPERVISOR', 'ACTIVE'),
        ('${WS_A}', '${USER_AGENT}', 'AGENT', 'ACTIVE'),
        ('${WS_A}', '${USER_VIEWER}', 'VIEWER', 'ACTIVE'),
        ('${WS_A}', '${USER_SUSPENDED}', 'AGENT', 'SUSPENDED'),
        ('${WS_A}', '${USER_REVOKE_LIVE}', 'SUPERVISOR', 'ACTIVE'),
        ('${WS_B}', '${USER_OUTSIDER}', 'OWNER', 'ACTIVE');

      INSERT INTO public.sites (id, workspace_id, name, site_key, status) VALUES
        ('${SITE_A}', '${WS_A}', 'Acme Main', 'pk_live_acme1234567890123456', 'ACTIVE'),
        ('${SITE_B}', '${WS_B}', 'Other Main', 'pk_live_other123456789012345', 'ACTIVE'),
        ('${SITE_FRESH}', '${WS_A}', 'Fresh Site', 'pk_live_fresh123456789012345', 'ACTIVE');

      INSERT INTO public.site_members (workspace_id, site_id, user_id, role, status) VALUES
        ('${WS_A}', '${SITE_A}', '${USER_OWNER}', 'OWNER', 'ACTIVE'),
        ('${WS_A}', '${SITE_A}', '${USER_ADMIN}', 'ADMIN', 'ACTIVE'),
        ('${WS_A}', '${SITE_A}', '${USER_SUPERVISOR}', 'SUPERVISOR', 'ACTIVE'),
        ('${WS_A}', '${SITE_A}', '${USER_AGENT}', 'AGENT', 'ACTIVE'),
        ('${WS_A}', '${SITE_A}', '${USER_VIEWER}', 'VIEWER', 'ACTIVE'),
        ('${WS_A}', '${SITE_A}', '${USER_SUSPENDED}', 'AGENT', 'ACTIVE'),
        ('${WS_A}', '${SITE_A}', '${USER_REVOKE_LIVE}', 'SUPERVISOR', 'ACTIVE'),
        ('${WS_A}', '${SITE_FRESH}', '${USER_ADMIN}', 'ADMIN', 'ACTIVE'),
        ('${WS_B}', '${SITE_B}', '${USER_OUTSIDER}', 'OWNER', 'ACTIVE');

      INSERT INTO public.departments (id, workspace_id, site_id, name, is_default, is_custom, is_enabled) VALUES
        ('${DEPT_DEFAULT}', '${WS_A}', '${SITE_A}', 'Support Default', TRUE, FALSE, TRUE);

      INSERT INTO public.widget_configs (workspace_id, site_id, draft_config, published_config, published_version, updated_by) VALUES
        ('${WS_A}', '${SITE_A}', '${VALID_CONFIG_JSON}'::jsonb, '${VALID_CONFIG_JSON}'::jsonb, 1, '${USER_OWNER}');

      INSERT INTO public.widget_config_versions (widget_config_id, workspace_id, site_id, version_number, config_snapshot, published_by)
      SELECT id, workspace_id, site_id, 1, published_config, '${USER_OWNER}' FROM public.widget_configs WHERE site_id = '${SITE_A}';

      INSERT INTO public.visitor_identities (id, workspace_id, site_id, display_name) VALUES
        ('${VISITOR_A1}', '${WS_A}', '${SITE_A}', 'Visitor Assigned'),
        ('${VISITOR_A2}', '${WS_A}', '${SITE_A}', 'Visitor Unassigned'),
        ('${VISITOR_B1}', '${WS_B}', '${SITE_B}', 'Visitor Tenant B');

      INSERT INTO public.conversations (id, workspace_id, site_id, visitor_identity_id, department_id, assigned_agent_id, status, priority, subject, version, last_message_preview) VALUES
        ('${CONV_ASSIGNED}', '${WS_A}', '${SITE_A}', '${VISITOR_A1}', '${DEPT_DEFAULT}', '${USER_AGENT}', 'OPEN', 'NORMAL', 'Assigned Ticket', 1, 'Initial preview'),
        ('${CONV_UNASSIGNED}', '${WS_A}', '${SITE_A}', '${VISITOR_A2}', '${DEPT_DEFAULT}', NULL, 'OPEN', 'NORMAL', 'Unassigned Ticket', 1, 'Unassigned preview'),
        ('${CONV_ARCHIVED}', '${WS_A}', '${SITE_A}', '${VISITOR_A1}', '${DEPT_DEFAULT}', '${USER_AGENT}', 'ARCHIVED', 'NORMAL', 'Archived Ticket', 1, 'Archived preview'),
        ('${CONV_CONCURRENT}', '${WS_A}', '${SITE_A}', '${VISITOR_A2}', '${DEPT_DEFAULT}', '${USER_AGENT}', 'OPEN', 'NORMAL', 'Concurrent Ticket', 1, 'Concurrent preview'),
        ('${CONV_B}', '${WS_B}', '${SITE_B}', '${VISITOR_B1}', NULL, '${USER_OUTSIDER}', 'OPEN', 'NORMAL', 'Tenant B Ticket', 1, 'Tenant B preview');

      INSERT INTO public.messages (workspace_id, site_id, conversation_id, sender_type, sender_user_id, content, is_internal_note, idempotency_key) VALUES
        ('${WS_A}', '${SITE_A}', '${CONV_ASSIGNED}', 'VISITOR', NULL, 'Public message on assigned conv', FALSE, '11111111-1111-4111-8111-000000000001'),
        ('${WS_A}', '${SITE_A}', '${CONV_ASSIGNED}', 'AGENT', '${USER_AGENT}', 'Internal note on assigned conv', TRUE, '11111111-1111-4111-8111-000000000002'),
        ('${WS_A}', '${SITE_A}', '${CONV_UNASSIGNED}', 'VISITOR', NULL, 'Secret unassigned visitor message', FALSE, '11111111-1111-4111-8111-000000000003'),
        ('${WS_B}', '${SITE_B}', '${CONV_B}', 'VISITOR', NULL, 'Tenant B private message', FALSE, '11111111-1111-4111-8111-000000000004');

      INSERT INTO public.csat_responses (workspace_id, site_id, conversation_id, rating, comment) VALUES
        ('${WS_A}', '${SITE_A}', '${CONV_UNASSIGNED}', 5, 'Great service'),
        ('${WS_A}', '${SITE_A}', '${CONV_ASSIGNED}', 4, 'Good');

      INSERT INTO public.message_attachments (workspace_id, site_id, conversation_id, storage_path, safe_file_name, detected_mime, byte_size, scan_status, uploaded_by_type) VALUES
        ('${WS_A}', '${SITE_A}', '${CONV_ASSIGNED}', '${WS_A}/${SITE_A}/${CONV_ASSIGNED}/a.png', 'a.png', 'image/png', 120, 'CLEAN', 'AGENT'),
        ('${WS_A}', '${SITE_A}', '${CONV_UNASSIGNED}', '${WS_A}/${SITE_A}/${CONV_UNASSIGNED}/b.png', 'b.png', 'image/png', 120, 'CLEAN', 'VISITOR');

      INSERT INTO public.notifications (id, workspace_id, user_id, event_type, title, body, dedup_key) VALUES
        ('${NOTIF_AGENT}', '${WS_A}', '${USER_AGENT}', 'ASSIGNED', 'Ticket Assigned', 'You have a ticket', 'dedup-1'),
        ('${NOTIF_SUSPENDED}', '${WS_A}', '${USER_SUSPENDED}', 'ASSIGNED', 'Old Notice', 'Should be hidden when suspended', 'dedup-2');

      INSERT INTO realtime.messages (topic, payload) VALUES
        ('site:${SITE_A}:inbox', '{"kind":"inbox"}'::jsonb),
        ('site:${SITE_A}:conv:${CONV_ASSIGNED}', '{"kind":"assigned"}'::jsonb),
        ('site:${SITE_A}:conv:${CONV_UNASSIGNED}', '{"kind":"unassigned"}'::jsonb),
        ('site:${SITE_A}:agent:${USER_AGENT}', '{"kind":"agent_personal"}'::jsonb),
        ('site:${SITE_B}:conv:${CONV_B}', '{"kind":"tenant_b"}'::jsonb);
    `);
  }, 60_000);

  afterAll(() => {
    if (dataDir) {
      try {
        execFileSync(binPath("pg_ctl"), ["-D", dataDir, "-m", "fast", "-w", "stop"], {
          stdio: "ignore",
          timeout: 15_000,
        });
      } catch {
        // Ignore if already stopped
      }
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
  });

  it("1. blocks direct conversation UPDATE, actor spoofing, tag overflow & ARCHIVED posting while trigger syncs safely without internal-note leakage", () => {
    // Direct UPDATE blocked for AGENT and OWNER
    expect(
      runAs({
        role: "authenticated",
        userId: USER_AGENT,
        sql: `UPDATE public.conversations SET status = 'ARCHIVED', priority = 'URGENT', version = 1 WHERE id = '${CONV_ASSIGNED}';`,
      }).ok,
    ).toBe(false);

    // Actor spoofing: AGENT claims p_actor_user_id = USER_OWNER -> FORBIDDEN
    const spoofed = runAs({
      role: "authenticated",
      userId: USER_AGENT,
      sql: `SELECT outcome FROM public.update_conversation_atomic('${WS_A}', '${SITE_A}', '${CONV_ASSIGNED}', 1, '${USER_OWNER}', 'RESOLVED', NULL, FALSE, NULL, FALSE, NULL, NULL);`,
    });
    expect(spoofed.ok).toBe(true);
    expect(spoofed.stdout).toBe("FORBIDDEN");

    // Tag overflow (>15 tags) -> INVALID_TARGET
    const tooManyTags = Array.from({ length: 16 }, (_, i) => `'t${i}'`).join(",");
    const tagOverflow = runAs({
      role: "authenticated",
      userId: USER_SUPERVISOR,
      sql: `SELECT outcome FROM public.update_conversation_atomic('${WS_A}', '${SITE_A}', '${CONV_ASSIGNED}', 1, '${USER_SUPERVISOR}', NULL, NULL, FALSE, NULL, FALSE, NULL, ARRAY[${tooManyTags}]);`,
    });
    expect(tagOverflow.ok).toBe(true);
    expect(tagOverflow.stdout).toBe("INVALID_TARGET");

    // Posting into ARCHIVED conversation denied by RLS
    const archivedPost = runAs({
      role: "authenticated",
      userId: USER_AGENT,
      sql: `INSERT INTO public.messages (workspace_id, site_id, conversation_id, sender_type, sender_user_id, content, is_internal_note, idempotency_key)
            VALUES ('${WS_A}', '${SITE_A}', '${CONV_ARCHIVED}', 'AGENT', '${USER_AGENT}', 'Should fail on archived', FALSE, '11111111-1111-4111-8111-000000000101');`,
    });
    expect(archivedPost.ok).toBe(false);
    expect(archivedPost.stderr).toMatch(/row-level security/i);

    // Internal note MUST NOT leak into last_message_preview or set first_response_at
    const internalNote = runAs({
      role: "authenticated",
      userId: USER_AGENT,
      sql: `INSERT INTO public.messages (workspace_id, site_id, conversation_id, sender_type, sender_user_id, content, is_internal_note, idempotency_key)
            VALUES ('${WS_A}', '${SITE_A}', '${CONV_ASSIGNED}', 'AGENT', '${USER_AGENT}', 'TOP SECRET INTERNAL NOTE', TRUE, '11111111-1111-4111-8111-000000000102');`,
    });
    expect(internalNote.ok).toBe(true);
    const afterInternal = execPsql(
      `SELECT last_message_preview || '|' || (first_response_at IS NULL)::TEXT FROM public.conversations WHERE id = '${CONV_ASSIGNED}';`,
    );
    expect(afterInternal).not.toContain("TOP SECRET");
    expect(afterInternal.endsWith("|true")).toBe(true);

    // Public AGENT reply DOES update preview & first_response_at
    const publicReply = runAs({
      role: "authenticated",
      userId: USER_AGENT,
      sql: `INSERT INTO public.messages (workspace_id, site_id, conversation_id, sender_type, sender_user_id, content, is_internal_note, idempotency_key)
            VALUES ('${WS_A}', '${SITE_A}', '${CONV_ASSIGNED}', 'AGENT', '${USER_AGENT}', 'Visible agent answer', FALSE, '11111111-1111-4111-8111-000000000103');`,
    });
    expect(publicReply.ok).toBe(true);

    // Backdated historical message MUST NOT rewind last_message_at or overwrite newer preview
    execPsql(`
      INSERT INTO public.messages (workspace_id, site_id, conversation_id, sender_type, sender_user_id, content, is_internal_note, idempotency_key, created_at)
      VALUES ('${WS_A}', '${SITE_A}', '${CONV_ASSIGNED}', 'VISITOR', NULL, 'Ancient message from 2020', FALSE, '11111111-1111-4111-8111-000000000104', '2020-01-01T00:00:00Z');
    `);
    const afterBackdated = execPsql(
      `SELECT last_message_preview || '|' || (last_message_at > '2024-01-01'::timestamptz)::TEXT FROM public.conversations WHERE id = '${CONV_ASSIGNED}';`,
    );
    expect(afterBackdated).toBe("Visible agent answer|true");
  });

  it("2. H-1: enforces 1:1 Zod/PostgreSQL widget schema validation, separates initial Draft from Published, and supports rollback", () => {
    // Contract test: every invalid payload rejected by BOTH Zod and PostgreSQL RPC
    const invalidConfigs: unknown[] = [
      {},
      { ...DEFAULT_WIDGET_CONFIG, brandHex: "red; background:url(javascript:alert(1))" },
      { ...DEFAULT_WIDGET_CONFIG, opacity: 10 },
      { ...DEFAULT_WIDGET_CONFIG, offsetX: 99 },
      { ...DEFAULT_WIDGET_CONFIG, borderRadius: 50 },
      { ...DEFAULT_WIDGET_CONFIG, widgetTheme: "neon" },
      { ...DEFAULT_WIDGET_CONFIG, headerTitle: 12345 },
      { ...DEFAULT_WIDGET_CONFIG, welcomeMessage: "x".repeat(245) },
      { ...DEFAULT_WIDGET_CONFIG, unknownEvilField: true },
      { ...DEFAULT_WIDGET_CONFIG, brandHex: { nested: "#4F46E5" } },
      { ...DEFAULT_WIDGET_CONFIG, enableAttachments: "yes" },
    ];

    for (const bad of invalidConfigs) {
      expect(widgetConfigDtoSchema.safeParse(bad).success).toBe(false);
      const pgRes = runAs({
        role: "authenticated",
        userId: USER_ADMIN,
        sql: `SELECT * FROM public.save_widget_draft_atomic('${WS_A}', '${SITE_FRESH}', $$${JSON.stringify(bad)}$$::jsonb);`,
      });
      expect(pgRes.ok, `PG must reject invalid config: ${JSON.stringify(bad)}`).toBe(false);
      expect(pgRes.stderr).toMatch(/schema validation/i);
    }

    // Valid config passes Zod AND creates Draft ONLY (published_config = NULL, published_version = 0, ZERO versions/audit)
    expect(widgetConfigDtoSchema.safeParse(DEFAULT_WIDGET_CONFIG).success).toBe(true);
    const firstDraft = runAs({
      role: "authenticated",
      userId: USER_ADMIN,
      sql: `SELECT published_version FROM public.save_widget_draft_atomic('${WS_A}', '${SITE_FRESH}', $$${VALID_CONFIG_JSON}$$::jsonb);`,
    });
    expect(firstDraft.ok).toBe(true);
    expect(firstDraft.stdout).toBe("0");

    const freshState = execPsql(
      `SELECT (published_config IS NULL)::TEXT || '|' || (SELECT COUNT(*) FROM public.widget_config_versions WHERE site_id = '${SITE_FRESH}') FROM public.widget_configs WHERE site_id = '${SITE_FRESH}';`,
    );
    expect(freshState).toBe("true|0");

    // Explicit initial Publish creates version 1 + immutable version row + audit log
    const firstPublish = runAs({
      role: "authenticated",
      userId: USER_ADMIN,
      sql: `SELECT published_version FROM public.publish_widget_config_atomic('${WS_A}', '${SITE_FRESH}', 'publish', NULL);`,
    });
    expect(firstPublish.ok).toBe(true);
    expect(firstPublish.stdout).toBe("1");

    // Save v2 draft -> Publish v2 -> Rollback to v1 creates v3 without deleting history
    expect(
      runAs({
        role: "authenticated",
        userId: USER_ADMIN,
        sql: `SELECT published_version FROM public.save_widget_draft_atomic('${WS_A}', '${SITE_FRESH}', $$${VALID_CONFIG_2_JSON}$$::jsonb);`,
      }).ok,
    ).toBe(true);
    expect(
      runAs({
        role: "authenticated",
        userId: USER_ADMIN,
        sql: `SELECT published_version FROM public.publish_widget_config_atomic('${WS_A}', '${SITE_FRESH}', 'publish', NULL);`,
      }).stdout,
    ).toBe("2");

    const rollback = runAs({
      role: "authenticated",
      userId: USER_ADMIN,
      sql: `SELECT published_version || '|' || (published_config->>'brandHex') FROM public.publish_widget_config_atomic('${WS_A}', '${SITE_FRESH}', 'rollback', 1);`,
    });
    expect(rollback.ok).toBe(true);
    expect(rollback.stdout).toBe("3|#4F46E5");

    const versionCount = execPsql(
      `SELECT COUNT(*) FROM public.widget_config_versions WHERE site_id = '${SITE_FRESH}';`,
    );
    expect(versionCount).toBe("3");
  });

  it("3. H-2: PAUSED site and SUSPENDED workspace immediately block reads, writes, RPCs, analytics, Realtime, and public widget bootstrap", () => {
    // Pause SITE_A
    execPsql(`UPDATE public.sites SET status = 'PAUSED' WHERE id = '${SITE_A}';`);
    try {
      expect(
        runAs({
          role: "authenticated",
          userId: USER_OWNER,
          sql: "SELECT COUNT(*) FROM public.conversations;",
        }).stdout,
      ).toBe("0");

      expect(
        runAs({
          role: "authenticated",
          userId: USER_OWNER,
          sql: `SELECT outcome FROM public.update_conversation_atomic('${WS_A}', '${SITE_A}', '${CONV_ASSIGNED}', 1, '${USER_OWNER}', 'RESOLVED', NULL, FALSE, NULL, FALSE, NULL, NULL);`,
        }).stdout,
      ).toBe("FORBIDDEN");

      expect(
        runAs({
          role: "authenticated",
          userId: USER_ADMIN,
          sql: `SELECT * FROM public.save_widget_draft_atomic('${WS_A}', '${SITE_A}', $$${VALID_CONFIG_JSON}$$::jsonb);`,
        }).ok,
      ).toBe(false);

      expect(
        runAs({
          role: "authenticated",
          userId: USER_VIEWER,
          sql: `SELECT * FROM public.get_site_analytics_summary('${WS_A}', '${SITE_A}');`,
        }).ok,
      ).toBe(false);

      expect(
        runAs({
          role: "authenticated",
          userId: USER_SUPERVISOR,
          realtimeTopic: `site:${SITE_A}:inbox`,
          sql: `SELECT COUNT(*) FROM realtime.messages WHERE topic = 'site:${SITE_A}:inbox';`,
        }).stdout,
      ).toBe("0");

      // Public widget bootstrap returns 0 rows when site is PAUSED
      expect(
        runAs({
          role: "anon",
          sql: "SELECT COUNT(*) FROM public.get_public_widget_bootstrap('pk_live_acme1234567890123456');",
        }).stdout,
      ).toBe("0");
    } finally {
      execPsql(`UPDATE public.sites SET status = 'ACTIVE' WHERE id = '${SITE_A}';`);
    }

    // After reactivating SITE_A, legitimate access returns
    expect(
      runAs({
        role: "anon",
        sql: "SELECT COUNT(*) FROM public.get_public_widget_bootstrap('pk_live_acme1234567890123456');",
      }).stdout,
    ).toBe("1");

    // Suspend WS_A -> blocks all sites under WS_A
    execPsql(`UPDATE public.workspaces SET status = 'SUSPENDED' WHERE id = '${WS_A}';`);
    try {
      expect(
        runAs({
          role: "authenticated",
          userId: USER_OWNER,
          sql: "SELECT COUNT(*) FROM public.conversations;",
        }).stdout,
      ).toBe("0");
      expect(
        runAs({
          role: "anon",
          sql: "SELECT COUNT(*) FROM public.get_public_widget_bootstrap('pk_live_acme1234567890123456');",
        }).stdout,
      ).toBe("0");
    } finally {
      execPsql(`UPDATE public.workspaces SET status = 'ACTIVE' WHERE id = '${WS_A}';`);
    }
  });

  it("4. H-3 & M-3: VIEWER gets aggregate analytics via RPC while raw conversations stay blocked; anon gets public widget bootstrap without 42501", () => {
    // VIEWER still sees 0 raw conversations under RLS
    expect(
      runAs({
        role: "authenticated",
        userId: USER_VIEWER,
        sql: "SELECT COUNT(*) FROM public.conversations;",
      }).stdout,
    ).toBe("0");

    // VIEWER gets accurate site-wide aggregates via get_site_analytics_summary
    const viewerAnalytics = runAs({
      role: "authenticated",
      userId: USER_VIEWER,
      sql: `SELECT total_conversations || '|' || csat_count || '|' || scope FROM public.get_site_analytics_summary('${WS_A}', '${SITE_A}');`,
    });
    expect(viewerAnalytics.ok).toBe(true);
    expect(viewerAnalytics.stdout).toBe("4|2|SITE");

    // AGENT gets SELF-scoped aggregates ONLY
    const agentAnalytics = runAs({
      role: "authenticated",
      userId: USER_AGENT,
      sql: `SELECT total_conversations || '|' || scope FROM public.get_site_analytics_summary('${WS_A}', '${SITE_A}');`,
    });
    expect(agentAnalytics.ok).toBe(true);
    expect(agentAnalytics.stdout).toBe("3|SELF");

    // Cross-tenant outsider denied
    const outsiderAnalytics = runAs({
      role: "authenticated",
      userId: USER_OUTSIDER,
      sql: `SELECT * FROM public.get_site_analytics_summary('${WS_A}', '${SITE_A}');`,
    });
    expect(outsiderAnalytics.ok).toBe(false);

    // M-3: anon calls get_public_widget_bootstrap cleanly without 42501
    const publicWidget = runAs({
      role: "anon",
      sql: "SELECT site_name || '|' || published_version || '|' || (published_config->>'brandHex') FROM public.get_public_widget_bootstrap('pk_live_acme1234567890123456');",
    });
    expect(publicWidget.ok).toBe(true);
    expect(publicWidget.stdout).toBe("Acme Main|1|#4F46E5");
  });

  it("5. M-1 & M-4: ALTER DEFAULT PRIVILEGES locks future tables/functions; default departments cannot be deleted or mutated", () => {
    // M-1: Create a brand-new table & function AFTER 0004 and verify anon/authenticated have ZERO privileges
    execPsql(`
      CREATE TABLE public._probe_future_table (id INT);
      CREATE FUNCTION public._probe_future_fn() RETURNS INT LANGUAGE sql AS 'SELECT 1';
    `);
    try {
      const privCheck = execPsql(`
        SELECT
          has_table_privilege('anon', 'public._probe_future_table', 'SELECT')::TEXT || '|' ||
          has_table_privilege('authenticated', 'public._probe_future_table', 'SELECT')::TEXT || '|' ||
          has_table_privilege('service_role', 'public._probe_future_table', 'SELECT')::TEXT || '|' ||
          has_function_privilege('anon', 'public._probe_future_fn()', 'EXECUTE')::TEXT || '|' ||
          has_function_privilege('authenticated', 'public._probe_future_fn()', 'EXECUTE')::TEXT || '|' ||
          has_function_privilege('service_role', 'public._probe_future_fn()', 'EXECUTE')::TEXT;
      `);
      expect(privCheck).toBe("false|false|true|false|false|true");
    } finally {
      execPsql("DROP TABLE public._probe_future_table; DROP FUNCTION public._probe_future_fn();");
    }

    // M-4: ADMIN cannot delete default department or alter is_default / is_custom
    const delDefault = runAs({
      role: "authenticated",
      userId: USER_ADMIN,
      sql: `DELETE FROM public.departments WHERE id = '${DEPT_DEFAULT}';`,
    });
    expect(delDefault.ok).toBe(true); // RLS filters row out -> 0 rows deleted
    expect(execPsql(`SELECT COUNT(*) FROM public.departments WHERE id = '${DEPT_DEFAULT}';`)).toBe(
      "1",
    );

    const tamperFlag = runAs({
      role: "authenticated",
      userId: USER_ADMIN,
      sql: `UPDATE public.departments SET is_default = FALSE, is_custom = TRUE WHERE id = '${DEPT_DEFAULT}';`,
    });
    expect(tamperFlag.ok).toBe(false);
    expect(tamperFlag.stderr).toMatch(/permission denied/i);

    // ADMIN CAN create and delete a custom department cleanly
    const createCustom = runAs({
      role: "authenticated",
      userId: USER_ADMIN,
      sql: `INSERT INTO public.departments (workspace_id, site_id, name, is_default, is_custom, is_enabled)
            VALUES ('${WS_A}', '${SITE_A}', 'Custom VIP', FALSE, TRUE, TRUE) RETURNING id;`,
    });
    expect(createCustom.ok).toBe(true);
    const customDeptId = createCustom.stdout;
    expect(
      runAs({
        role: "authenticated",
        userId: USER_ADMIN,
        sql: `DELETE FROM public.departments WHERE id = '${customDeptId}';`,
      }).ok,
    ).toBe(true);
    expect(execPsql(`SELECT COUNT(*) FROM public.departments WHERE id = '${customDeptId}';`)).toBe(
      "0",
    );
  });

  it("6. REAL MULTI-CONNECTION CONCURRENCY: simultaneous update_conversation_atomic, simultaneous widget publish, concurrent messages & live revocation", async () => {
    // Scenario A: 2 independent TCP connections call update_conversation_atomic simultaneously with same expected_version=1
    const [tx1, tx2] = await Promise.all([
      runAsAsync({
        role: "authenticated",
        userId: USER_SUPERVISOR,
        sql: `SELECT outcome || '|' || current_version FROM public.update_conversation_atomic('${WS_A}', '${SITE_A}', '${CONV_CONCURRENT}', 1, '${USER_SUPERVISOR}', 'PENDING', '${USER_AGENT}', FALSE, NULL, FALSE, 'HIGH', NULL);`,
      }),
      runAsAsync({
        role: "authenticated",
        userId: USER_OWNER,
        sql: `SELECT outcome || '|' || current_version FROM public.update_conversation_atomic('${WS_A}', '${SITE_A}', '${CONV_CONCURRENT}', 1, '${USER_OWNER}', 'RESOLVED', '${USER_SUPERVISOR}', FALSE, NULL, FALSE, 'URGENT', NULL);`,
      }),
    ]);

    expect(tx1.ok).toBe(true);
    expect(tx2.ok).toBe(true);
    const outcomesA = [tx1.stdout, tx2.stdout].sort();
    expect(outcomesA).toEqual(["CONFLICT|2", "UPDATED|2"]);

    // Version incremented exactly once
    expect(
      execPsql(`SELECT version FROM public.conversations WHERE id = '${CONV_CONCURRENT}';`),
    ).toBe("2");

    // Scenario B: 2 independent TCP connections call publish_widget_config_atomic simultaneously on SITE_A
    const [pub1, pub2] = await Promise.all([
      runAsAsync({
        role: "authenticated",
        userId: USER_ADMIN,
        sql: `SELECT published_version FROM public.publish_widget_config_atomic('${WS_A}', '${SITE_A}', 'publish', NULL);`,
      }),
      runAsAsync({
        role: "authenticated",
        userId: USER_OWNER,
        sql: `SELECT published_version FROM public.publish_widget_config_atomic('${WS_A}', '${SITE_A}', 'publish', NULL);`,
      }),
    ]);

    expect(pub1.ok).toBe(true);
    expect(pub2.ok).toBe(true);
    expect([pub1.stdout, pub2.stdout].sort()).toEqual(["2", "3"]);

    // Scenario C: 3 independent connections insert messages concurrently into CONV_CONCURRENT
    const [m1, m2, m3] = await Promise.all([
      runAsAsync({
        role: "authenticated",
        userId: USER_OWNER,
        sql: `INSERT INTO public.messages (workspace_id, site_id, conversation_id, sender_type, sender_user_id, content, is_internal_note, idempotency_key)
              VALUES ('${WS_A}', '${SITE_A}', '${CONV_CONCURRENT}', 'AGENT', '${USER_OWNER}', 'Concurrent msg 1', FALSE, '11111111-1111-4111-8111-000000000201') RETURNING seq_number;`,
      }),
      runAsAsync({
        role: "authenticated",
        userId: USER_SUPERVISOR,
        sql: `INSERT INTO public.messages (workspace_id, site_id, conversation_id, sender_type, sender_user_id, content, is_internal_note, idempotency_key)
              VALUES ('${WS_A}', '${SITE_A}', '${CONV_CONCURRENT}', 'AGENT', '${USER_SUPERVISOR}', 'Concurrent msg 2', FALSE, '11111111-1111-4111-8111-000000000202') RETURNING seq_number;`,
      }),
      runAsAsync({
        role: "authenticated",
        userId: USER_ADMIN,
        sql: `INSERT INTO public.messages (workspace_id, site_id, conversation_id, sender_type, sender_user_id, content, is_internal_note, idempotency_key)
              VALUES ('${WS_A}', '${SITE_A}', '${CONV_CONCURRENT}', 'AGENT', '${USER_ADMIN}', 'Concurrent msg 3', FALSE, '11111111-1111-4111-8111-000000000203') RETURNING seq_number;`,
      }),
    ]);
    expect(m1.ok && m2.ok && m3.ok).toBe(true);
    expect(new Set([m1.stdout, m2.stdout, m3.stdout]).size).toBe(3);

    // Scenario D: Live membership revocation mid-session
    expect(
      runAs({
        role: "authenticated",
        userId: USER_REVOKE_LIVE,
        sql: "SELECT COUNT(*) FROM public.conversations;",
      }).stdout,
    ).toBe("4");

    execPsql(
      `UPDATE public.workspace_members SET status = 'REVOKED' WHERE workspace_id = '${WS_A}' AND user_id = '${USER_REVOKE_LIVE}';`,
    );

    expect(
      runAs({
        role: "authenticated",
        userId: USER_REVOKE_LIVE,
        sql: "SELECT COUNT(*) FROM public.conversations;",
      }).stdout,
    ).toBe("0");
  });

  it("7. REAL POSTGRESQL OUTBOX CONCURRENCY: SKIP LOCKED, poison-pill dead-lettering & audit_logs DB unique idempotency", async () => {
    const outboxId = "88888888-8888-4888-8888-000000000001";
    const poisonId = "88888888-8888-4888-8888-000000000002";

    execPsql(`
      INSERT INTO public.outbox_events (id, workspace_id, event_type, payload, idempotency_key, status, attempts, max_attempts, next_retry_at)
      VALUES
        ('${outboxId}', '${WS_A}', 'AUDIT_LOG_DISPATCH', '{}'::jsonb, 'outbox-race-1', 'PENDING', 0, 5, NOW() - INTERVAL '1 minute'),
        ('${poisonId}', '${WS_A}', 'AUDIT_LOG_DISPATCH', '{}'::jsonb, 'outbox-poison-1', 'PROCESSING', 5, 5, NOW() - INTERVAL '10 minutes');
      UPDATE public.outbox_events SET locked_at = NOW() - INTERVAL '10 minutes', locked_by = 'crashed-worker' WHERE id = '${poisonId}';
    `);

    // 2 independent service_role connections race to claim the single eligible event
    const [wA, wB] = await Promise.all([
      runAsAsync({
        role: "service_role",
        sql: "SELECT id FROM public.claim_outbox_events(1, 'worker-A', 300);",
      }),
      runAsAsync({
        role: "service_role",
        sql: "SELECT id FROM public.claim_outbox_events(1, 'worker-B', 300);",
      }),
    ]);

    expect(wA.ok).toBe(true);
    expect(wB.ok).toBe(true);
    const claimedIds = [wA.stdout, wB.stdout].filter((s) => s.length > 0);
    expect(claimedIds).toEqual([outboxId]); // Exactly ONE worker claimed it!

    // Poison pill with attempts >= max_attempts & expired lease was atomically dead-lettered!
    expect(execPsql(`SELECT status FROM public.outbox_events WHERE id = '${poisonId}';`)).toBe(
      "DEAD_LETTER",
    );

    // Real DB UNIQUE index on audit_logs prevents duplicate outboxIdempotencyKey
    const firstAudit = runAs({
      role: "service_role",
      sql: `INSERT INTO public.audit_logs (workspace_id, action, resource_type, metadata)
            VALUES ('${WS_A}', 'test.event', 'test', '{"outboxIdempotencyKey":"unique-key-1"}'::jsonb);`,
    });
    expect(firstAudit.ok).toBe(true);

    const dupAudit = runAs({
      role: "service_role",
      sql: `INSERT INTO public.audit_logs (workspace_id, action, resource_type, metadata)
            VALUES ('${WS_A}', 'test.event', 'test', '{"outboxIdempotencyKey":"unique-key-1"}'::jsonb);`,
    });
    expect(dupAudit.ok).toBe(false);
    expect(dupAudit.stderr).toMatch(/duplicate key|23505/i);
  });

  it("8. notifications, profiles, invitations, Realtime, Storage private bucket & service-only RPC privilege boundaries", () => {
    // Storage bucket enforced private
    expect(
      execPsql(
        "SELECT public::TEXT || '|' || file_size_limit FROM storage.buckets WHERE id = 'attachments';",
      ),
    ).toBe("false|5242880");

    // Notifications: read_at allowed, INSERT/DELETE/title tamper denied
    expect(
      runAs({
        role: "authenticated",
        userId: USER_AGENT,
        sql: `UPDATE public.notifications SET read_at = NOW() WHERE id = '${NOTIF_AGENT}';`,
      }).ok,
    ).toBe(true);
    expect(
      runAs({
        role: "authenticated",
        userId: USER_AGENT,
        sql: `INSERT INTO public.notifications (workspace_id, user_id, event_type, title, body) VALUES ('${WS_B}', '${USER_AGENT}', 'FAKE', 'X', 'Y');`,
      }).ok,
    ).toBe(false);

    // Profiles: email tamper denied
    expect(
      runAs({
        role: "authenticated",
        userId: USER_AGENT,
        sql: `UPDATE public.profiles SET email = 'hacked@evil.test' WHERE id = '${USER_AGENT}';`,
      }).ok,
    ).toBe(false);

    // Site invitations: ADMIN cannot invite ADMIN; OWNER can
    expect(
      runAs({
        role: "authenticated",
        userId: USER_ADMIN,
        sql: `INSERT INTO public.site_invitations (workspace_id, site_id, email, role, token_hash, invited_by, expires_at)
              VALUES ('${WS_A}', '${SITE_A}', 'a@acme.test', 'ADMIN', 'h1', '${USER_ADMIN}', NOW() + INTERVAL '2 days');`,
      }).ok,
    ).toBe(false);
    expect(
      runAs({
        role: "authenticated",
        userId: USER_OWNER,
        sql: `INSERT INTO public.site_invitations (workspace_id, site_id, email, role, token_hash, invited_by, expires_at)
              VALUES ('${WS_A}', '${SITE_A}', 'a@acme.test', 'ADMIN', 'h2', '${USER_OWNER}', NOW() + INTERVAL '2 days');`,
      }).ok,
    ).toBe(true);

    // Realtime: AGENT denied site inbox, allowed assigned conv
    expect(
      runAs({
        role: "authenticated",
        userId: USER_AGENT,
        realtimeTopic: `site:${SITE_A}:inbox`,
        sql: `SELECT COUNT(*) FROM realtime.messages WHERE topic = 'site:${SITE_A}:inbox';`,
      }).stdout,
    ).toBe("0");
    expect(
      runAs({
        role: "authenticated",
        userId: USER_AGENT,
        realtimeTopic: `site:${SITE_A}:conv:${CONV_ASSIGNED}`,
        sql: `SELECT COUNT(*) FROM realtime.messages WHERE topic = 'site:${SITE_A}:conv:${CONV_ASSIGNED}';`,
      }).stdout,
    ).toBe("1");

    // Service-only RPCs denied to anon and authenticated; service_role denied user RPCs
    expect(
      runAs({ role: "anon", sql: "SELECT * FROM public.claim_outbox_events(5, 'x', 60);" }).ok,
    ).toBe(false);
    expect(
      runAs({
        role: "authenticated",
        userId: USER_OWNER,
        sql: "SELECT * FROM public.claim_outbox_events(5, 'x', 60);",
      }).ok,
    ).toBe(false);
    expect(
      runAs({
        role: "service_role",
        sql: `SELECT * FROM public.get_site_analytics_summary('${WS_A}', '${SITE_A}');`,
      }).ok,
    ).toBe(false);
  });

  it("9. Migration 0005 (L-1, C-1, M-2, Invitations): hides site_domains from anon, enforces service-only CSP RPC, supports SIGNUP_VERIFY OTP, and atomically consumes invitations without replay", () => {
    // L-1: get_public_widget_bootstrap must NOT return allowed_domains column to anon
    const bootstrapCols = execPsql(`
      SELECT string_agg(parameter_name, ',' ORDER BY ordinal_position)
      FROM information_schema.parameters
      WHERE specific_schema = 'public'
        AND specific_name LIKE 'get_public_widget_bootstrap_%'
        AND parameter_mode = 'OUT';
    `);
    expect(bootstrapCols).toBe("site_name,published_version,published_config,departments");
    expect(bootstrapCols).not.toContain("allowed_domains");

    // C-1: get_widget_embed_csp_domains is service_role ONLY (denied to anon & authenticated)
    expect(
      runAs({
        role: "anon",
        sql: "SELECT * FROM public.get_widget_embed_csp_domains('pk_live_acme1234567890123456');",
      }).ok,
    ).toBe(false);
    expect(
      runAs({
        role: "authenticated",
        userId: USER_OWNER,
        sql: "SELECT * FROM public.get_widget_embed_csp_domains('pk_live_acme1234567890123456');",
      }).ok,
    ).toBe(false);

    // Add domain via OWNER RPC, verify service_role CSP RPC sees it immediately, then remove it
    const addDom = runAs({
      role: "authenticated",
      userId: USER_OWNER,
      sql: `SELECT hostname FROM public.manage_site_domain_atomic('${WS_A}', '${SITE_A}', 'add', 'shop.acme.test', TRUE);`,
    });
    expect(addDom.ok).toBe(true);
    expect(addDom.stdout).toBe("shop.acme.test");

    const cspDomains = runAs({
      role: "service_role",
      sql: `SELECT site_active::TEXT || '|' || (allowed_domains->0->>'hostname') FROM public.get_widget_embed_csp_domains('pk_live_acme1234567890123456');`,
    });
    expect(cspDomains.ok).toBe(true);
    expect(cspDomains.stdout).toBe("true|shop.acme.test");

    // AGENT cannot manage site domains
    expect(
      runAs({
        role: "authenticated",
        userId: USER_AGENT,
        sql: `SELECT * FROM public.manage_site_domain_atomic('${WS_A}', '${SITE_A}', 'add', 'evil.test', FALSE);`,
      }).ok,
    ).toBe(false);

    // M-2: SIGNUP_VERIFY OTP challenge inserts & consumes atomically once (replay -> CONSUMED)
    const otpId = "90000000-0000-4000-8000-000000000001";
    const otpHmac = "a".repeat(64);
    execPsql(`
      INSERT INTO public.auth_otp_challenges (id, user_id, email, purpose, otp_hmac, expires_at)
      VALUES ('${otpId}', '${USER_AGENT}', 'agent@acme.test', 'SIGNUP_VERIFY', '${otpHmac}', NOW() + INTERVAL '5 minutes');
    `);
    const firstConsume = runAs({
      role: "service_role",
      sql: `SELECT outcome FROM public.consume_otp_challenge_atomic('${otpId}', '${otpHmac}');`,
    });
    expect(firstConsume.stdout).toBe("VERIFIED");
    const replayConsume = runAs({
      role: "service_role",
      sql: `SELECT outcome FROM public.consume_otp_challenge_atomic('${otpId}', '${otpHmac}');`,
    });
    expect(replayConsume.stdout).toBe("CONSUMED");

    // C-2: Atomic Invitation Acceptance — email mismatch denied, valid user accepted once, replay rejected
    const inviteTokenHash = "b".repeat(64);
    execPsql(`
      INSERT INTO public.site_invitations (workspace_id, site_id, email, role, token_hash, invited_by, expires_at)
      VALUES ('${WS_A}', '${SITE_A}', 'outsider@other.test', 'AGENT', '${inviteTokenHash}', '${USER_OWNER}', NOW() + INTERVAL '2 days');
    `);

    const wrongEmail = runAs({
      role: "authenticated",
      userId: USER_VIEWER,
      sql: `SELECT outcome FROM public.accept_site_invitation_atomic('${inviteTokenHash}');`,
    });
    expect(wrongEmail.stdout).toBe("EMAIL_MISMATCH");

    const accepted = runAs({
      role: "authenticated",
      userId: USER_OUTSIDER,
      sql: `SELECT outcome || '|' || workspace_slug || '|' || role FROM public.accept_site_invitation_atomic('${inviteTokenHash}');`,
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.stdout).toBe("ACCEPTED|acme-corp|AGENT");

    const replayed = runAs({
      role: "authenticated",
      userId: USER_OUTSIDER,
      sql: `SELECT outcome FROM public.accept_site_invitation_atomic('${inviteTokenHash}');`,
    });
    expect(replayed.stdout).toBe("ALREADY_ACCEPTED");
  });

  it("10. Migration 0005 (M-1): create_workspace_atomic & create_site_atomic atomically record widget_config_versions v1 so rollback to v1 succeeds", () => {
    // Denied to authenticated directly (service_role ONLY)
    expect(
      runAs({
        role: "authenticated",
        userId: USER_OWNER,
        sql: `SELECT * FROM public.create_site_atomic('${WS_A}', '${USER_OWNER}', 'OWNER', 'Direct Fail', 'pk_live_directfail1234567890', NULL, $$${VALID_CONFIG_JSON}$$::jsonb);`,
      }).ok,
    ).toBe(false);

    // Atomic workspace creation creates site + v1 history + audit logs
    const wsCreated = runAs({
      role: "service_role",
      sql: `SELECT workspace_id || '|' || site_id FROM public.create_workspace_atomic('${USER_OWNER}', 'Gamma Inc', 'gamma-inc', 'Gamma Web', 'pk_live_gamma123456789012345', 'gamma.example.com', $$${VALID_CONFIG_JSON}$$::jsonb, ARRAY['sales','general']);`,
    });
    expect(wsCreated.ok).toBe(true);
    const [gammaWsId, gammaSiteId] = wsCreated.stdout.split("|");
    expect(gammaWsId).toBeTruthy();
    expect(gammaSiteId).toBeTruthy();

    // Verify v1 exists in widget_config_versions immediately
    expect(
      execPsql(
        `SELECT COUNT(*) FROM public.widget_config_versions WHERE site_id = '${gammaSiteId}' AND version_number = 1;`,
      ),
    ).toBe("1");

    // Publish v2 -> Rollback to v1 MUST succeed (producing v3 with original brandHex)
    expect(
      runAs({
        role: "authenticated",
        userId: USER_OWNER,
        sql: `SELECT published_version FROM public.save_widget_draft_atomic('${gammaWsId}', '${gammaSiteId}', $$${VALID_CONFIG_2_JSON}$$::jsonb);`,
      }).ok,
    ).toBe(true);
    expect(
      runAs({
        role: "authenticated",
        userId: USER_OWNER,
        sql: `SELECT published_version FROM public.publish_widget_config_atomic('${gammaWsId}', '${gammaSiteId}', 'publish', NULL);`,
      }).stdout,
    ).toBe("2");
    const rolledBack = runAs({
      role: "authenticated",
      userId: USER_OWNER,
      sql: `SELECT published_version || '|' || (published_config->>'brandHex') FROM public.publish_widget_config_atomic('${gammaWsId}', '${gammaSiteId}', 'rollback', 1);`,
    });
    expect(rolledBack.ok).toBe(true);
    expect(rolledBack.stdout).toBe("3|#4F46E5");

    // update_site_status_atomic: OWNER can pause and re-activate site; AGENT denied
    expect(
      runAs({
        role: "authenticated",
        userId: USER_AGENT,
        sql: `SELECT * FROM public.update_site_status_atomic('${WS_A}', '${SITE_A}', 'PAUSED');`,
      }).ok,
    ).toBe(false);
    expect(
      runAs({
        role: "authenticated",
        userId: USER_OWNER,
        sql: `SELECT status FROM public.update_site_status_atomic('${gammaWsId}', '${gammaSiteId}', 'PAUSED');`,
      }).stdout,
    ).toBe("PAUSED");
    expect(
      runAs({
        role: "authenticated",
        userId: USER_OWNER,
        sql: `SELECT status FROM public.update_site_status_atomic('${gammaWsId}', '${gammaSiteId}', 'ACTIVE');`,
      }).stdout,
    ).toBe("ACTIVE");
  });
});
