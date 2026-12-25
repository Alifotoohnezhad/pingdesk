import "server-only";
import { redactSensitiveData, redactStringValue } from "@/lib/logging/redact";

export { redactSensitiveData, redactStringValue };

type LogLevel = "info" | "warn" | "error";

export function logEvent(
  level: LogLevel,
  event: string,
  meta: Readonly<Record<string, unknown>> = {},
): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...(redactSensitiveData(meta) as Record<string, unknown>),
  };

  const line = `${JSON.stringify(payload)}\n`;
  if (level === "info") {
    process.stdout.write(line);
  } else {
    process.stderr.write(line);
  }
}
