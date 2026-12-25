import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  getAutoContrastForeground,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  rgbToHex,
  rgbToHsl,
} from "@/lib/utils/color";
import { mergeDraftByTimestamp, type ConversationDraft } from "@/lib/utils/draft-store";

describe("Color Studio Utilities & WCAG Contrast", () => {
  it("converts HEX <-> RGB <-> HSL accurately", () => {
    expect(normalizeHex("#abc")).toBe("#AABBCC");
    expect(normalizeHex("invalid")).toBeNull();

    const rgb = hexToRgb("#4F46E5");
    expect(rgb).toEqual({ r: 79, g: 70, b: 229 });
    expect(rgbToHex(rgb!)).toBe("#4F46E5");

    const hsl = rgbToHsl(rgb!);
    const roundTrip = hslToRgb(hsl);
    expect(Math.abs(roundTrip.r - rgb!.r)).toBeLessThanOrEqual(3);
    expect(Math.abs(roundTrip.g - rgb!.g)).toBeLessThanOrEqual(3);
    expect(Math.abs(roundTrip.b - rgb!.b)).toBeLessThanOrEqual(3);
  });

  it("computes WCAG AA contrast and picks readable foreground automatically", () => {
    expect(contrastRatio("#4F46E5", "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(getAutoContrastForeground("#4F46E5")).toBe("#FFFFFF");
    expect(getAutoContrastForeground("#FDE047")).toBe("#0F1117");
  });
});

describe("Inbox Multi-Tab Draft Conflict Guard", () => {
  it("keeps the newer draft based on timestamp regardless of arrival order", () => {
    const older: ConversationDraft = {
      conversationId: "c1",
      content: "older text",
      isInternalNote: false,
      updatedAt: 1000,
      tabId: "tab-a",
    };
    const newer: ConversationDraft = {
      conversationId: "c1",
      content: "newer text",
      isInternalNote: true,
      updatedAt: 2000,
      tabId: "tab-b",
    };

    expect(mergeDraftByTimestamp(older, newer)).toEqual(newer);
    expect(mergeDraftByTimestamp(newer, older)).toEqual(newer);
  });
});
