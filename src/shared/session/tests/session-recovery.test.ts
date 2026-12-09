import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_KEY } from "../account-preference";
import { RECOVERY_TIMEOUT_MS } from "../session-controller";
import { IDENT, VERIFIED, MemoryStorage, flush, rig } from "./helpers";

const saved = (s: MemoryStorage) => {
  const raw = s.data.get(ACCOUNT_KEY);
  return raw ? JSON.parse(raw) : null;
};
const withPref = (record: object) => {
  const s = new MemoryStorage();
  s.data.set(ACCOUNT_KEY, JSON.stringify(record));
  return s;
};
const REMEMBERED = VERIFIED;

describe("primeiro acesso e lembrança da conta", () => {
  it("só grava a preferência depois de autorizar E ler a planilha", async () => {
    const r = rig();
    let release!: () => void;
    r.source.getSnapshot.mockImplementationOnce(
      () => new Promise((res) => (release = () => res(undefined as never))),
    );
    const done = r.c.connect({ remember: true });
    await flush();
    expect(r.c.getState().phase).toBe("loading");
    expect(saved(r.storage)).toBeNull();
    release();
    await done;
    expect(saved(r.storage)).toEqual(REMEMBERED);
    expect(r.c.getState().account).toEqual({
      label: "p•••@example.com",
      verified: true,
    });
    expect(r.auths[0].calls[0]).toEqual({});
  });

  it("opt-out não grava nada e remove preferência anterior", async () => {
    const r = rig();
    await r.c.connect({ remember: false });
    expect(r.c.getState().phase).toBe("ready");
    expect(r.storage.data.size).toBe(0);
    const r2 = rig(() => "ok", { storage: withPref(REMEMBERED) });
    await r2.c.connect({ remember: false });
    expect(r2.storage.data.size).toBe(0);
    expect(r2.c.getState().account).toBeNull();
  });

  it("cancelamento não grava preferência", async () => {
    const r = rig(() => "cancelled");
    await r.c.connect({ remember: true });
    expect(r.auths[0].calls[0]).toEqual({});
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
      error: null,
    });
    expect(r.storage.data.size).toBe(0);
  });

  it("conta sem acesso (403) limpa dados, não guarda a conta e invalida o token", async () => {
    const r = rig(() => "ok", { storage: withPref(REMEMBERED) });
    r.source.getSnapshot.mockRejectedValueOnce(
      new Error("Sheets request failed (403)"),
    );
    await r.c.connect({ remember: true });
    expect(r.c.getState()).toMatchObject({
      phase: "forbidden",
      snapshot: null,
    });
    expect(r.auths[0].invalidated).toEqual([403]);
    expect(r.storage.data.size).toBe(0);
    expect(r.c.getState().account).toBeNull();
  });

  it("com preferência o botão usa dica + prompt vazio", async () => {
    const r = rig(() => "ok", { storage: withPref(REMEMBERED) });
    await r.c.connect({ remember: true });
    expect(r.auths[0].calls[0]).toEqual({ hint: IDENT.sub, prompt: "" });
  });
});

