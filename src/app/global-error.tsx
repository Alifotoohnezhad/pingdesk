"use client";

import React from "react";

export default function GlobalError({ reset }: { readonly reset: () => void }) {
  const isEn =
    typeof window !== "undefined" &&
    (window.localStorage.getItem("pd_locale") === "en" || document.cookie.includes("pd_locale=en"));

  return (
    <html lang={isEn ? "en" : "fa"} dir={isEn ? "ltr" : "rtl"} data-theme="dark">
      <body className="flex min-h-dvh flex-col items-center justify-center bg-[#090B10] px-4 text-center text-[#F3F4F6]">
        <h1 className="text-2xl font-bold">{isEn ? "System Error (500)" : "خطای سیستمی (500)"}</h1>
        <p className="mt-2 text-sm text-[#94A3B8]">
          {isEn ? "Please reload the page." : "لطفاً صفحه را بارگذاری مجدد کنید."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 cursor-pointer rounded-xl bg-[#4F46E5] px-5 py-2 text-sm font-medium text-white"
        >
          {isEn ? "Reload" : "بارگذاری مجدد"}
        </button>
      </body>
    </html>
  );
}
