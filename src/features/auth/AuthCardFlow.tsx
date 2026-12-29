"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useApp } from "@/components/providers/AppProviders";
import { localizeApiError } from "@/lib/errors/localize-api-error";

export type AuthMode = "login" | "register";

export function AuthCardFlow({ initialMode }: { readonly initialMode: AuthMode }) {
  const router = useRouter();
  const { locale, t, pushToast, authDraft, setAuthDraft } = useApp();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [stageHeight, setStageHeight] = useState<number | undefined>(undefined);

  // Login form state (restored from transient in-memory draft if returning via "Change email")
  const [loginEmail, setLoginEmail] = useState(authDraft.loginEmail);
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Register form state (restored from transient in-memory draft if returning via "Change email")
  const [fullName, setFullName] = useState(authDraft.registerFullName);
  const [regEmail, setRegEmail] = useState(authDraft.registerEmail);
  const [regPassword, setRegPassword] = useState(authDraft.registerPassword);
  const [regError, setRegError] = useState<string | null>(null);
  const [regLoading, setRegLoading] = useState(false);

  const loginPanelRef = useRef<HTMLFormElement>(null);
  const registerPanelRef = useRef<HTMLFormElement>(null);

  const measureStage = useCallback(() => {
    const activeEl = mode === "login" ? loginPanelRef.current : registerPanelRef.current;
    if (!activeEl) return;
    setStageHeight(activeEl.scrollHeight + 36);
  }, [mode]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(measureStage);
    window.addEventListener("resize", measureStage);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", measureStage);
    };
  }, [measureStage, locale, loginError, regError]);

  const switchMode = (next: AuthMode) => {
    if (next === mode) return;
    setMode(next);
    setLoginError(null);
    setRegError(null);
    const nextPath = next === "login" ? "/login" : "/register";
    if (window.location.pathname !== nextPath) {
      window.history.replaceState(null, "", nextPath);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    setAuthDraft({ loginEmail: loginEmail.trim() });
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword, locale }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        data?: { maskedEmail?: string; nextStep?: string };
        error?: { code?: string; message?: string };
      };
      if (!res.ok || !data.success) {
        setLoginError(
          localizeApiError(data.error, locale, {
            fa: "ایمیل یا رمز عبور نادرست است.",
            en: "Invalid email or password.",
          }),
        );
        return;
      }

      pushToast({
        title: t(
          "کد تأیید ۶ رقمی به ایمیل شما ارسال شد",
          "A 6-digit verification code was sent to your email",
        ),
        description: data.data?.maskedEmail ?? loginEmail,
        variant: "success",
      });
      const verifyParams = new URLSearchParams();
      if (data.data?.maskedEmail) {
        verifyParams.set("email", data.data.maskedEmail);
      }
      const nextParam = new URLSearchParams(window.location.search).get("next");
      if (
        nextParam &&
        nextParam.startsWith("/") &&
        !nextParam.startsWith("//") &&
        !nextParam.startsWith("/login") &&
        !nextParam.startsWith("/register") &&
        !nextParam.startsWith("/verify-otp")
      ) {
        verifyParams.set("next", nextParam);
      }
      const qs = verifyParams.toString();
      router.push(`/verify-otp${qs ? `?${qs}` : ""}`);
    } catch {
      setLoginError(
        t(
          "خطا در برقراری ارتباط با سرور. لطفاً دوباره تلاش کنید.",
          "Connection error. Please try again.",
        ),
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (regPassword.length < 8 || !/[A-Za-z]/.test(regPassword) || !/\d/.test(regPassword)) {
      setRegError(
        t(
          "رمز عبور باید حداقل ۸ کاراکتر و شامل حروف انگلیسی و عدد باشد.",
          "Password must be at least 8 characters and include both letters and numbers.",
        ),
      );
      return;
    }

    setRegLoading(true);
    setAuthDraft({
      registerFullName: fullName.trim(),
      registerEmail: regEmail.trim(),
      registerPassword: regPassword,
    });
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: regEmail.trim(),
          password: regPassword,
          locale,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        data?: { maskedEmail?: string; nextStep?: string };
        error?: { code?: string; message?: string };
      };
      if (!res.ok || !data.success) {
        setRegError(
          localizeApiError(data.error, locale, {
            fa: "امکان ثبت‌نام با این اطلاعات وجود ندارد.",
            en: "Unable to register with these details.",
          }),
        );
        return;
      }

      pushToast({
        title: t("کد تایید ایمیل ۶ رقمی ارسال شد", "6-digit email verification code sent"),
        description:
          data.data?.maskedEmail ??
          t(
            "برای فعال‌سازی حساب، کد ارسال‌شده به ایمیل خود را وارد کنید.",
            "Enter the 6-digit code sent to your inbox to confirm email ownership.",
          ),
        variant: "success",
      });
      const masked = encodeURIComponent(data.data?.maskedEmail ?? "");
      router.push(`/verify-otp?mode=signup${masked ? `&email=${masked}` : ""}`);
    } catch {
      setRegError(t("خطا در ارتباط با سرور.", "Server connection error."));
    } finally {
      setRegLoading(false);
    }
  };

  const switcher = (
    <div
      className="pd-auth-tabs mb-7"
      data-mode={mode}
      role="tablist"
      aria-label={t("حالت احراز هویت", "Authentication mode")}
    >
      <div className="pd-auth-tab-indicator" aria-hidden="true" />
      <button
        type="button"
        role="tab"
        aria-selected={mode === "login"}
        onClick={() => switchMode("login")}
        className={[
          "relative z-10 cursor-pointer py-2.5 text-center text-xs font-bold transition-colors sm:text-[13px]",
          mode === "login" ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]",
        ].join(" ")}
      >
        {t("ورود به حساب", "Sign In")}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "register"}
        onClick={() => switchMode("register")}
        className={[
          "relative z-10 cursor-pointer py-2.5 text-center text-xs font-bold transition-colors sm:text-[13px]",
          mode === "register" ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]",
        ].join(" ")}
      >
        {t("ثبت‌نام جدید", "Create Account")}
      </button>
    </div>
  );

  return (
    <AuthShell authMode={mode} headerSlot={switcher}>
      <div
        className="pd-auth-stage"
        style={stageHeight ? { height: `${stageHeight}px` } : { minHeight: "340px" }}
      >
        {/* LOGIN PANEL */}
        <form
          ref={loginPanelRef}
          onSubmit={handleLoginSubmit}
          data-side="login"
          data-active={mode === "login"}
          aria-hidden={mode !== "login"}
          className="pd-auth-panel space-y-5"
        >
          <div className="pd-auth-stagger">
            <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              {t("ورود امن به PingDesk", "Secure Sign In to PingDesk")}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
              {t(
                "ایمیل و رمزت را وارد کن تا کد تایید ۶ رقمی به ایمیلت ارسال شود.",
                "Enter your email and password to receive a single-use 6-digit email code.",
              )}
            </p>
          </div>

          <div className="pd-auth-stagger space-y-2">
            <label
              htmlFor="pd-login-email"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              {t("آدرس ایمیل", "Email Address")}
            </label>
            <input
              id="pd-login-email"
              type="email"
              dir="ltr"
              required
              tabIndex={mode === "login" ? 0 : -1}
              autoComplete="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="ali@pingdesk.io"
              className="pd-auth-input font-mono text-left"
            />
          </div>

          <div className="pd-auth-stagger space-y-2">
            <label
              htmlFor="pd-login-password"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              {t("رمز عبور", "Password")}
            </label>
            <input
              id="pd-login-password"
              type="password"
              dir="ltr"
              required
              tabIndex={mode === "login" ? 0 : -1}
              autoComplete="current-password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="••••••••••••"
              className="pd-auth-input font-mono text-left"
            />
          </div>

          {loginError ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
            >
              {loginError}
            </div>
          ) : null}

          <div className="pd-auth-stagger pt-1">
            <button
              type="submit"
              disabled={loginLoading}
              tabIndex={mode === "login" ? 0 : -1}
              className="pd-auth-cta inline-flex items-center justify-center gap-2"
            >
              {loginLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{t("ادامه و ارسال کد به ایمیل", "Continue & Send Email Code")}</span>
            </button>
          </div>

          <div className="pd-auth-stagger border-t border-[var(--border-default)] pt-3 text-center">
            <Link
              href="/forgot-password"
              tabIndex={mode === "login" ? 0 : -1}
              className="inline-flex items-center justify-center rounded-xl px-3 py-1.5 text-xs font-semibold text-[#818CF8] transition-colors hover:bg-[#6366F1]/12"
            >
              {t(
                "رمز عبور خود را فراموش کرده‌اید؟ بازیابی رمز",
                "Forgot your password? Reset password",
              )}
            </Link>
          </div>
        </form>

        {/* REGISTER PANEL */}
        <form
          ref={registerPanelRef}
          onSubmit={handleRegisterSubmit}
          data-side="register"
          data-active={mode === "register"}
          aria-hidden={mode !== "register"}
          className="pd-auth-panel space-y-4"
        >
          <div className="pd-auth-stagger">
            <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              {t("ساخت حساب در PingDesk", "Create your PingDesk Account")}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
              {t(
                "اطلاعاتت را وارد کن تا فضای کاری پشتیبانی راه‌اندازی شود و به ورود امن منتقل شوی.",
                "Set up your support workspace in under a minute and proceed to secure login.",
              )}
            </p>
          </div>

          <div className="pd-auth-stagger space-y-1.5">
            <label
              htmlFor="pd-reg-name"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              {t("نام و نام خانوادگی", "Full Name")}
            </label>
            <input
              id="pd-reg-name"
              type="text"
              required
              minLength={2}
              tabIndex={mode === "register" ? 0 : -1}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t("مثلاً: علی فتوحی", "e.g. Alex Morgan")}
              className="pd-auth-input"
            />
          </div>

          <div className="pd-auth-stagger space-y-1.5">
            <label
              htmlFor="pd-reg-email"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              {t("آدرس ایمیل", "Email Address")}
            </label>
            <input
              id="pd-reg-email"
              type="email"
              dir="ltr"
              required
              tabIndex={mode === "register" ? 0 : -1}
              autoComplete="email"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              placeholder="ali@pingdesk.io"
              className="pd-auth-input font-mono text-left"
            />
          </div>

          <div className="pd-auth-stagger space-y-1.5">
            <label
              htmlFor="pd-reg-password"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              {t("رمز عبور", "Password")}
            </label>
            <input
              id="pd-reg-password"
              type="password"
              dir="ltr"
              required
              minLength={8}
              tabIndex={mode === "register" ? 0 : -1}
              autoComplete="new-password"
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              placeholder="••••••••••••"
              className="pd-auth-input font-mono text-left"
            />
            <p className="text-[11px] text-[var(--text-muted)]">
              {t(
                "حداقل ۸ کاراکتر شامل حروف انگلیسی و عدد",
                "Minimum 8 characters with letters and numbers",
              )}
            </p>
          </div>

          {regError ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
            >
              {regError}
            </div>
          ) : null}

          <div className="pd-auth-stagger pt-1">
            <button
              type="submit"
              disabled={regLoading}
              tabIndex={mode === "register" ? 0 : -1}
              className="pd-auth-cta inline-flex items-center justify-center gap-2"
            >
              {regLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{t("ایجاد حساب و انتقال به ورود امن", "Create Account & Continue")}</span>
            </button>
          </div>
        </form>
      </div>
    </AuthShell>
  );
}
