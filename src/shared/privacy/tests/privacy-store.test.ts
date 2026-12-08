import { describe, expect, it, vi } from "vitest";
import { memoryStorage } from "../../../../tests/helpers/privacy";
import {
  PERSONAL_KEY,
  PRIVACY_KEY,
  createPrivacyStore,
  readHidden,
  type PrivacyStorage,
} from "../privacy-store";

describe("preferência de privacidade", () => {
  it("sem valor salvo começa visível; chave desconhecida ou lixo oculta", () => {
    expect(readHidden(memoryStorage())).toBe(false);
    expect(readHidden(memoryStorage({ [PRIVACY_KEY]: "1" }))).toBe(true);
    expect(readHidden(memoryStorage({ [PRIVACY_KEY]: "0" }))).toBe(false);
    expect(readHidden(memoryStorage({ [PRIVACY_KEY]: "talvez" }))).toBe(true);
  });

  it("armazenamento indisponível ou com falha de leitura oculta com segurança", () => {
    expect(readHidden(null)).toBe(true);
    const broken: PrivacyStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const store = createPrivacyStore(broken);
    expect(store.getHidden()).toBe(true);
    store.setHidden(false); // falha ao gravar: vale só na memória da sessão
    expect(store.getHidden()).toBe(false);
  });

  it("persiste somente o booleano na chave com namespace", () => {
    const storage = memoryStorage();
    const store = createPrivacyStore(storage);
    store.toggle();
    expect(storage.data).toEqual({ [PRIVACY_KEY]: "1" });
    store.toggle();
    expect(storage.data).toEqual({ [PRIVACY_KEY]: "0" });
  });

  it("notifica assinantes e sincroniza abas pelo evento storage", () => {
    const storage = memoryStorage();
    let handler: ((e: StorageEvent) => void) | undefined;
    const events = {
      addEventListener: (_: "storage", l: (e: StorageEvent) => void) => {
        handler = l;
      },
      removeEventListener: vi.fn(),
    };
    const store = createPrivacyStore(storage, events);
    const listener = vi.fn();
    const off = store.subscribe(listener);
    storage.data[PRIVACY_KEY] = "1"; // outra aba gravou
    handler?.({ key: PRIVACY_KEY } as StorageEvent);
    expect(store.getHidden()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    handler?.({ key: "outra" } as StorageEvent); // ignorado
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    expect(events.removeEventListener).toHaveBeenCalled();
  });

  it("identificação usa chave própria e independente dos valores", () => {
    const storage = memoryStorage();
    const values = createPrivacyStore(storage);
    const personal = createPrivacyStore(storage, null, PERSONAL_KEY);
    personal.toggle();
    expect(values.getHidden()).toBe(false);
    expect(personal.getHidden()).toBe(true);
    expect(storage.data).toEqual({ [PERSONAL_KEY]: "1" });
    expect(readHidden(storage, PERSONAL_KEY)).toBe(true);
    expect(readHidden(null, PERSONAL_KEY)).toBe(true); // falha segura por dimensão
    expect(
      readHidden(memoryStorage({ [PERSONAL_KEY]: "x" }), PERSONAL_KEY),
    ).toBe(true);
  });
});
