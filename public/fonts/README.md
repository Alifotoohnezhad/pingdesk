# Self-Hosted Persian Fonts (`IRANSansWeb` / `IRANSansX`)

PingDesk serves the self-hosted `.woff2` files in this directory via `@font-face` rules in `src/app/globals.css` with immutable browser caching (`next.config.ts`) and zero external CDN latency:

- `IRANSansWeb_UltraLight.woff2` (weight `200`)
- `IRANSansWeb_Light.woff2` (weight `300`)
- `IRANSansWeb.woff2` (weight `400`)
- `IRANSansWeb_Medium.woff2` (weight `500`)
- `IRANSansWeb_Bold.woff2` (weights `600`–`700`)
- `IRANSansWeb_Black.woff2` (weights `800`–`900`)

Note: Commercial `.woff2` binaries are excluded from Git via `.gitignore` so licensed font files are never exposed in public repositories.
