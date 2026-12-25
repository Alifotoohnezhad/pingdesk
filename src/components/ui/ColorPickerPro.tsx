"use client";

import React, { useState } from "react";
import { Pipette } from "lucide-react";
import {
  contrastRatio,
  getAutoContrastForeground,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  rgbToHex,
  rgbToHsl,
} from "@/lib/utils/color";
import { useApp } from "@/components/providers/AppProviders";
import { Badge } from "@/components/ui/DataDisplay";
import { SegmentedControl } from "@/components/ui/FormControls";

const PRESET_SWATCHES = [
  "#4F46E5",
  "#6366F1",
  "#0EA5E9",
  "#06B6D4",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#EC4899",
  "#8B5CF6",
  "#111827",
] as const;

export function ColorPickerPro({
  hex,
  opacity,
  onChangeHex,
  onChangeOpacity,
}: {
  readonly hex: string;
  readonly opacity: number;
  readonly onChangeHex: (nextHex: string) => void;
  readonly onChangeOpacity: (nextOpacity: number) => void;
}) {
  const { t } = useApp();
  const [mode, setMode] = useState<"hex" | "rgb" | "hsl">("hex");
  const [hexDraft, setHexDraft] = useState(hex);

  const rgb = hexToRgb(hex) ?? { r: 79, g: 70, b: 229 };
  const hsl = rgbToHsl(rgb);
  const autoFg = getAutoContrastForeground(hex);
  const ratio = contrastRatio(hex, autoFg);
  const wcagPass = ratio >= 4.5;

  const handleHexInput = (val: string) => {
    setHexDraft(val);
    const normalized = normalizeHex(val);
    if (normalized) onChangeHex(normalized);
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Pipette className="h-4 w-4 text-[var(--primary-soft-fg)]" />
          <span className="text-xs font-bold text-[var(--text-primary)]">
            {t("انتخابگر رنگ حرفه‌ای (HEX / RGB / HSL)", "Pro Color Picker (HEX / RGB / HSL)")}
          </span>
        </div>
        <SegmentedControl
          size="sm"
          value={mode}
          onChange={setMode}
          options={[
            { value: "hex", label: "HEX" },
            { value: "rgb", label: "RGB" },
            { value: "hsl", label: "HSL" },
          ]}
        />
      </div>

      {/* Native spectrum picker + preview + WCAG auto-contrast badge */}
      <div className="flex items-center gap-3">
        <label className="relative h-11 w-14 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-[var(--border-strong)]">
          <input
            type="color"
            aria-label="Color wheel picker"
            value={hex}
            onChange={(e) => {
              const upper = e.target.value.toUpperCase();
              setHexDraft(upper);
              onChangeHex(upper);
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <span
            className="block h-full w-full"
            style={{ backgroundColor: hex, opacity: opacity / 100 }}
          />
        </label>

        <div className="min-w-0 flex-1">
          {mode === "hex" ? (
            <input
              type="text"
              dir="ltr"
              value={hexDraft}
              onChange={(e) => handleHexInput(e.target.value)}
              onBlur={() => setHexDraft(hex)}
              placeholder="#4F46E5"
              className="h-10 w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--primary-border)] focus:outline-none"
            />
          ) : mode === "rgb" ? (
            <div className="grid grid-cols-3 gap-2" dir="ltr">
              {(["r", "g", "b"] as const).map((ch) => (
                <label key={ch} className="flex flex-col gap-0.5">
                  <span className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                    {ch}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={rgb[ch]}
                    onChange={(e) => {
                      const next = { ...rgb, [ch]: Number(e.target.value) || 0 };
                      const nextHex = rgbToHex(next);
                      setHexDraft(nextHex);
                      onChangeHex(nextHex);
                    }}
                    className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 font-mono text-xs text-[var(--text-primary)]"
                  />
                </label>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2" dir="ltr">
              {(
                [
                  { k: "h", max: 360, label: "H°" },
                  { k: "s", max: 100, label: "S%" },
                  { k: "l", max: 100, label: "L%" },
                ] as const
              ).map((item) => (
                <label key={item.k} className="flex flex-col gap-0.5">
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {item.label}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={item.max}
                    value={hsl[item.k]}
                    onChange={(e) => {
                      const nextHsl = { ...hsl, [item.k]: Number(e.target.value) || 0 };
                      const nextHex = rgbToHex(hslToRgb(nextHsl));
                      setHexDraft(nextHex);
                      onChangeHex(nextHex);
                    }}
                    className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 font-mono text-xs text-[var(--text-primary)]"
                  />
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Opacity Slider */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--text-secondary)]">{t("شفافیت (Opacity)", "Opacity")}</span>
          <span className="font-mono text-[var(--text-primary)]">{opacity}%</span>
        </div>
        <input
          type="range"
          min={25}
          max={100}
          value={opacity}
          onChange={(e) => onChangeOpacity(Number(e.target.value))}
          className="h-2 w-full cursor-pointer accent-[var(--primary-bg)]"
        />
      </div>

      {/* Quick Swatches */}
      <div className="flex flex-wrap items-center gap-2">
        {PRESET_SWATCHES.map((swatch) => (
          <button
            key={swatch}
            type="button"
            aria-label={`Select color ${swatch}`}
            onClick={() => {
              setHexDraft(swatch);
              onChangeHex(swatch);
            }}
            style={{ backgroundColor: swatch }}
            className={[
              "h-6 w-6 cursor-pointer rounded-full border-2 transition-transform hover:scale-110",
              hex.toUpperCase() === swatch
                ? "border-white ring-2 ring-[var(--primary-border)]"
                : "border-transparent",
            ].join(" ")}
          />
        ))}
      </div>

      {/* WCAG Contrast Indicator */}
      <div className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
        <span className="text-[var(--text-muted)]">
          {t(`کنتراست خودکار متن (${autoFg})`, `Auto text contrast (${autoFg})`)}
        </span>
        <Badge tone={wcagPass ? "success" : "warning"}>
          {ratio}:1 {wcagPass ? "WCAG AA" : "Low"}
        </Badge>
      </div>
    </div>
  );
}