describe("recuperação controlada ao reabrir", () => {
  it("uma tentativa com prompt none e dica; só fica pronto após token e leitura", async () => {
    const r = rig(() => "ok", { storage: withPref(REMEMBERED) });
    const phases: string[] = [];
    r.c.subscribe(() =>
      phases.push(`${r.c.getState().phase}:${r.c.getState().recovery}`),
    );
    r.c.bootstrap();
    r.c.bootstrap(); // StrictMode: sem segunda tentativa
    await flush();
    expect(r.auths).toHaveLength(1);
    expect(r.auths[0].calls).toEqual([{ hint: IDENT.sub, prompt: "none" }]);
    expect(phases[0]).toBe("authorizing:trying");
    expect(phases).not.toContain("ready:trying");
    expect(r.c.getState()).toMatchObject({ phase: "ready", recovery: "idle" });
    expect(saved(r.storage)).toEqual(REMEMBERED);
  });

  it.each(["interaction-required", "unknown", "unavailable"] as const)(
    "falha (%s) → fallback imediato, sem laço e preferência intacta",
    async (reason) => {
      const r = rig(() => reason, { storage: withPref(REMEMBERED) });
      r.c.bootstrap();
      await flush();
      expect(r.c.getState()).toMatchObject({
        phase: "signed-out",
        recovery: "failed",
        notice: null,
        snapshot: null,
      });
      expect(r.auths).toHaveLength(1);
      expect(saved(r.storage)).toEqual(REMEMBERED);
    },
  );

  it("popup bloqueado: migra noAuto, orienta e permite nova tentativa", async () => {
    const storage = withPref({ ...REMEMBERED, noAuto: true });
    const r = rig(() => "popup-blocked", { storage });
    r.c.bootstrap();
    await flush();
    expect(r.c.getState()).toMatchObject({
      recovery: "failed",
      notice: "popupBlocked",
    });
    expect(saved(storage)).toEqual(REMEMBERED);
    const again = rig(() => "ok", { storage });
    again.c.bootstrap();
    await flush();
    expect(again.auths).toHaveLength(1);
    expect(again.c.getState()).toMatchObject({ phase: "ready", notice: null });
    expect(saved(storage)).toEqual(REMEMBERED);
  });

  it("popup bloqueado também é identificado na tentativa por gesto", async () => {
    const r = rig(() => "popup-blocked", { storage: withPref(REMEMBERED) });
    await r.c.connect();
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      notice: "popupBlocked",
    });
    expect(saved(r.storage)).toEqual(REMEMBERED);
  });

  it("nova tentativa explícita mantém conta e não inicia autorizações concorrentes", async () => {
    let blocked = true;
    const r = rig(() => (blocked ? "popup-blocked" : "ok"), {
      storage: withPref(REMEMBERED),
    });
    r.c.bootstrap();
    await flush();
    blocked = false;
    await Promise.all([
      r.c.connect({ recover: true }),
      r.c.connect({ recover: true }),
    ]);
    expect(r.auths).toHaveLength(2);
    expect(r.c.getState()).toMatchObject({ phase: "ready", notice: null });
    expect(saved(r.storage)).toEqual(REMEMBERED);
  });

  it("recuperação com 403 limpa dados e esquece a conta rejeitada", async () => {
    const r = rig(() => "ok", { storage: withPref(REMEMBERED) });
    r.source.getSnapshot.mockRejectedValueOnce(new Error("403"));
    r.c.bootstrap();
    await flush();
    expect(r.c.getState()).toMatchObject({
      phase: "forbidden",
      snapshot: null,
    });
    expect(r.storage.data.size).toBe(0);
  });

  it("sem preferência, após Sair ou com storage vazio: nenhuma tentativa", async () => {
    for (const storage of [
      new MemoryStorage(),
      withPref({ v: 2, kind: "signedOut" }),
    ]) {
      const r = rig(() => "ok", { storage });
      r.c.bootstrap();
      await flush();
      expect(r.auths).toHaveLength(0);
      expect(r.c.getState().phase).toBe("idle");
    }
  });

  describe("tempo limite", () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());
    it("tentativa que não responde cai no fallback e ignora resposta tardia", async () => {
      const r = rig(() => "hang", { storage: withPref(REMEMBERED) });
      r.c.bootstrap();
      await vi.advanceTimersByTimeAsync(RECOVERY_TIMEOUT_MS + 1);
      expect(r.c.getState()).toMatchObject({
        phase: "signed-out",
        recovery: "failed",
      });
      expect(r.auths[0].signOuts).toEqual([{ revoke: false }]);
      expect(r.auths).toHaveLength(1);
    });
  });

  it("expiração do token: limpa dados e tenta uma recuperação; oculta, não tenta", async () => {
    const r = rig(() => "ok", { storage: withPref(REMEMBERED) });
    await r.c.connect();
    r.auths[0].emit({ status: "expired" });
    expect(r.c.getState().snapshot).toBeNull();
    await flush();
    expect(r.auths).toHaveLength(2);
    expect(r.auths[1].calls[0]).toEqual({ hint: IDENT.sub, prompt: "none" });
    expect(r.c.getState().phase).toBe("ready");

    const hidden = rig(() => "ok", { storage: withPref(REMEMBERED) });
    await hidden.c.connect();
    hidden.env.visible = false;
    hidden.auths[0].emit({ status: "expired" });
    await flush();
    expect(hidden.auths).toHaveLength(1);
    expect(hidden.c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
    });
  });
});
