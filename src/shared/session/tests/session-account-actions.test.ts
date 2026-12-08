import { describe, expect, it } from "vitest";
import { ACCOUNT_KEY } from "../account-preference";
import { VERIFIED, MemoryStorage, flush, rig } from "./helpers";

const REMEMBERED = VERIFIED;
const withPref = (record: object) => {
  const s = new MemoryStorage();
  s.data.set(ACCOUNT_KEY, JSON.stringify(record));
  return s;
};
const saved = (s: MemoryStorage) => {
  const raw = s.data.get(ACCOUNT_KEY);
  return raw ? JSON.parse(raw) : null;
};

/** Fake `window` events so a second "tab" can write to the same storage. */
function tabs() {
  const handlers = new Set<(e: Event) => void>();
  const events = {
    addEventListener: (_: string, h: EventListenerOrEventListenerObject) =>
      handlers.add(h as (e: Event) => void),
    removeEventListener: (_: string, h: EventListenerOrEventListenerObject) =>
      handlers.delete(h as (e: Event) => void),
  };
  const storage = withPref(REMEMBERED);
  const fire = (newValue: string | null) =>
    handlers.forEach((h) =>
      h({ key: ACCOUNT_KEY, newValue } as unknown as Event),
    );
  return { events, storage, fire };
}

describe("trocar conta", () => {
  it("limpa dados e preferência antiga, abre o seletor sem dica e sem revogar a conta anterior", async () => {
    const r = rig(() => "ok", { storage: withPref(REMEMBERED) });
    await r.c.connect();
    await r.c.switchAccount(true);
    expect(r.auths[0].signOuts).toEqual([{ revoke: false }]);
    expect(r.auths[1].calls).toEqual([{ prompt: "select_account" }]);
    expect(r.c.getState().phase).toBe("ready");
    expect(saved(r.storage)).toEqual(VERIFIED); // identidade da nova conta, sem a antiga
  });

  it("cancelar a troca volta ao login: sem dados antigos e sem preferência antiga", async () => {
    let n = 0;
    const r = rig(() => (++n === 2 ? "cancelled" : "ok"), {
      storage: withPref(REMEMBERED),
    });
    await r.c.connect();
    await r.c.switchAccount();
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
      error: null,
      account: null,
    });
    expect(saved(r.storage)).toEqual({ v: 2, kind: "signedOut" });
    await r.c.connect({ remember: true }); // caminho de retorno por gesto
    expect(r.c.getState().phase).toBe("ready");
  });

  it("a nova conta sem acesso (403) não vira preferida", async () => {
    const r = rig(() => "ok", { storage: withPref(REMEMBERED) });
    await r.c.connect();
    r.source.getSnapshot.mockRejectedValueOnce(
      new Error("Sheets request failed (403)"),
    );
    await r.c.switchAccount();
    expect(r.c.getState()).toMatchObject({
      phase: "forbidden",
      snapshot: null,
    });
    expect(saved(r.storage)).toEqual({ v: 2, kind: "signedOut" }); // só a marca, sem a conta rejeitada
  });

  it("resposta tardia da sessão anterior não restaura dados", async () => {
    const r = rig(() => "ok");
    let late!: () => void;
    r.source.getSnapshot.mockImplementationOnce(
      () => new Promise((res) => (late = () => res({ stale: true } as never))),
    );
    const first = r.c.connect({ remember: true });
    await flush();
    r.c.signOut();
    late();
    await first;
    expect(r.c.getState()).toMatchObject({ phase: "signed-out" });
    expect(r.c.getState().snapshot).toBeNull();
    expect(saved(r.storage)).toEqual({ v: 2, kind: "signedOut" });
  });

  it("autorização tardia de uma troca cancelada é ignorada", async () => {
    let n = 0;
    const r = rig(() => (++n === 2 ? "hang" : "ok"));
    await r.c.connect();
    void r.c.switchAccount(); // segunda autorização fica pendente
    await flush();
    r.c.signOut();
    await flush();
    expect(r.c.getState().phase).toBe("signed-out");
    expect(r.c.getState().snapshot).toBeNull();
  });
});

describe("esquecer e sair", () => {
  it("esquecer remove só a preferência: a sessão em memória continua e nada é revogado", async () => {
    const r = rig(() => "ok", { storage: withPref(REMEMBERED) });
    await r.c.connect();
    r.c.forgetAccount();
    expect(r.storage.data.size).toBe(0);
    expect(r.c.getState()).toMatchObject({ phase: "ready", account: null });
    expect(r.auths[0].signOuts).toEqual([]);
  });

  it("sair revoga, limpa dados e dica e impede reentrada automática após recarregar", async () => {
    const storage = withPref(REMEMBERED);
    const r = rig(() => "ok", { storage });
    await r.c.connect();
    r.c.signOut();
    expect(r.auths[0].signOuts).toEqual([undefined]); // revogação padrão preservada
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
    });
    expect(saved(storage)).toEqual({ v: 2, kind: "signedOut" });
    expect(JSON.stringify([...storage.data.values()])).not.toContain(
      "example.com",
    );
    const reload = rig(() => "ok", { storage });
    reload.c.bootstrap();
    await flush();
    expect(reload.auths).toHaveLength(0);
  });

  it("login explícito depois de sair remove a marca e, com opt-out, não lembra", async () => {
    const r = rig(() => "ok", {
      storage: withPref({ v: 2, kind: "signedOut" }),
    });
    await r.c.connect({ remember: false });
    expect(r.storage.data.size).toBe(0);
    const r2 = rig(() => "ok", {
      storage: withPref({ v: 2, kind: "signedOut" }),
    });
    await r2.c.connect();
    expect(r2.storage.data.size).toBe(0);
  });

  it("demonstração é independente: não lê nem grava a preferência", async () => {
    const storage = withPref(REMEMBERED);
    const r = rig(() => "ok", { storage });
    r.c.startDemo();
    r.c.signOut();
    expect(saved(storage)).toEqual(REMEMBERED);
    expect(r.auths).toHaveLength(0);
  });
});

describe("várias abas", () => {
  it("sair em outra aba protege esta aba sem transmitir token ou dados", async () => {
    const t = tabs();
    const r = rig(() => "ok", { storage: t.storage, events: t.events });
    await r.c.connect();
    t.fire(JSON.stringify({ v: 2, kind: "signedOut" }));
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
    });
    expect(r.auths[0].signOuts).toEqual([{ revoke: false }]);
    expect(saved(t.storage)).toEqual(REMEMBERED); // esta aba não escreveu nada
  });

  it("esquecer em outra aba só atualiza a lembrança; a sessão continua", async () => {
    const t = tabs();
    const r = rig(() => "ok", { storage: t.storage, events: t.events });
    await r.c.connect();
    t.fire(null);
    expect(r.c.getState()).toMatchObject({ phase: "ready", account: null });
  });
});
