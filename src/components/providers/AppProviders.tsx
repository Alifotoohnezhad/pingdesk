"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from "lucide-react";
import { DICTIONARIES, type Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale, ThemeMode } from "@/types/domain";

export type ToastVariant = "success" | "warning" | "danger" | "info";

export interface ToastItem {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly variant: ToastVariant;
}

export interface AuthFormDraft {
  readonly registerFullName: string;
  readonly registerEmail: string;
  readonly registerPassword: string;
  readonly loginEmail: string;
}

const EMPTY_AUTH_DRAFT: AuthFormDraft = {
  registerFullName: "",
  registerEmail: "",
  registerPassword: "",
  loginEmail: "",
};

interface AppContextValue {
  readonly theme: ThemeMode;
  readonly locale: Locale;
  readonly dir: "rtl" | "ltr";
  readonly dict: Dictionary;
  readonly t: (fa: string, en: string) => string;
  readonly setTheme: (theme: ThemeMode) => void;
  readonly toggleTheme: () => void;
  readonly setLocale: (locale: Locale) => void;
  readonly toggleLocale: () => void;
  readonly pushToast: (toast: Omit<ToastItem, "id">) => void;
  readonly commandOpen: boolean;
  readonly setCommandOpen: (open: boolean) => void;
  readonly authDraft: AuthFormDraft;
  readonly setAuthDraft: (patch: Partial<AuthFormDraft>) => void;
  readonly clearAuthDraft: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_KEY = "pd_theme";
const LOCALE_KEY = "pd_locale";
const PREF_EVENT = "pd:pref-change";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}

function subscribePreferences(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(PREF_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(PREF_EVENT, callback);
  };
}

function getThemeSnapshot(): ThemeMode {
  try {
    const v = window.localStorage.getItem(THEME_KEY) ?? readCookie(THEME_KEY);
    return v === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function getLocaleSnapshot(): Locale {
  try {
    const v = window.localStorage.getItem(LOCALE_KEY) ?? readCookie(LOCALE_KEY);
    return v === "en" ? "en" : "fa";
  } catch {
    return "fa";
  }
}

export function AppProviders({ children }: { readonly children: React.ReactNode }) {
  const theme = useSyncExternalStore<ThemeMode>(
    subscribePreferences,
    getThemeSnapshot,
    () => "dark",
  );
  const locale = useSyncExternalStore<Locale>(subscribePreferences, getLocaleSnapshot, () => "fa");
  const [toasts, setToasts] = useState<readonly ToastItem[]>([]);
  const [commandOpen, setCommandOpen] = useState(false);
  // Strictly in-memory transient draft (never persisted to localStorage/sessionStorage/cookies)
  const [authDraft, setAuthDraftState] = useState<AuthFormDraft>(EMPTY_AUTH_DRAFT);

  const setAuthDraft = useCallback((patch: Partial<AuthFormDraft>) => {
    setAuthDraftState((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearAuthDraft = useCallback(() => {
    setAuthDraftState(EMPTY_AUTH_DRAFT);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    writeCookie(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "fa" ? "rtl" : "ltr";
    writeCookie(LOCALE_KEY, locale);
  }, [locale]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    try {
      window.localStorage.setItem(THEME_KEY, next);
      writeCookie(THEME_KEY, next);
      window.dispatchEvent(new Event(PREF_EVENT));
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(getThemeSnapshot() === "dark" ? "light" : "dark");
  }, [setTheme]);

  const setLocale = useCallback((next: Locale) => {
    try {
      window.localStorage.setItem(LOCALE_KEY, next);
      writeCookie(LOCALE_KEY, next);
      window.dispatchEvent(new Event(PREF_EVENT));
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(getLocaleSnapshot() === "fa" ? "en" : "fa");
  }, [setLocale]);

  const t = useCallback((fa: string, en: string) => (locale === "fa" ? fa : en), [locale]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      locale,
      dir: locale === "fa" ? "rtl" : "ltr",
      dict: DICTIONARIES[locale],
      t,
      setTheme,
      toggleTheme,
      setLocale,
      toggleLocale,
      pushToast,
      commandOpen,
      setCommandOpen,
      authDraft,
      setAuthDraft,
      clearAuthDraft,
    }),
    [
      theme,
      locale,
      t,
      setTheme,
      toggleTheme,
      setLocale,
      toggleLocale,
      pushToast,
      commandOpen,
      authDraft,
      setAuthDraft,
      clearAuthDraft,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {/* Accessible Live Region Toast Viewport */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-be-4 inset-ie-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const styles: Record<
            ToastVariant,
            { bg: string; border: string; fg: string; Icon: typeof Info }
          > = {
            success: {
              bg: "var(--bg-elevated)",
              border: "var(--success-border)",
              fg: "var(--success-fg)",
              Icon: CheckCircle2,
            },
            warning: {
              bg: "var(--bg-elevated)",
              border: "var(--warning-border)",
              fg: "var(--warning-fg)",
              Icon: AlertTriangle,
            },
            danger: {
              bg: "var(--bg-elevated)",
              border: "var(--danger-border)",
              fg: "var(--danger-fg)",
              Icon: XCircle,
            },
            info: {
              bg: "var(--bg-elevated)",
              border: "var(--info-border)",
              fg: "var(--info-fg)",
              Icon: Info,
            },
          };
          const s = styles[toast.variant];
          const Icon = s.Icon;
          return (
            <div
              key={toast.id}
              role="status"
              style={{
                backgroundColor: s.bg,
                borderColor: s.border,
                boxShadow: "var(--shadow-floating)",
              }}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 text-sm transition-all"
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: s.fg }} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[var(--text-primary)]">{toast.title}</p>
                {toast.description ? (
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">{toast.description}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label={locale === "fa" ? "بستن اعلان" : "Dismiss notification"}
                className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}
