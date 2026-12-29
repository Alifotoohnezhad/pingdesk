import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PingDesk — پلتفرم پشتیبانی آنلاین و ویجت چت زنده",
    short_name: "PingDesk",
    description:
      "پلتفرم پشتیبانی زنده چندمستاجره (Multi-Tenant) با ویجت چت زیر ۳ کیلوبایت، صندوق گفتگوی Real-Time، دپارتمان‌بندی هوشمند و آمار SLA.",
    start_url: "/",
    display: "standalone",
    background_color: "#090B10",
    theme_color: "#4F46E5",
    dir: "rtl",
    lang: "fa",
    categories: ["business", "productivity", "utilities"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
