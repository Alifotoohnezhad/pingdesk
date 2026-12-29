"use client";

import React, { useId } from "react";
import { Check } from "lucide-react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  readonly label?: string;
  readonly hint?: string;
  readonly error?: string;
  readonly startAdornment?: React.ReactNode;
  readonly endAdornment?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, startAdornment, endAdornment, className = "", id, ...rest },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      ) : null}
      <div
        className={[
          "pd-input-shell flex items-center gap-2 rounded-xl border bg-[var(--bg-subtle)] px-3 transition-all focus-within:border-[var(--primary-border)] focus-within:ring-2 focus-within:ring-[var(--primary-focus)]",
          error ? "border-[var(--danger-border)]" : "border-[var(--border-default)]",
        ].join(" ")}
      >
        {startAdornment ? <span className="text-[var(--text-muted)]">{startAdornment}</span> : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? "true" : undefined}
          className={[
            "h-10 w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:outline-none focus-visible:outline-none disabled:opacity-50",
            className,
          ].join(" ")}
          {...rest}
        />
        {endAdornment ? <span className="text-[var(--text-muted)]">{endAdornment}</span> : null}
      </div>
      {error ? (
        <p role="alert" className="text-xs text-[var(--danger-fg)]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[var(--text-muted)]">{hint}</p>
      ) : null}
    </div>
  );
});

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  readonly label?: string;
  readonly error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, className = "", id, ...rest },
  ref,
) {
  const generatedId = useId();
  const areaId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={areaId} className="text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      ) : null}
      <textarea
        ref={ref}
        id={areaId}
        aria-invalid={error ? "true" : undefined}
        className={[
          "min-h-[88px] w-full rounded-xl border bg-[var(--bg-subtle)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-all outline-none focus:border-[var(--primary-border)] focus:ring-2 focus:ring-[var(--primary-focus)] focus:outline-none focus-visible:outline-none disabled:opacity-50",
          error ? "border-[var(--danger-border)]" : "border-[var(--border-default)]",
          className,
        ].join(" ")}
        {...rest}
      />
      {error ? (
        <p role="alert" className="text-xs text-[var(--danger-fg)]">
          {error}
        </p>
      ) : null}
    </div>
  );
});

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly label?: string;
  readonly description?: string;
  readonly disabled?: boolean;
}) {
  return (
    <label
      className={[
        "inline-flex cursor-pointer items-start gap-2.5 select-none",
        disabled ? "pointer-events-none opacity-50" : "",
      ].join(" ")}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={[
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all",
          checked
            ? "border-[var(--primary-border)] bg-[var(--primary-bg)] text-white"
            : "border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:border-[var(--primary-border)]",
        ].join(" ")}
      >
        {checked ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : null}
      </button>
      {label || description ? (
        <span className="flex flex-col">
          {label ? (
            <span className="text-sm font-medium text-[var(--text-primary)]">{label}</span>
          ) : null}
          {description ? (
            <span className="text-xs text-[var(--text-muted)]">{description}</span>
          ) : null}
        </span>
      ) : null}
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly label?: string;
  readonly description?: string;
  readonly disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      {label || description ? (
        <div className="min-w-0 flex-1">
          {label ? <p className="text-sm font-medium text-[var(--text-primary)]">{label}</p> : null}
          {description ? <p className="text-xs text-[var(--text-muted)]">{description}</p> : null}
        </div>
      ) : null}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label ?? "Toggle"}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={[
          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:opacity-50",
          checked
            ? "border-[var(--primary-border)] bg-[var(--primary-bg)]"
            : "border-[var(--border-strong)] bg-[var(--bg-subtle)]",
        ].join(" ")}
      >
        <span
          className={[
            "inline-block h-4 w-4 rounded-full bg-white shadow transition-transform duration-150",
            checked ? "translate-x-5 rtl:-translate-x-5" : "translate-x-1 rtl:-translate-x-1",
          ].join(" ")}
        />
      </button>
    </div>
  );
}

export interface RadioOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly description?: string;
}

export function RadioGroup<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  readonly value: T;
  readonly onChange: (val: T) => void;
  readonly options: readonly RadioOption<T>[];
  readonly label?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      {label ? (
        <legend className="mb-1 text-xs font-medium text-[var(--text-secondary)]">{label}</legend>
      ) : null}
      <div className="grid gap-2">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.value)}
              className={[
                "flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-start transition-all",
                active
                  ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)]"
                  : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
              ].join(" ")}
            >
              <span
                className={[
                  "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                  active ? "border-[var(--primary-border)]" : "border-[var(--border-strong)]",
                ].join(" ")}
              >
                {active ? <span className="h-2 w-2 rounded-full bg-[var(--primary-bg)]" /> : null}
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-medium text-[var(--text-primary)]">{opt.label}</span>
                {opt.description ? (
                  <span className="text-xs text-[var(--text-muted)]">{opt.description}</span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  size = "md",
}: {
  readonly value: T;
  readonly onChange: (val: T) => void;
  readonly options: readonly {
    readonly value: T;
    readonly label: string;
    readonly icon?: React.ReactNode;
  }[];
  readonly size?: "sm" | "md";
}) {
  return (
    <div
      role="tablist"
      className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={[
              "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg font-medium transition-all",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-xs sm:text-sm",
              active
                ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm ring-1 ring-[var(--border-strong)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            {opt.icon}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
