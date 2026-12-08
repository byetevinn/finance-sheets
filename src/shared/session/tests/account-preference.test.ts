import { describe, expect, it } from "vitest";
import {
  ACCOUNT_KEY,
  createAccountStore,
  maskEmail,
  normalizeHint,
  parseRecord,
} from "../account-preference";
import { HINT, MemoryStorage } from "./helpers";

describe("preferência de conta", () => {
  it("valida o formato do e-mail da dica", () => {
    expect(normalizeHint(` ${HINT} `)).toBe(HINT);
    for (const bad of ["", "abc", "a@b", "a b@c.com", "<x>@c.com", null])
      expect(normalizeHint(bad)).toBeNull();
    expect(normalizeHint(`${"a".repeat(300)}@example.com`)).toBeNull();
  });

  it("migra registros v1 e valida registros v2", () => {
    expect(parseRecord('{"v":1,"kind":"remember"}')).toEqual({
      v: 2,
      kind: "remember",
    });
    expect(
      parseRecord(
        `{"v":1,"kind":"remember","hint":"${HINT}","noAuto":true,"token":"x"}`,
      ),
    ).toEqual({
      v: 2,
      kind: "remember",
      legacyHint: HINT,
      noAuto: true,
    });
    expect(parseRecord('{"v":1,"kind":"signedOut"}')).toEqual({
      v: 2,
      kind: "signedOut",
    });
    for (const bad of [
      "x",
      "[]",
      "null",
      '{"v":1,"kind":"x"}',
      '{"v":1,"kind":"remember","hint":"nao-e-email"}',
      "{".repeat(700),
    ])
      expect(parseRecord(bad)).toBeNull();
  });

  it("grava, lê e esquece; registro corrompido é removido", () => {
    const storage = new MemoryStorage();
    const store = createAccountStore(storage);
    store.write({
      v: 2,
      kind: "remember",
      sub: "sub-111",
      label: "p•••@example.com",
    });
    expect(store.read()).toEqual({
      v: 2,
      kind: "remember",
      sub: "sub-111",
      label: "p•••@example.com",
    });
    storage.data.set(ACCOUNT_KEY, "lixo{");
    expect(store.read()).toBeNull();
    expect(storage.data.has(ACCOUNT_KEY)).toBe(false);
    store.write({ v: 2, kind: "signedOut" });
    store.clear();
    expect(store.read()).toBeNull();
  });

  it("storage bloqueado: funciona só em memória, sem lançar", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    const store = createAccountStore(blocked);
    expect(store.read()).toBeNull();
    store.write({ v: 2, kind: "remember" });
    expect(store.read()).toEqual({ v: 2, kind: "remember" });
    store.clear();
    expect(store.read()).toBeNull();
    expect(createAccountStore(null).read()).toBeNull();
  });

  it("não persiste nada além da preferência (sem token, dados ou conta derivada)", () => {
    const storage = new MemoryStorage();
    createAccountStore(storage).write({
      v: 2,
      kind: "remember",
      sub: "sub-111",
      label: "p•••@example.com",
    });
    expect([...storage.data.keys()]).toEqual([ACCOUNT_KEY]);
    expect(storage.data.get(ACCOUNT_KEY)).not.toMatch(
      /token|access|saldo|planilha/i,
    );
  });

  it("notifica mudanças de outras abas e valida o valor recebido", () => {
    const handlers = new Set<(e: Event) => void>();
    const events = {
      addEventListener: (_: string, h: EventListenerOrEventListenerObject) =>
        handlers.add(h as (e: Event) => void),
      removeEventListener: (_: string, h: EventListenerOrEventListenerObject) =>
        handlers.delete(h as (e: Event) => void),
    };
    const store = createAccountStore(new MemoryStorage(), events);
    const seen: unknown[] = [];
    const off = store.subscribe((r) => seen.push(r));
    const fire = (key: string | null, newValue: string | null) =>
      handlers.forEach((h) => h({ key, newValue } as unknown as Event));
    fire(ACCOUNT_KEY, '{"v":1,"kind":"signedOut"}');
    fire("outra.chave", "x");
    fire(ACCOUNT_KEY, "lixo");
    fire(null, null);
    expect(seen).toEqual([{ v: 2, kind: "signedOut" }, null, null]);
    off();
    expect(handlers.size).toBe(0);
  });

  it("mascara o e-mail", () => {
    expect(maskEmail(HINT)).toBe("p•••@example.com");
    expect(maskEmail("sem-arroba")).toBe("•••");
  });
});
