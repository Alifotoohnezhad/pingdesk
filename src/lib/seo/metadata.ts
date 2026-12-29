import type { Metadata } from "next";

const FALLBACK_SITE_URL = "https://pingdesk-two.vercel.app";

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!raw) return FALLBACK_SITE_URL;
  try {
    const parsed = new URL(raw);
    return parsed.origin;
  } catch {
    return FALLBACK_SITE_URL;
  }
}

export const SITE_NAME = "PingDesk";
export const OG_IMAGE_PATH = "/og-cover.png";
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT =
  "PingDesk — Multi-Tenant Live Support Inbox & Sub-3KB Embeddable Chat Widget";

export const DEFAULT_SEO_KEYWORDS: readonly string[] = [
  "PingDesk",
  "پشتیبانی آنلاین",
  "چت آنلاین وب‌سایت",
  "ویجت چت زنده",
  "پلتفرم پشتیبانی مشتریان",
  "نرم‌افزار تیکت و گفتگوی زنده",
  "Live Support SaaS",
  "Embeddable Chat Widget",
  "Multi-Tenant Live Inbox",
  "Next.js 16 Customer Support",
  "Supabase RLS SaaS",
  "Real-Time Helpdesk",
];

export interface PageMetadataOptions {
  readonly title: string;
  readonly description: string;
  readonly path?: string;
  readonly noIndex?: boolean;
  readonly absoluteTitle?: boolean;
  readonly keywords?: readonly string[];
}

export function buildPageMetadata({
  title,
  description,
  path,
  noIndex = false,
  absoluteTitle = false,
  keywords,
}: PageMetadataOptions): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;
  const ogImages = [
    {
      url: OG_IMAGE_PATH,
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      alt: OG_IMAGE_ALT,
      type: "image/png",
    },
  ];

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(keywords ? { keywords: [...keywords] } : {}),
    ...(path ? { alternates: { canonical: path } } : {}),
    robots: noIndex
      ? {
          index: false,
          follow: false,
          nocache: true,
          googleBot: {
            index: false,
            follow: false,
            noimageindex: true,
          },
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "fa_IR",
      alternateLocale: ["en_US"],
      title: fullTitle,
      description,
      ...(path ? { url: path } : {}),
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [OG_IMAGE_PATH],
    },
  };
}
