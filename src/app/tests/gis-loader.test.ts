import { beforeEach, describe, expect, it } from "vitest";
import {
  GIS_URL,
  loadGoogleIdentity,
  resetGisLoaderForTests,
  type LoaderEnv,
} from "../gis-loader";

function fakeEnv(ready = false) {
  const state = {
    ready,
    scripts: [] as {
      src: string;
      onload: (() => void) | null;
      onerror: (() => void) | null;
      removed: boolean;
    }[],
    timers: [] as (() => void)[],
  };
  const env: LoaderEnv = {
    isReady: () => state.ready,
    createScript: () => {
      const s = {
        src: "",
        async: false,
        onload: null,
        onerror: null,
        removed: false,
        remove() {
          this.removed = true;
        },
      };
      state.scripts.push(s);
      return s;
    },
    append: () => {},
    setTimeout: (fn) => (state.timers.push(fn), state.timers.length - 1),
    clearTimeout: () => {},
  };
  return { env, state };
}

describe("carregador do GIS", () => {
  beforeEach(resetGisLoaderForTests);

  it("não injeta script se o GIS já está disponível", async () => {
    const { env, state } = fakeEnv(true);
    await loadGoogleIdentity(env);
    expect(state.scripts).toHaveLength(0);
  });

  it("usa só a URL oficial e um único script para chamadas concorrentes", async () => {
    const { env, state } = fakeEnv();
    const a = loadGoogleIdentity(env);
    const b = loadGoogleIdentity(env);
    expect(state.scripts).toHaveLength(1);
    expect(state.scripts[0].src).toBe(GIS_URL);
    state.ready = true;
    state.scripts[0].onload?.();
    await Promise.all([a, b]);
  });

  it("rejeita em erro de rede e permite nova tentativa", async () => {
    const { env, state } = fakeEnv();
    const first = loadGoogleIdentity(env);
    state.scripts[0].onerror?.();
    await expect(first).rejects.toThrow("unavailable");
    expect(state.scripts[0].removed).toBe(true);
    const second = loadGoogleIdentity(env);
    expect(state.scripts).toHaveLength(2);
    state.ready = true;
    state.scripts[1].onload?.();
    await second;
  });

  it("rejeita por timeout e quando o script carrega sem expor window.google", async () => {
    const { env, state } = fakeEnv();
    const slow = loadGoogleIdentity(env);
    state.timers[0]();
    await expect(slow).rejects.toThrow();
    const empty = loadGoogleIdentity(env);
    state.scripts[1].onload?.();
    await expect(empty).rejects.toThrow();
  });
});
