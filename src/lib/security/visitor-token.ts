import "server-only";
import crypto from "node:crypto";

/**
 * Generates a 256-bit cryptographically secure random visitor bearer token and its SHA-256 hash.
 * Only the hash is stored in PostgreSQL (visitor_sessions.token_hash); raw tokens never hit DB/logs.
 */
export function generateVisitorTokenPair(): { rawToken: string; tokenHash: string } {
  const rawToken = `pdv_${crypto.randomBytes(32).toString("base64url")}`;
  const tokenHash = hashVisitorToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashVisitorToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

/**
 * Generates a secure public site key (pk_live_...) for embedding <script data-site="...">.
 */
export function generateSiteKey(mode: "live" | "test" = "live"): string {
  const suffix = crypto.randomBytes(18).toString("hex");
  return `pk_${mode}_${suffix}`;
}
