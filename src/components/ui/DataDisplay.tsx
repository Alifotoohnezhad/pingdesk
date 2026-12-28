"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, Upload } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";

export type BadgeTone = "primary" | "neutral" | "success" | "warning" | "danger" | "info";

const BADGE_STYLE: Readonly<Record<BadgeTone, string>> = {
  primary:
    "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)] border-[var(--primary-soft-border)]",
  neutral: "bg-[var(--neutral-bg)] text-[var(--neutral-fg)] border-[var(--neutral-border)]",
  success: "bg-[var(--success-bg)] text-[var(--success-fg)] border-[var(--success-border)]",
  warning: "bg-[var(--warning-bg)] text-[var(--warning-fg)] border-[var(--warning-border)]",
  danger: "bg-[var(--danger-bg)] text-[var(--danger-fg)] border-[var(--danger-border)]",
  info: "bg-[var(--info-bg)] text-[var(--info-fg)] border-[var(--info-border)]",
};

export function Badge({
  children,
  tone = "neutral",
  dot = false,
  className = "",
}: {
  readonly children: React.ReactNode;
  readonly tone?: BadgeTone;
  readonly dot?: boolean;
  readonly className?: string;
}) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        BADGE_STYLE[tone],
        className,
      ].join(" ")}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

const PERSIAN_ARABIC_REGEX = /[\u0600-\u06FF]/;

/**
 * Computes smart avatar initials:
 * - Single-word name -> first character ("رضا" -> "ر", "Reza" -> "R")
 * - Multi-word name  -> first char of first word + first char of last word
 *   - Persian/Arabic script uses a space separator so cursive letters stay legible ("علی فتوحی" -> "ع ف")
 *   - Latin script joins cleanly ("Ali Fotoohi" -> "AF")
 */
export function getAvatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const firstChar = Array.from(parts[0] ?? "")[0] ?? "";
  if (parts.length === 1) {
    return firstChar.toUpperCase() || "?";
  }
  const lastChar = Array.from(parts[parts.length - 1] ?? "")[0] ?? "";
  const combined = `${firstChar}${lastChar}`;
  if (PERSIAN_ARABIC_REGEX.test(combined)) {
    return `${firstChar} ${lastChar}`.trim();
  }
  return combined.toUpperCase() || "?";
}

export function Avatar({
  name,
  src,
  status,
  size = "md",
  color = "#4F46E5",
}: {
  readonly name: string;
  readonly src?: string | null;
  readonly status?: "online" | "away" | "offline";
  readonly size?: "sm" | "md" | "lg" | "xl";
  readonly color?: string;
}) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);

  const initials = getAvatarInitials(name);
  const trimmedSrc = src?.trim() ?? "";
  const showImage = trimmedSrc.length > 0 && failedSrc !== trimmedSrc;

  const sizes = {
    sm: "h-7 w-7 text-[11px]",
    md: "h-9 w-9 text-xs",
    lg: "h-12 w-12 text-sm",
    xl: "h-20 w-20 text-xl",
  };
  const statusColor =
    status === "online" ? "bg-emerald-400" : status === "away" ? "bg-amber-400" : "bg-slate-500";

  return (
    <div className="relative inline-flex shrink-0">
      <div
        style={{ backgroundColor: showImage ? undefined : color }}
        className={[
          "flex items-center justify-center overflow-hidden rounded-full font-bold text-white shadow-xs select-none",
          sizes[size],
        ].join(" ")}
      >
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={trimmedSrc}
            alt={name}
            onError={() => setFailedSrc(trimmedSrc)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      {status ? (
        <span
          aria-label={status}
          className={[
            "absolute inset-be-0 inset-ie-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--bg-surface)]",
            statusColor,
          ].join(" ")}
        />
      ) : null}
    </div>
  );
}

