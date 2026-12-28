import { describe, expect, it } from "vitest";
import { getAvatarInitials } from "@/components/ui/DataDisplay";

describe("getAvatarInitials", () => {
  it("returns single letter for one-word Persian and English names", () => {
    expect(getAvatarInitials("رضا")).toBe("ر");
    expect(getAvatarInitials("Reza")).toBe("R");
    expect(getAvatarInitials("  سارا  ")).toBe("س");
  });

  it("returns spaced first + last initials for multi-word Persian names", () => {
    expect(getAvatarInitials("آرش کاظمی")).toBe("آ ک");
    expect(getAvatarInitials("علی فتوح نژاد")).toBe("ع ن");
  });

  it("returns uppercase first + last initials for multi-word English names", () => {
    expect(getAvatarInitials("Arash Kazemi")).toBe("AK");
    expect(getAvatarInitials("Ali Fotooh Nezhad")).toBe("AN");
  });

  it("falls back to question mark for blank input", () => {
    expect(getAvatarInitials("   ")).toBe("?");
  });
});
