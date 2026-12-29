import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function listTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listTsFiles(fullPath));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("Database Schema & API Contract Reconciliation", () => {
  const apiDir = path.resolve(process.cwd(), "src/app/api");
  const dataDir = path.resolve(process.cwd(), "src/lib/data");
  const outboxDir = path.resolve(process.cwd(), "src/lib/outbox");
  const widgetLibDir = path.resolve(process.cwd(), "src/lib/widget");

  const serverFiles = [
    ...listTsFiles(apiDir),
    ...listTsFiles(dataDir),
    ...listTsFiles(outboxDir),
    ...listTsFiles(widgetLibDir),
  ];

  it("contains zero legacy mismatched DB column names across all API routes and server loaders", () => {
    const forbiddenPatterns: ReadonlyArray<{
      label: string;
      regex: RegExp;
      allowFiles?: readonly string[];
    }> = [
      { label: "sites.is_active (canonical: status)", regex: /\bis_active\b/ },
      {
        label: "workspaces.owner_user_id (canonical: created_by)",
        regex: /\bowner_user_id\b/,
        // public.macros legitimately defines canonical column `owner_user_id` in migration 0002
        allowFiles: ["src/app/api/v1/macros/route.ts"],
      },
      { label: "workspace_subscriptions.plan_code (canonical: plan_id)", regex: /\bplan_code\b/ },
      {
        label: "conversations.unread_count_agent (not in schema)",
        regex: /\bunread_count_agent\b/,
      },
      { label: "messages.delivery_status (not in schema)", regex: /\bdelivery_status\b/ },
      {
        label: "messages.sender_type='INTERNAL_NOTE' (canonical: AGENT + is_internal_note)",
        regex: /"INTERNAL_NOTE"|'INTERNAL_NOTE'/,
      },
      { label: "outbox_events.next_run_at (canonical: next_retry_at)", regex: /\bnext_run_at\b/ },
    ];

    const violations: string[] = [];

    for (const filePath of serverFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      const rel = path.relative(process.cwd(), filePath).replace(/\\/g, "/");
      for (const rule of forbiddenPatterns) {
        if (rule.allowFiles?.includes(rel)) continue;
        if (rule.regex.test(content)) {
          violations.push(`${rel}: matched ${rule.label}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("uses canonical column names in messages, notifications, studio, uploads, and departments routes", () => {
    const convMessages = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/v1/conversations/[id]/messages/route.ts"),
      "utf8",
    );
    expect(convMessages).toContain("content:");
    expect(convMessages).toContain("seq_number");
    expect(convMessages).toContain("safe_file_name");
    expect(convMessages).toContain("detected_mime");
    expect(convMessages).toContain("byte_size");
    expect(convMessages).not.toMatch(/\bbody:\s*parsed\.data\.content\b/);

    const widgetMessages = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/v1/widget/[siteKey]/messages/route.ts"),
      "utf8",
    );
    expect(widgetMessages).toContain('.eq("status", "ACTIVE")');
    expect(widgetMessages).toContain("origin_host:");
    expect(widgetMessages).toContain("content: parsed.data.content");
    expect(widgetMessages).not.toMatch(/\bbody:\s*parsed\.data\.content\b/);

    const notifications = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/v1/notifications/route.ts"),
      "utf8",
    );
    expect(notifications).toContain("event_type");

    const studio = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/v1/studio/route.ts"),
      "utf8",
    );
    expect(studio).toContain("published_at");
    expect(studio).toContain("save_widget_draft_atomic");
    expect(studio).toContain("publish_widget_config_atomic");

    const uploads = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/v1/uploads/route.ts"),
      "utf8",
    );
    expect(uploads).toContain('.from("message_attachments")');
    expect(uploads).toContain("idempotency_key:");
    expect(uploads).not.toMatch(/\.from\("outbox_events"\)\.insert\(\{[\s\S]*?\bsite_id:/);

    const departments = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/v1/departments/route.ts"),
      "utf8",
    );
    expect(departments).toContain("is_custom: true");
    expect(departments).not.toMatch(/\bslug\b/);

    // site_members has a composite FK to workspace_members (not a direct FK to profiles),
    // so PostgREST embedded joins like `profiles (...)` fail with PGRST200 in Supabase.
    const teamMembers = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/v1/team/members/route.ts"),
      "utf8",
    );
    expect(teamMembers).not.toMatch(/\.from\("site_members"\)[\s\S]*?profiles\s*\(/);
    expect(teamMembers).toContain('.from("profiles")');

    // workspace_members uses canonical column `joined_at` (not `created_at`) in migration 0001
    for (const relPath of ["src/app/api/v1/auth/verify-otp/route.ts", "src/proxy.ts"]) {
      const content = fs.readFileSync(path.resolve(process.cwd(), relPath), "utf8");
      expect(content).not.toMatch(/\.from\("workspace_members"\)[\s\S]*?\.order\("created_at"/);
      expect(content).toContain('.order("joined_at"');
    }
  });
});
