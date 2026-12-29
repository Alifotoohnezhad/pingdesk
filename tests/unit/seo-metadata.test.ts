import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  buildPageMetadata,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_WIDTH,
} from "@/lib/seo/metadata";

describe("SEO Metadata, Favicon, OpenGraph Cover, Robots & Sitemap", () => {
  it("ships brand favicon, Apple touch icon, PWA icons, and 1200x630 OG cover image on disk", () => {
    const requiredAssets = [
      "src/app/icon.svg",
      "src/app/apple-icon.png",
      "public/icon-192.png",
      "public/icon-512.png",
      "public/og-cover.png",
    ];
    for (const rel of requiredAssets) {
      const fullPath = path.resolve(process.cwd(), rel);
      expect(fs.existsSync(fullPath), `Missing asset: ${rel}`).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(100);
    }
  });

  it("builds complete OpenGraph, Twitter summary_large_image, canonical, and robots metadata", () => {
    const pub = buildPageMetadata({
      title: "راهنمای نصب ویجت",
      description: "نصب سریع ویجت زیر ۳ کیلوبایت",
      path: "/install",
    });

    expect(pub.title).toBe("راهنمای نصب ویجت");
    expect(pub.alternates?.canonical).toBe("/install");
    expect(pub.robots).toEqual(expect.objectContaining({ index: true, follow: true }));
    expect(pub.openGraph).toEqual(
      expect.objectContaining({
        type: "website",
        siteName: "PingDesk",
        locale: "fa_IR",
        url: "/install",
        images: [
          expect.objectContaining({
            url: OG_IMAGE_PATH,
            width: OG_IMAGE_WIDTH,
            height: OG_IMAGE_HEIGHT,
          }),
        ],
      }),
    );
    expect(pub.twitter).toEqual(
      expect.objectContaining({
        card: "summary_large_image",
        images: [OG_IMAGE_PATH],
      }),
    );

    const priv = buildPageMetadata({
      title: "صندوق گفتگوی زنده",
      description: "صفحه خصوصی داشبورد",
      noIndex: true,
    });
    expect(priv.robots).toEqual(expect.objectContaining({ index: false, follow: false }));
  });

  it("exposes only public indexable routes in sitemap.xml and disallows private paths in robots.txt", () => {
    const map = sitemap();
    const urls = map.map((entry) => entry.url);
    expect(urls.some((u) => u.endsWith("/"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/demo"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/install"))).toBe(true);
    expect(urls.some((u) => u.includes("/w/") || u.includes("/api/"))).toBe(false);

    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    const disallow = rules.flatMap((rule) =>
      Array.isArray(rule.disallow) ? rule.disallow : rule.disallow ? [rule.disallow] : [],
    );
    expect(disallow).toContain("/api/");
    expect(disallow).toContain("/w/");
    expect(disallow).toContain("/settings/");
    expect(r.sitemap).toMatch(/\/sitemap\.xml$/);

    const m = manifest();
    expect(m.name).toContain("PingDesk");
    expect(m.icons?.length).toBeGreaterThanOrEqual(2);
  });
});
