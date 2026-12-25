import { describe, expect, it } from "vitest";
import { computeBackoffDelayMs } from "@/app/api/v1/worker/outbox/route";

describe("Outbox Worker Backoff Strategy", () => {
  it("grows exponentially with jitter and caps at 30 minutes + jitter", () => {
    const d1 = computeBackoffDelayMs(1);
    const d2 = computeBackoffDelayMs(2);
    const d3 = computeBackoffDelayMs(3);
    const dMax = computeBackoffDelayMs(20);

    expect(d1).toBeGreaterThanOrEqual(5_000);
    expect(d1).toBeLessThanOrEqual(6_000);
    expect(d2).toBeGreaterThanOrEqual(10_000);
    expect(d3).toBeGreaterThanOrEqual(20_000);
    expect(dMax).toBeLessThanOrEqual(36 * 60 * 1000);
  });
});
