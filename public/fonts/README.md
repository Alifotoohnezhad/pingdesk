# Self-Hosted Persian Fonts (`IRANSansX`)

PingDesk is pre-configured in `src/app/globals.css` with `@font-face` rules for **IRANSansX** (`local("IRANSansX")`, `local("IRANSans")`, and self-hosted `.woff2` files).

To bundle your licensed **IRANSansX** font files directly with zero external CDN latency:

1. Place your licensed `.woff2` files into this folder (`public/fonts/`):
   - `IRANSansX-Regular.woff2` (weight `400`)
   - `IRANSansX-Medium.woff2` (weight `500`)
   - `IRANSansX-Bold.woff2` (weight `700`)
2. Restart or rebuild the app — Persian (`html[lang="fa"]`) automatically renders with `IRANSansX` across all platforms and browsers.
