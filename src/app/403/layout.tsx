import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "عدم دسترسی (403)",
  description: "شما مجوز لازم برای مشاهده این بخش یا فضای کاری را ندارید.",
  noIndex: true,
});

export default function ForbiddenLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
