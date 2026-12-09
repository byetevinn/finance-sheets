import { describe, expect, it, vi } from "vitest";
import { ACCOUNT_KEY } from "../account-preference";
import { IDENT, MemoryStorage, VERIFIED, flush, rig } from "./helpers";

function storageWith(value: object) {
  const storage = new MemoryStorage();
  storage.data.set(ACCOUNT_KEY, JSON.stringify(value));
  return storage;
}

describe("identidade da sessão", () => {
  it("impede leitura e preserva preferência quando a conta diverge", async () => {
    const r = rig(() => "ok", { storage: storageWith(VERIFIED) });
    r.ident.value = { ...IDENT, sub: "outro-sub" };
    await r.c.connect({ remember: true });
    expect(r.source.getSnapshot).not.toHaveBeenCalled();
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
      notice: "accountMismatch",
    });
    expect(JSON.parse(r.storage.data.get(ACCOUNT_KEY)!)).toEqual(VERIFIED);
  });
  it("identidade indisponível não lembra conta e recuperação exige gesto", async () => {
    const first = rig();
    first.ident.value = null;
    await first.c.connect({ remember: true });
    expect(first.c.getState()).toMatchObject({
      phase: "ready",
      notice: "identityUnavailable",
      account: null,
    });
    expect(first.storage.data.size).toBe(0);
    const recovery = rig(() => "ok", { storage: storageWith(VERIFIED) });
    recovery.ident.value = null;
    recovery.c.bootstrap();
    await flush();
    expect(recovery.source.getSnapshot).not.toHaveBeenCalled();
    expect(recovery.c.getState()).toMatchObject({
      phase: "signed-out",
      recovery: "failed",
    });
  });
  it.each([VERIFIED, { v: 1, kind: "remember", hint: IDENT.email }])(
    "bloqueia continuidade manual sem identidade mesmo com opt-out",
    async (saved) => {
      for (const remember of [true, false]) {
        const r = rig(() => "ok", { storage: storageWith(saved) });
        r.ident.value = null;
        await r.c.connect({ remember });
        expect(r.source.getSnapshot).not.toHaveBeenCalled();
        expect(r.c.getState()).toMatchObject({
          phase: "signed-out",
          snapshot: null,
          notice: "identityRequired",
        });
        expect(JSON.parse(r.storage.data.get(ACCOUNT_KEY)!)).toEqual(saved);
      }
    },
  );
  it("bloqueia registro legado sem identificador mesmo com identidade recebida", async () => {
    const r = rig(() => "ok", {
      storage: storageWith({ v: 1, kind: "remember" }),
    });
    await r.c.connect();
    expect(r.source.getSnapshot).not.toHaveBeenCalled();
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      notice: "identityRequired",
    });
  });
  it("preserva preferência no fallback e remove somente após opt-out explícito", async () => {
    const r = rig(() => "ok", { storage: storageWith(VERIFIED) });
    await r.c.connect();
    expect(JSON.parse(r.storage.data.get(ACCOUNT_KEY)!)).toEqual(VERIFIED);
    await r.c.connect({ remember: false });
    expect(r.storage.data.size).toBe(0);
  });
  it("avisa sobre identidade indisponível mesmo sem opt-in", async () => {
    const r = rig();
    r.ident.value = null;
    await r.c.connect({ remember: false });
    expect(r.c.getState()).toMatchObject({
      phase: "ready",
      notice: "identityUnavailable",
    });
  });
  it("sanitiza diagnóstico da leitura", async () => {
    const r = rig();
    r.source.getSnapshot.mockRejectedValueOnce(
      new Error("valor privado sintético"),
    );
    await r.c.connect();
    expect(r.c.getState()).toMatchObject({ phase: "error", error: "unknown" });
  });
  it("troca explícita sem opt-in não lembra identidade", async () => {
    const r = rig(() => "ok", { storage: storageWith(VERIFIED) });
    await r.c.switchAccount(false);
    expect(r.c.getState()).toMatchObject({ phase: "ready", account: null });
    expect(r.storage.data.size).toBe(0);
  });
  it("ignora identidade tardia após sair", async () => {
    const r = rig(() => "ok", { storage: storageWith(VERIFIED) });
    let release!: (value: typeof IDENT) => void;
    const pending = r.c.connect();
    r.auths[0].identityOf = () =>
      new Promise((resolve) => {
        release = resolve;
      });
    await Promise.resolve();
    await Promise.resolve();
    r.c.signOut();
    release(IDENT);
    await pending;
    expect(r.source.getSnapshot).not.toHaveBeenCalled();
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
    });
  });
  it("migra dica legada somente após conferência da identidade e leitura", async () => {
    const r = rig(() => "ok", {
      storage: storageWith({ v: 1, kind: "remember", hint: IDENT.email }),
    });
    r.c.bootstrap();
    await flush();
    expect(JSON.parse(r.storage.data.get(ACCOUNT_KEY)!)).toEqual(VERIFIED);
  });
  it("não interrompe Sheets lento após autorização rápida", async () => {
    vi.useFakeTimers();
    try {
      const r = rig(() => "ok", { storage: storageWith(VERIFIED) });
      let complete!: () => void;
      r.source.getSnapshot.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            complete = () => resolve(undefined as never);
          }),
      );
      r.c.bootstrap();
      await vi.advanceTimersByTimeAsync(6_000);
      expect(r.c.getState().phase).toBe("loading");
      complete();
      await vi.advanceTimersByTimeAsync(0);
      expect(r.c.getState().phase).toBe("ready");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("e-mail verificado em memória (#88)", () => {
  it("expõe o e-mail completo só com a sessão pronta e o limpa ao sair, trocar conta e expirar", async () => {
    const r = rig();
    await r.c.connect({ remember: true });
    expect(r.c.getState()).toMatchObject({
      phase: "ready",
      identityEmail: IDENT.email,
    });
    // O e-mail integral nunca é gravado: só o rótulo mascarado.
    expect([...r.storage.data.values()].join("")).not.toContain(IDENT.email);
    await r.c.signOut();
    expect(r.c.getState().identityEmail).toBeNull();
    await r.c.connect({ remember: false });
    expect(r.c.getState().identityEmail).toBe(IDENT.email);
    void r.c.switchAccount();
    expect(r.c.getState()).toMatchObject({
      snapshot: null,
      identityEmail: null,
    });
  });
  it("sem identidade verificada não há e-mail, e a divergência de conta não o expõe", async () => {
    const none = rig();
    none.ident.value = null;
    await none.c.connect({ remember: true });
    expect(none.c.getState().identityEmail).toBeNull();
    const other = rig(() => "ok", { storage: storageWith(VERIFIED) });
    other.ident.value = { ...IDENT, sub: "outro-sub" };
    await other.c.connect({ remember: true });
    expect(other.c.getState().identityEmail).toBeNull();
  });
});
