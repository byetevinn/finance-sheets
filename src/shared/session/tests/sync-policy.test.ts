import { describe, expect, it } from "vitest";
import { formatSyncTime } from "../../lib/format-sync-time";
import {
  FOCUS_MIN_INTERVAL_MS,
  nextBackoff,
  shouldAutoRefresh,
  type AutoRefreshInput,
} from "../sync-policy";

const base: AutoRefreshInput = {
  now: 10 * FOCUS_MIN_INTERVAL_MS,
  lastSyncedAt: 5 * FOCUS_MIN_INTERVAL_MS,
  lastAttemptAt: -Infinity,
  backoffUntil: 0,
  visible: true,
  online: true,
};

describe("política de atualização", () => {
  it("limite de 5 minutos, visibilidade, rede e nunca sincronizado", () => {
    expect(shouldAutoRefresh(base)).toBe(true);
    expect(
      shouldAutoRefresh({
        ...base,
        lastSyncedAt: base.now - FOCUS_MIN_INTERVAL_MS + 1,
      }),
    ).toBe(false);
    expect(
      shouldAutoRefresh({
        ...base,
        lastSyncedAt: base.now - FOCUS_MIN_INTERVAL_MS,
      }),
    ).toBe(true);
    expect(shouldAutoRefresh({ ...base, visible: false })).toBe(false);
    expect(shouldAutoRefresh({ ...base, online: false })).toBe(false);
    expect(shouldAutoRefresh({ ...base, lastSyncedAt: null })).toBe(false);
    expect(shouldAutoRefresh({ ...base, backoffUntil: base.now + 1 })).toBe(
      false,
    );
    expect(shouldAutoRefresh({ ...base, lastAttemptAt: base.now - 500 })).toBe(
      false,
    );
  });

  it("backoff 30 s dobrando até 10 min", () => {
    expect([1, 2, 3, 4, 5, 6, 20].map(nextBackoff)).toEqual([
      30_000, 60_000, 120_000, 240_000, 480_000, 600_000, 600_000,
    ]);
  });

  it("formata a hora local; outro dia inclui a data no padrão do idioma", () => {
    const at = new Date(2026, 11, 8, 9, 5).getTime();
    expect(
      formatSyncTime(at, "pt-BR", new Date(2026, 11, 8, 23, 0).getTime()),
    ).toBe("09:05");
    expect(
      formatSyncTime(at, "pt-BR", new Date(2026, 11, 9, 1, 0).getTime()),
    ).toBe("08/12/2026 09:05");
    expect(
      formatSyncTime(at, "en", new Date(2026, 11, 9, 1, 0).getTime()),
    ).toBe("2026-12-08 09:05");
  });
});
