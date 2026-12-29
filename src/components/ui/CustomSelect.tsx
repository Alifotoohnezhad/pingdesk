"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export interface SelectOption<T extends string = string> {
  readonly value: T;
  readonly label: string;
  readonly subtitle?: string;
  readonly badge?: string;
  readonly icon?: React.ReactNode;
}

export function CustomSelect<T extends string = string>({
  value,
  onChange,
  options,
  label,
  placeholder,
  searchable = false,
  searchPlaceholder,
  disabled = false,
  className = "",
}: {
  readonly value: T | "";
  readonly onChange: (value: T) => void;
  readonly options: readonly SelectOption<T>[];
  readonly label?: string;
  readonly placeholder?: string;
  readonly searchable?: boolean;
  readonly searchPlaceholder?: string;
  readonly disabled?: boolean;
  readonly className?: string;
}) {
  const { t } = useApp();
  const resolvedPlaceholder = placeholder ?? t("انتخاب کنید...", "Select...");
  const resolvedSearchPlaceholder = searchPlaceholder ?? t("جستجو...", "Search...");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.subtitle && o.subtitle.toLowerCase().includes(q)) ||
        (o.badge && o.badge.toLowerCase().includes(q)),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        onChange(filtered[activeIndex].value);
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, filtered, activeIndex, onChange]);

  return (
    <div ref={rootRef} className={["relative flex flex-col gap-1.5", className].join(" ")}>
      {label ? (
        <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
      ) : null}
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => {
          setOpen((prev) => !prev);
          setActiveIndex(0);
        }}
        className={[
          "flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-[var(--bg-subtle)] px-3 text-start text-sm transition-all disabled:pointer-events-none disabled:opacity-50",
          open
            ? "border-[var(--primary-border)] ring-2 ring-[var(--primary-focus)]"
            : "border-[var(--border-default)] hover:border-[var(--border-strong)]",
        ].join(" ")}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {selected?.icon}
          <span
            className={
              selected
                ? "truncate font-medium text-[var(--text-primary)]"
                : "text-[var(--text-muted)]"
            }
          >
            {selected ? selected.label : resolvedPlaceholder}
          </span>
        </span>
        <ChevronDown
          className={[
            "h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150",
            open ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>

      {open ? (
        <div
          id={listId}
          role="listbox"
          style={{ boxShadow: "var(--shadow-floating)" }}
          className="absolute inset-bs-full z-40 mt-1.5 w-full min-w-[210px] overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-1.5"
        >
          {searchable ? (
            <div className="mb-1.5 flex items-center gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 transition-all focus-within:border-[var(--primary-border)] focus-within:ring-2 focus-within:ring-[var(--primary-focus)]">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder={resolvedSearchPlaceholder}
                className="h-8 w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:outline-none focus-visible:outline-none"
              />
            </div>
          ) : null}

          <div className="max-h-60 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                {t("موردی یافت نشد", "No matches found")}
              </p>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={[
                      "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-sm transition-colors",
                      isSelected
                        ? "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                        : isActive
                          ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]",
                    ].join(" ")}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {opt.icon}
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{opt.label}</span>
                        {opt.subtitle ? (
                          <span className="truncate text-[11px] text-[var(--text-muted)]">
                            {opt.subtitle}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {opt.badge ? (
                        <span className="rounded-md bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                          {opt.badge}
                        </span>
                      ) : null}
                      {isSelected ? (
                        <Check className="h-4 w-4 text-[var(--primary-border)]" />
                      ) : null}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
