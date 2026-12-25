import { describe, expect, it } from "vitest";
import {
  buildTenantStoragePath,
  MAX_ATTACHMENT_BYTES,
  sanitizeFileName,
  validateUploadedFile,
} from "@/lib/security/file-validation";
import { AppError } from "@/lib/errors/app-error";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
const PDF_BYTES = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj");

describe("File Validation & Tenant Storage Path Security", () => {
  it("accepts genuine PNG and PDF when extension, Magic Bytes, and declared MIME all match", () => {
    const validPng = validateUploadedFile({
      fileName: "../../screenshot.png",
      declaredMime: "image/png",
      bytes: PNG_BYTES,
    });
    expect(validPng.ok).toBe(true);
    expect(validPng.detectedMime).toBe("image/png");
    expect(validPng.safeFileName).toBe("screenshot.png");

    const validPdf = validateUploadedFile({
      fileName: "invoice.pdf",
      declaredMime: "application/pdf",
      bytes: PDF_BYTES,
    });
    expect(validPdf.ok).toBe(true);
    expect(validPdf.detectedMime).toBe("application/pdf");
  });

  it("rejects MIME/extension mismatch (e.g., PDF bytes disguised as .png)", () => {
    const pdfAsPng = validateUploadedFile({
      fileName: "avatar.png",
      declaredMime: "image/png",
      bytes: PDF_BYTES,
    });
    expect(pdfAsPng.ok).toBe(false);
    expect(pdfAsPng.reason).toMatch(/does not match the file extension/);

    const pngWithWrongDeclaredMime = validateUploadedFile({
      fileName: "photo.png",
      declaredMime: "application/pdf",
      bytes: PNG_BYTES,
    });
    expect(pngWithWrongDeclaredMime.ok).toBe(false);
    expect(pngWithWrongDeclaredMime.reason).toMatch(/Declared MIME type/);
  });

  it("rejects empty files, oversized files, SVG, HTML, and BOM/XML/HTML disguised as .txt", () => {
    expect(
      validateUploadedFile({
        fileName: "empty.png",
        declaredMime: "image/png",
        bytes: new Uint8Array(0),
      }).ok,
    ).toBe(false);

    expect(
      validateUploadedFile({
        fileName: "huge.png",
        declaredMime: "image/png",
        bytes: new Uint8Array(MAX_ATTACHMENT_BYTES + 1),
      }).ok,
    ).toBe(false);

    expect(
      validateUploadedFile({
        fileName: "vector.svg",
        declaredMime: "image/svg+xml",
        bytes: new TextEncoder().encode("<svg onload=alert(1)></svg>"),
      }).ok,
    ).toBe(false);

    expect(
      validateUploadedFile({
        fileName: "page.html",
        declaredMime: "text/html",
        bytes: new TextEncoder().encode("<!DOCTYPE html><html></html>"),
      }).ok,
    ).toBe(false);

    // UTF-8 BOM + <svg> disguised as .txt
    const bomSvg = new Uint8Array([
      0xef,
      0xbb,
      0xbf,
      ...new TextEncoder().encode("<svg onload=alert(1)>"),
    ]);
    expect(
      validateUploadedFile({
        fileName: "bom.txt",
        declaredMime: "text/plain",
        bytes: bomSvg,
      }).ok,
    ).toBe(false);

    // XML declaration + SVG disguised as .txt
    expect(
      validateUploadedFile({
        fileName: "xml.txt",
        declaredMime: "text/plain",
        bytes: new TextEncoder().encode('<?xml version="1.0"?><svg></svg>'),
      }).ok,
    ).toBe(false);

    // HTML comment + script disguised as .txt
    expect(
      validateUploadedFile({
        fileName: "comment.txt",
        declaredMime: "text/plain",
        bytes: new TextEncoder().encode("<!-- benign --><script>alert(1)</script>"),
      }).ok,
    ).toBe(false);

    // Clean plain text is accepted
    expect(
      validateUploadedFile({
        fileName: "log.txt",
        declaredMime: "text/plain",
        bytes: new TextEncoder().encode("Order #4821 checkout failed at 14:09 UTC."),
      }).ok,
    ).toBe(true);
  });

  it("sanitizes filenames and enforces strict UUID validation against tenant path traversal", () => {
    expect(sanitizeFileName("../../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("..\\..\\evil.png")).toBe("evil.png");

    const ws = "11111111-1111-4111-8111-111111111111";
    const site = "22222222-2222-4222-8222-222222222222";
    const conv = "33333333-3333-4333-8333-333333333333";

    const safePath = buildTenantStoragePath({
      workspaceId: ws,
      siteId: site,
      conversationId: conv,
      extension: "png",
    });
    expect(safePath.startsWith(`${ws}/${site}/${conv}/`)).toBe(true);
    expect(safePath.endsWith(".png")).toBe(true);

    // Traversal attempts must throw AppError
    expect(() =>
      buildTenantStoragePath({
        workspaceId: "../other-tenant",
        siteId: site,
        conversationId: conv,
        extension: "png",
      }),
    ).toThrow(AppError);

    expect(() =>
      buildTenantStoragePath({
        workspaceId: ws,
        siteId: site,
        conversationId: conv,
        extension: "svg",
      }),
    ).toThrow(AppError);
  });
});
