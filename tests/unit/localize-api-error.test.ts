import { describe, expect, it } from "vitest";
import { localizeApiError } from "@/lib/errors/localize-api-error";

describe("Bilingual API Error Localization (FA / EN)", () => {
  it("translates internal errors to Persian when locale is fa and never leaks raw English", () => {
    const fa = localizeApiError(
      { code: "INTERNAL_ERROR", message: "An unexpected internal error occurred." },
      "fa",
    );
    expect(fa).toContain("خطای داخلی سرور");
    expect(fa).not.toMatch(/[A-Za-z]/);

    const en = localizeApiError(
      { code: "INTERNAL_ERROR", message: "An unexpected internal error occurred." },
      "en",
    );
    expect(en).toBe("An unexpected internal error occurred.");
  });

  it("localizes auth, rate-limit, and attachment-disabled errors according to active locale", () => {
    expect(
      localizeApiError({ code: "UNAUTHORIZED", message: "Invalid email or password." }, "fa"),
    ).toBe("ایمیل یا رمز عبور نادرست است.");

    expect(
      localizeApiError({ code: "RATE_LIMITED", message: "Too many login attempts." }, "fa"),
    ).toContain("تعداد تلاش‌های ورود");

    expect(localizeApiError({ code: "ATTACHMENTS_DISABLED" }, "fa")).toContain("آنتی‌ویروس");
    expect(localizeApiError({ code: "ATTACHMENTS_DISABLED" }, "en").toLowerCase()).toContain(
      "antivirus",
    );
  });
});
