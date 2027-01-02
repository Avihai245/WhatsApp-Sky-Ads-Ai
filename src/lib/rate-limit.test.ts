import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/flows/admin-client", () => ({
  supabaseAdmin: () => ({ rpc: h.rpc }),
}));

const h = vi.hoisted(() => ({ rpc: vi.fn() }));

import {
  __resetRateLimitForTests,
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "./rate-limit";

const OPTS = { limit: 3, windowMs: 60_000 };

describe("checkRateLimit", () => {
  it("counts in the database, shared by every copy of the app", async () => {
    const reset = new Date(Date.now() + 1000).toISOString();
    h.rpc.mockResolvedValue({ data: [{ hits: 4, reset_at: reset }], error: null });
    expect(await checkRateLimit("user:1", OPTS)).toEqual({
      success: false, remaining: 0, reset: Date.parse(reset), limit: 3,
    });
  });
});

describe("checkRateLimit when the database does not answer", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.rpc.mockResolvedValue({ data: null, error: new Error("down") });
    __resetRateLimitForTests();
  });

  it("permits the first request and decrements remaining", async () => {
    const result = (await checkRateLimit("user:1", OPTS));
    expect(result).toMatchObject({
      success: true,
      remaining: 2,
      limit: 3,
    });
    expect(result.reset).toBeGreaterThan(Date.now());
  });

  it("permits exactly `limit` requests then rejects the next", async () => {
    expect((await checkRateLimit("user:1", OPTS)).success).toBe(true);
    expect((await checkRateLimit("user:1", OPTS)).success).toBe(true);
    expect((await checkRateLimit("user:1", OPTS)).success).toBe(true);
    const over = (await checkRateLimit("user:1", OPTS));
    expect(over.success).toBe(false);
    expect(over.remaining).toBe(0);
  });

  it("keeps separate counters per key", async () => {
    await checkRateLimit("user:1", OPTS);
    await checkRateLimit("user:1", OPTS);
    await checkRateLimit("user:1", OPTS);
    // user:1 is at the cap, user:2 should still be unaffected.
    const other = (await checkRateLimit("user:2", OPTS));
    expect(other.success).toBe(true);
    expect(other.remaining).toBe(2);
  });

  it("opens a fresh window after `windowMs` elapses", async () => {
    vi.useFakeTimers();
    try {
      const t0 = new Date("2026-05-01T00:00:00Z").getTime();
      vi.setSystemTime(t0);
      __resetRateLimitForTests();

      await checkRateLimit("user:1", OPTS);
      await checkRateLimit("user:1", OPTS);
      await checkRateLimit("user:1", OPTS);
      expect((await checkRateLimit("user:1", OPTS)).success).toBe(false);

      // Jump just past the window.
      vi.setSystemTime(t0 + OPTS.windowMs + 1);
      const refreshed = (await checkRateLimit("user:1", OPTS));
      expect(refreshed.success).toBe(true);
      expect(refreshed.remaining).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("rateLimitResponse", () => {
  it("returns a 429 with retry / X-RateLimit headers", async () => {
    const reset = Date.now() + 30_000;
    const res = rateLimitResponse({
      success: false,
      remaining: 0,
      reset,
      limit: 60,
    });
    expect(res.status).toBe(429);
    expect(res.headers.get("X-RateLimit-Limit")).toBe("60");
    expect(res.headers.get("X-RateLimit-Remaining")).toBe("0");
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    const body = (await res.json()) as { error: string };
    expect(body.error).toMatch(/rate limit/i);
  });

  it("clamps Retry-After to a minimum of 1 second", () => {
    // Reset already in the past — the ceiling math would otherwise give 0.
    const res = rateLimitResponse({
      success: false,
      remaining: 0,
      reset: Date.now() - 5_000,
      limit: 10,
    });
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
  });
});

describe("RATE_LIMITS presets", () => {
  it("send and broadcast are budgeted per minute", async () => {
    __resetRateLimitForTests();
    // Importing here so the presets stay close to their assertions.
    const { RATE_LIMITS } = await import("./rate-limit");
    expect(RATE_LIMITS.send.windowMs).toBe(60_000);
    expect(RATE_LIMITS.broadcast.windowMs).toBe(60_000);
  });
});

afterEach(() => {
  __resetRateLimitForTests();
});

describe("getClientIp", () => {
  const req = (headers: Record<string, string>) =>
    new Request("https://x.test/api/invitations/t/peek", { headers });

  it("prefers x-real-ip over x-forwarded-for", () => {
    expect(
      getClientIp(req({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1" })),
    ).toBe("203.0.113.7");
  });

  it("uses the rightmost x-forwarded-for hop, which the last proxy appended", () => {
    expect(
      getClientIp(req({ "x-forwarded-for": "6.6.6.6, 198.51.100.4" })),
    ).toBe("198.51.100.4");
  });

  it("cannot be rotated by a client-supplied leftmost entry", () => {
    const first = getClientIp(req({ "x-forwarded-for": "10.0.0.1, 198.51.100.4" }));
    const second = getClientIp(req({ "x-forwarded-for": "10.0.0.2, 198.51.100.4" }));
    expect(first).toBe(second);
  });

  it("ignores empty hops and blank headers", () => {
    expect(getClientIp(req({ "x-forwarded-for": "198.51.100.4, " }))).toBe(
      "198.51.100.4",
    );
    expect(getClientIp(req({ "x-real-ip": "  ", "x-forwarded-for": " , " }))).toBe(
      "unknown",
    );
  });

  it("falls back to a constant with no proxy headers", () => {
    expect(getClientIp(req({}))).toBe("unknown");
  });
});

describe("getClientIp with TRUSTED_CLIENT_IP_HEADER", () => {
  const req = (headers: Record<string, string>) =>
    new Request("https://x.test/api/invitations/t/peek", { headers });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reads only cf-connecting-ip when that header is trusted", () => {
    vi.stubEnv("TRUSTED_CLIENT_IP_HEADER", "cf-connecting-ip");
    expect(
      getClientIp(
        req({
          "cf-connecting-ip": "203.0.113.9",
          "x-real-ip": "6.6.6.6",
          "x-forwarded-for": "7.7.7.7",
        }),
      ),
    ).toBe("203.0.113.9");
  });

  it("ignores spoofable headers when the trusted one is missing", () => {
    vi.stubEnv("TRUSTED_CLIENT_IP_HEADER", "cf-connecting-ip");
    expect(
      getClientIp(req({ "x-real-ip": "6.6.6.6", "x-forwarded-for": "7.7.7.7" })),
    ).toBe("unknown");
  });

  it("matches the header name case-insensitively", () => {
    vi.stubEnv("TRUSTED_CLIENT_IP_HEADER", " X-Real-IP ");
    expect(
      getClientIp(req({ "x-real-ip": "198.51.100.4", "x-forwarded-for": "7.7.7.7" })),
    ).toBe("198.51.100.4");
  });

  it("takes the rightmost x-forwarded-for hop and skips x-real-ip", () => {
    vi.stubEnv("TRUSTED_CLIENT_IP_HEADER", "x-forwarded-for");
    expect(
      getClientIp(
        req({ "x-real-ip": "6.6.6.6", "x-forwarded-for": "10.0.0.1, 198.51.100.4" }),
      ),
    ).toBe("198.51.100.4");
  });

  it("fails closed to a constant on a malformed header name", () => {
    vi.stubEnv("TRUSTED_CLIENT_IP_HEADER", "x-real-ip, x-forwarded-for");
    expect(getClientIp(req({ "x-real-ip": "198.51.100.4" }))).toBe("unknown");
  });

  it("keeps the default lookup when the setting is blank", () => {
    vi.stubEnv("TRUSTED_CLIENT_IP_HEADER", "  ");
    expect(getClientIp(req({ "x-real-ip": "203.0.113.7" }))).toBe("203.0.113.7");
  });
});