export function Card({
  children,
  className = "",
  elevated = false,
}: {
  readonly children: React.ReactNode;
  readonly className?: string;
  readonly elevated?: boolean;
}) {
  return (
    <div
      style={{ boxShadow: elevated ? "var(--shadow-card)" : undefined }}
      className={[
        "rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}

export function Progress({
  value,
  max = 100,
  tone = "primary",
  label,
}: {
  readonly value: number;
  readonly max?: number;
  readonly tone?: "primary" | "success" | "warning" | "danger";
  readonly label?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  const fillColor =
    tone === "success"
      ? "var(--success-fg)"
      : tone === "warning"
        ? "var(--warning-fg)"
        : tone === "danger"
          ? "var(--danger-fg)"
          : "var(--primary-border)";

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--text-secondary)]">{label}</span>
          <span className="font-mono text-[var(--text-muted)]">{pct}%</span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
      >
        <div
          style={{ width: `${pct}%`, backgroundColor: fillColor }}
          className="h-full rounded-full transition-all duration-300"
        />
      </div>
    </div>
  );
}

export function Breadcrumb({
  items,
}: {
  readonly items: readonly { readonly label: string; readonly href?: string }[];
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]"
    >
      {items.map((item, i) => (
        <React.Fragment key={`${item.label}-${i}`}>
          {i > 0 ? <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-0 ltr:rotate-180" /> : null}
          {item.href ? (
            <Link href={item.href} className="hover:text-[var(--text-primary)]">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-[var(--text-primary)]">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

export function Divider({ label }: { readonly label?: string }) {
  if (!label) return <hr className="border-[var(--border-default)]" />;
  return (
    <div className="flex items-center gap-3">
      <div className="h-px flex-1 bg-[var(--border-default)]" />
      <span className="text-[11px] text-[var(--text-muted)]">{label}</span>
      <div className="h-px flex-1 bg-[var(--border-default)]" />
    </div>
  );
}

export function Skeleton({ className = "h-4 w-full" }: { readonly className?: string }) {
  return (
    <div className={["animate-pulse rounded-lg bg-[var(--bg-subtle)]", className].join(" ")} />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  readonly icon: React.ReactNode;
  readonly title: string;
  readonly description: string;
  readonly action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]">
        {icon}
      </div>
      <h3 className="text-sm font-bold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  onRetry,
}: {
  readonly title?: string;
  readonly description: string;
  readonly onRetry?: () => void;
}) {
  const { t } = useApp();
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-6 py-8 text-center">
      <AlertTriangle className="mb-2 h-8 w-8 text-[var(--danger-fg)]" />
      <h3 className="text-sm font-bold text-[var(--danger-fg)]">
        {title ?? t("خطایی رخ داد", "Something went wrong")}
      </h3>
      <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">{description}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          {t("تلاش مجدد", "Retry")}
        </Button>
      ) : null}
    </div>
  );
}

export function FileUploadDropzone({
  onFilesSelected,
  accept = ".png,.jpg,.jpeg,.webp,.pdf,.txt",
  label,
  hint,
}: {
  readonly onFilesSelected: (files: File[]) => void;
  readonly accept?: string;
  readonly label?: string;
  readonly hint?: string;
}) {
  const { t } = useApp();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);

  const resolvedLabel =
    label ??
    t("فایل را بکشید و رها کنید یا کلیک کنید", "Drag & drop files here or click to browse");
  const resolvedHint =
    hint ??
    t(
      "PNG, JPG, WebP, PDF, TXT — حداکثر ۵ مگابایت (اعتبارسنجی Magic Bytes)",
      "PNG, JPG, WebP, PDF, TXT — up to 5MB (Magic Bytes validated)",
    );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const list = Array.from(e.dataTransfer.files);
        if (list.length > 0) onFilesSelected(list);
      }}
      onClick={() => inputRef.current?.click()}
      className={[
        "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-5 text-center transition-colors",
        dragging
          ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)]"
          : "border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:border-[var(--primary-border)]",
      ].join(" ")}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple
        className="hidden"
        onChange={(e) => {
          const list = e.target.files ? Array.from(e.target.files) : [];
          if (list.length > 0) onFilesSelected(list);
          e.target.value = "";
        }}
      />
      <Upload className="h-5 w-5 text-[var(--primary-soft-fg)]" />
      <p className="text-xs font-medium text-[var(--text-primary)]">{resolvedLabel}</p>
      <p className="text-[11px] text-[var(--text-muted)]">{resolvedHint}</p>
    </div>
  );
}
