import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/components/providers/AppProviders";
import {
  DEFAULT_SEO_KEYWORDS,
  getSiteUrl,
  OG_IMAGE_ALT,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_WIDTH,
  SITE_NAME,
} from "@/lib/seo/metadata";
import "./globals.css";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: SITE_NAME,
  title: {
    default: "PingDesk — پلتفرم پشتیبانی آنلاین و ویجت چت زنده ماژولار",
    template: "%s | PingDesk",
  },
  description:
    "پلتفرم پشتیبانی زنده چندمستاجره (Multi-Tenant) با ویجت چت ایزوله زیر ۳ کیلوبایت، صندوق گفتگوی Real-Time، مسیریابی هوشمند دپارتمان‌ها، استودیو طراحی ویجت و امنیت PostgreSQL RLS.",
  keywords: [...DEFAULT_SEO_KEYWORDS],
  authors: [{ name: "Ali Fotoohnezhad", url: "https://github.com/Alifotoohnezhad/pingdesk" }],
  creator: "Ali Fotoohnezhad",
  publisher: SITE_NAME,
  category: "technology",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "fa_IR",
    alternateLocale: ["en_US"],
    url: "/",
    title: "PingDesk — پلتفرم پشتیبانی آنلاین و ویجت چت زنده ماژولار",
    description:
      "پلتفرم پشتیبانی زنده چندمستاجره با ویجت چت زیر ۳ کیلوبایت، صندوق گفتگوی Real-Time، پاسخ‌های آماده، دپارتمان‌بندی و گزارش SLA.",
    images: [
      {
        url: OG_IMAGE_PATH,
        width: OG_IMAGE_WIDTH,
        height: OG_IMAGE_HEIGHT,
        alt: OG_IMAGE_ALT,
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PingDesk — پلتفرم پشتیبانی آنلاین و ویجت چت زنده ماژولار",
    description:
      "Multi-tenant live customer support inbox & sub-3KB embeddable chat widget built with Next.js 16 and Supabase RLS.",
    images: [OG_IMAGE_PATH],
  },
  robots: {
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
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#090B10" },
    { media: "(prefers-color-scheme: light)", color: "#F4F6FA" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fa"
      dir="rtl"
      data-theme="dark"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
