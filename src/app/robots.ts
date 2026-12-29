import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/demo", "/install"],
        disallow: [
          "/api/",
          "/w/",
          "/settings/",
          "/onboarding",
          "/profile",
          "/verify-otp",
          "/reset-password",
          "/forgot-password",
          "/invitations/",
          "/widget/",
          "/403",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
