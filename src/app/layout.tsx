import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/components/providers/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "PingDesk — پلتفرم پشتیبانی آنلاین و ویجت چت ماژولار",
    template: "%s | PingDesk",
  },
  description:
    "پلتفرم پشتیبانی زنده چندمستاجره (Multi-Tenant) با ویجت چت قابل نصب زیر ۳ کیلوبایت، مسیریابی هوشمند دپارتمان‌ها و صندوق گفتگوی Real-Time.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090B10",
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
