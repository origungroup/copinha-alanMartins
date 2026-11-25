import { describe, expect, it } from "vitest";
import { consumeRateLimits, MemoryRateLimitStore } from "@/server/services/rate-limit";

const rule = { limit: 3, windowMs: 60_000 };
const t0 = new Date("2026-11-25T12:00:00.000Z");
const at = (ms: number) => new Date(t0.getTime() + ms);

describe("consumeRateLimits", () => {
  it("permite até o limite e bloqueia a partir da tentativa seguinte", async () => {
    const store = new MemoryRateLimitStore();
    for (let i = 0; i < 3; i++) {
      expect((await consumeRateLimits(store, [{ key: "cpf:a", rule }], at(i * 1000))).allowed).toBe(true);
    }
    const blocked = await consumeRateLimits(store, [{ key: "cpf:a", rule }], at(10_000));
    expect(blocked).toEqual({ allowed: false, retryAfterSeconds: 50 });
  });

  it("libera novamente quando a janela expira", async () => {
    const store = new MemoryRateLimitStore();
    for (let i = 0; i < 4; i++) await consumeRateLimits(store, [{ key: "k", rule }], t0);
    expect((await consumeRateLimits(store, [{ key: "k", rule }], at(60_000))).allowed).toBe(true);
  });

  it("chaves diferentes têm contadores independentes", async () => {
    const store = new MemoryRateLimitStore();
    for (let i = 0; i < 4; i++) await consumeRateLimits(store, [{ key: "a", rule }], t0);
    expect((await consumeRateLimits(store, [{ key: "b", rule }], t0)).allowed).toBe(true);
  });

  it("bloqueia se qualquer uma das chaves exceder o limite", async () => {
    const store = new MemoryRateLimitStore();
    const ipRule = { limit: 1, windowMs: 60_000 };
    await consumeRateLimits(store, [{ key: "ip", rule: ipRule }], t0);
    const result = await consumeRateLimits(
      store,
      [
        { key: "cpf:novo", rule },
        { key: "ip", rule: ipRule },
      ],
      t0,
    );
    expect(result.allowed).toBe(false);
  });
});
