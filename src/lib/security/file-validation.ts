import "server-only";
import crypto from "node:crypto";
import { AppError } from "@/lib/errors/app-error";

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_FILES_PER_MESSAGE = 5;

const EXTENSION_TO_MIME: Readonly<Record<string, string>> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
  txt: "text/plain",
};

const BLOCKED_EXTENSIONS = new Set([
  "svg",
  "svgz",
  "html",
  "htm",
  "xhtml",
  "xml",
  "js",
  "mjs",
  "cjs",
  "ts",
  "exe",
  "bat",
  "cmd",
  "sh",
  "ps1",
  "php",
  "jsp",
  "dll",
  "msi",
  "jar",
]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const UNSAFE_TEXT_PATTERN =
  /(?:<\?xml|<!doctype|<html\b|<head\b|<body\b|<svg\b|<script\b|<iframe\b|<object\b|<embed\b|<link\b|<style\b|<meta\b|<!--|<[a-z][a-z0-9-]*\s+[^>]*on[a-z]+\s*=|javascript\s*:)/i;

export interface FileValidationResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly detectedMime?: string;
  readonly safeFileName?: string;
  readonly extension?: string;
}

/**
 * Inspects binary file signatures (Magic Bytes) so attackers cannot spoof MIME or extension.
 */
export function detectMimeFromMagicBytes(bytes: Uint8Array, extension: string): string | null {
  if (bytes.length >= 8) {
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return "image/png";
    }
  }

  if (bytes.length >= 3) {
    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return "image/jpeg";
    }
  }

  if (bytes.length >= 12) {
    // WebP: RIFF....WEBP
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return "image/webp";
    }
  }

  if (bytes.length >= 5) {
    // PDF: %PDF-
    if (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d
    ) {
      return "application/pdf";
    }
  }

  if (extension === "txt" && bytes.length > 0) {
    // Reject binary null bytes or disallowed control bytes inside text files
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i]!;
      if (b === 0x00 || (b < 0x09 && b !== 0x00) || (b >= 0x0e && b <= 0x1f)) {
        return null;
      }
    }

    // Strip UTF-8 BOM (EF BB BF) if present and inspect up to 4096 bytes for markup/script payloads
    const hasUtf8Bom =
      bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
    const textSlice = hasUtf8Bom ? bytes.slice(3, 4099) : bytes.slice(0, 4096);
    const decoded = new TextDecoder("utf-8", { fatal: false })
      .decode(textSlice)
      .replace(/^\uFEFF/, "");

    if (UNSAFE_TEXT_PATTERN.test(decoded)) {
      return null;
    }

    return "text/plain";
  }

  return null;
}

export function sanitizeFileName(rawName: string): string {
  const withoutNulls = rawName.replaceAll("\u0000", "");
  const base = withoutNulls.replaceAll("\\", "/").split("/").pop() ?? "file";
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+/, "");
  return cleaned.slice(0, 120) || "file";
}

function normalizeDeclaredMime(rawMime: string): string {
  const base = (rawMime.split(";")[0] ?? "").trim().toLowerCase();
  if (base === "image/jpg") return "image/jpeg";
  return base;
}

export function validateUploadedFile(params: {
  fileName: string;
  declaredMime: string;
  bytes: Uint8Array;
  maxBytes?: number;
}): FileValidationResult {
  const maxBytes = params.maxBytes ?? MAX_ATTACHMENT_BYTES;
  if (params.bytes.byteLength === 0) {
    return { ok: false, reason: "File is empty." };
  }
  if (params.bytes.byteLength > maxBytes) {
    return { ok: false, reason: `File exceeds maximum size limit of ${maxBytes} bytes.` };
  }

  const safeFileName = sanitizeFileName(params.fileName);
  const parts = safeFileName.toLowerCase().split(".");
  const ext = parts.length > 1 ? (parts[parts.length - 1] ?? "") : "";
  const declaredMime = normalizeDeclaredMime(params.declaredMime);

  if (
    !ext ||
    BLOCKED_EXTENSIONS.has(ext) ||
    /(?:svg|html|xhtml|xml|javascript|ecmascript)/i.test(declaredMime)
  ) {
    return { ok: false, reason: "Unsafe file type (SVG, HTML, XML, and executables are blocked)." };
  }

  const expectedMimeForExt = EXTENSION_TO_MIME[ext];
  if (!expectedMimeForExt) {
    return { ok: false, reason: "File extension is not in the allowlist." };
  }

  const detectedMime = detectMimeFromMagicBytes(params.bytes, ext);
  if (!detectedMime) {
    return { ok: false, reason: "File signature (Magic Bytes) does not match an allowed format." };
  }

  // Enforce strict consistency between extension, detected Magic Bytes MIME, and declared MIME
  if (detectedMime !== expectedMimeForExt) {
    return {
      ok: false,
      reason: "Detected file signature does not match the file extension.",
    };
  }

  if (
    declaredMime &&
    declaredMime !== "application/octet-stream" &&
    declaredMime !== detectedMime
  ) {
    return {
      ok: false,
      reason: "Declared MIME type does not match detected file signature.",
    };
  }

  return { ok: true, detectedMime, safeFileName, extension: ext };
}

function assertValidUuid(value: string, fieldName: string): void {
  if (!UUID_PATTERN.test(value)) {
    throw new AppError({
      code: "BAD_REQUEST",
      message: `Invalid ${fieldName} identifier.`,
      statusCode: 400,
    });
  }
}

/**
 * Generates an isolated, path-traversal-proof tenant-scoped Storage object path.
 * Strictly validates all tenant/conversation UUIDs and extension allowlist before interpolation.
 */
export function buildTenantStoragePath(params: {
  workspaceId: string;
  siteId: string;
  conversationId: string;
  extension: string;
}): string {
  assertValidUuid(params.workspaceId, "workspaceId");
  assertValidUuid(params.siteId, "siteId");
  assertValidUuid(params.conversationId, "conversationId");

  const cleanExt = params.extension.trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(EXTENSION_TO_MIME, cleanExt)) {
    throw new AppError({
      code: "UNSUPPORTED_MEDIA_TYPE",
      message: "Unsupported file extension for storage path.",
      statusCode: 415,
    });
  }

  const objectId = crypto.randomUUID();
  return `${params.workspaceId}/${params.siteId}/${params.conversationId}/${objectId}.${cleanExt}`;
}
