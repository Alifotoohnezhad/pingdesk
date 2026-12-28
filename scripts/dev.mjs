import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/**
 * Starts Next.js development server.
 * When HTTP_PROXY / HTTPS_PROXY (or optional DEV_PROXY_URL in .env.local) is configured,
 * enables Node.js built-in NODE_USE_ENV_PROXY=1 so native fetch() honors the local proxy.
 */
const env = { ...process.env };

if (!env.HTTPS_PROXY && !env.HTTP_PROXY) {
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envLocalPath)) {
    const content = fs.readFileSync(envLocalPath, "utf8");
    const match = content.match(/^\s*DEV_PROXY_URL\s*=\s*(.+)$/m);
    if (match?.[1]) {
      const proxyUrl = match[1].trim().replace(/^["']|["']$/g, "");
      if (proxyUrl.startsWith("http://") || proxyUrl.startsWith("https://")) {
        env.HTTP_PROXY = proxyUrl;
        env.HTTPS_PROXY = proxyUrl;
      }
    }
  }
}

if (
  (env.HTTPS_PROXY || env.HTTP_PROXY || env.https_proxy || env.http_proxy) &&
  !env.NODE_USE_ENV_PROXY
) {
  env.NODE_USE_ENV_PROXY = "1";
}

const nextBin = path.resolve(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextBin, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
