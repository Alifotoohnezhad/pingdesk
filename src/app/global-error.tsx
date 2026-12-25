"use client";

import React from "react";

export default function GlobalError({ reset }: { readonly reset: () => void }) {
  return (
    <html lang="fa" dir="rtl" data-theme="dark">
      <body className="flex min-h-dvh flex-col items-center justify-center bg-[#090B10] px-4 text-center text-[#F3F4F6]">
        <h1 className="text-2xl font-bold">خطای سیستمی (500)</h1>
        <p className="mt-2 text-sm text-[#94A3B8]">لطفاً صفحه را بارگذاری مجدد کنید.</p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 cursor-pointer rounded-xl bg-[#4F46E5] px-5 py-2 text-sm font-medium text-white"
        >
          بارگذاری مجدد
        </button>
      </body>
    </html>
  );
}
