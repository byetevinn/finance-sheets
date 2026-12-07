import { describe, expect, it } from "vitest";
import {
  LOCALE_KEY,
  THEME_KEY,
  isDark,
  loadLocale,
  loadTheme,
  savePreference,
  type PrefStorage,
} from "../../src/shared/lib/preferences";

function memory(initial: Record<string, string> = {}): PrefStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

describe("preferências não sensíveis", () => {
  it("usa padrões (sistema, PT-BR) sem armazenamento ou valores inválidos", () => {
    expect(loadTheme(null)).toBe("system");
    expect(loadLocale(null)).toBe("pt-BR");
    const bad = memory({ [THEME_KEY]: "neon", [LOCALE_KEY]: "fr" });
    expect(loadTheme(bad)).toBe("system");
    expect(loadLocale(bad)).toBe("pt-BR");
  });

  it("persiste e recarrega tema e idioma", () => {
    const s = memory();
    savePreference(s, THEME_KEY, "dark");
    savePreference(s, LOCALE_KEY, "en");
    expect(loadTheme(s)).toBe("dark");
    expect(loadLocale(s)).toBe("en");
    expect(Object.keys(s.data).sort()).toEqual([LOCALE_KEY, THEME_KEY]);
  });

  it("tolera armazenamento que lança erro", () => {
    const broken: PrefStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadTheme(broken)).toBe("system");
    expect(() => savePreference(broken, THEME_KEY, "dark")).not.toThrow();
  });

  it("resolve o tema escuro com preferência do sistema", () => {
    expect(isDark("system", true)).toBe(true);
    expect(isDark("system", false)).toBe(false);
    expect(isDark("light", true)).toBe(false);
    expect(isDark("dark", false)).toBe(true);
  });
});
