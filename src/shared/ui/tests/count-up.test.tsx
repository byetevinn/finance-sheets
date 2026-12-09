import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PrivacyProvider } from "../../privacy/privacy-context";
import { createPrivacyStore } from "../../privacy/privacy-store";
import {
  COUNT_UP_MS,
  countUpValue,
  runCountUp,
  shouldCountUp,
} from "../count-up";
import { CurrencyText } from "../CurrencyText";
import { LoadingState } from "../LoadingState";
import { MetricCard } from "../MetricCard";
import { playSelected, revealOnOpen, watchSelection } from "../motion";

const media = (reduce: boolean) =>
  vi.stubGlobal("window", { matchMedia: () => ({ matches: reduce }) });
afterEach(() => vi.unstubAllGlobals());

describe("count-up de KPI (#64)", () => {
  it("duração discreta e valor final exato em centavos inteiros", () => {
    expect(COUNT_UP_MS).toBeLessThanOrEqual(400);
    for (const [a, b] of [
      [0, 123_456],
      [999_999_99, 1],
      [-5_000, 7_777],
      [10, 11],
    ]) {
      expect(countUpValue(a, b, 1)).toBe(b);
      expect(countUpValue(a, b, 5)).toBe(b);
      expect(countUpValue(a, b, 0)).toBe(a);
      for (let t = 0; t <= 1; t += 0.05) {
        const v = countUpValue(a, b, t);
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(Math.min(a, b));
        expect(v).toBeLessThanOrEqual(Math.max(a, b));
      }
    }
  });

  it("só anima mudança real entre números provados, nunca na montagem", () => {
    media(false);
    vi.stubGlobal("requestAnimationFrame", () => 0);
    expect(shouldCountUp(undefined, 100)).toBe(false); // montagem
    expect(shouldCountUp(100, 100)).toBe(false); // rerender sem mudança
    expect(shouldCountUp(null, 100)).toBe(false); // desconhecido não vira zero
    expect(shouldCountUp(100, null)).toBe(false);
    expect(shouldCountUp(100, 250)).toBe(true);
  });

  it("movimento reduzido: sem count-up", () => {
    media(true);
    vi.stubGlobal("requestAnimationFrame", () => 0);
    expect(shouldCountUp(100, 250)).toBe(false);
  });

  it("repouso renderiza só o valor final exato, uma vez, sem sobreposição", () => {
    const html = renderToString(
      <PrivacyProvider
        store={createPrivacyStore({ getItem: () => null, setItem: () => {} })}
      >
        <MetricCard
          label="Total"
          value={<CurrencyText cents={123_456} locale="pt-BR" />}
        />
      </PrivacyProvider>,
    );
    expect(html.match(/1\.234,56/g)).toHaveLength(1);
    expect(html).not.toContain("transparent");
  });

  it("valores ocultos nunca expõem dígitos nem quadros", () => {
    const html = renderToString(
      <PrivacyProvider store={createPrivacyStore(null)}>
        <MetricCard
          label="Total"
          value={<CurrencyText cents={123_456} locale="pt-BR" />}
        />
      </PrivacyProvider>,
    );
    expect(html).not.toMatch(/1\.234|123456/);
    expect(html).toContain("R$ •••••");
  });

  it("overlay imperativo: decorativo, mostra quadros inteiros e remove todo rastro ao cancelar", () => {
    media(false);
    const frames: ((n: number) => void)[] = [];
    vi.stubGlobal("requestAnimationFrame", (f: (n: number) => void) => {
      frames.push(f);
      return frames.length;
    });
    const cancelled = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancelled);
    vi.stubGlobal("performance", { now: () => 0 });
    const overlay = {
      textContent: "",
      style: { cssText: "" },
      attrs: {} as Record<string, string>,
      setAttribute(k: string, v: string) {
        this.attrs[k] = v;
      },
      remove: vi.fn(),
    };
    vi.stubGlobal("document", { createElement: () => overlay });
    const parent = { appendChild: vi.fn() };
    const inner = { style: { color: "" }, parentElement: parent };
    const fmt = (c: number) => `v${c}`;
    const stop = runCountUp(inner as never, 100, 900, fmt);
    expect(overlay.attrs["aria-hidden"]).toBe("true");
    expect(overlay.style.cssText).toContain("position:absolute");
    expect(inner.style.color).toBe("transparent"); // texto final exato segue no DOM
    expect(overlay.textContent).toBe("v100");
    frames[0]!(COUNT_UP_MS / 2);
    expect(overlay.textContent).toMatch(/^v\d+$/);
    expect(overlay.remove).not.toHaveBeenCalled();
    frames[1]!(COUNT_UP_MS); // fim: nenhum quadro intermediário sobra
    expect(overlay.remove).toHaveBeenCalledOnce();
    expect(inner.style.color).toBe("");
    stop(); // cancelar (ocultar/logout/desmontar) é idempotente
    expect(cancelled).toHaveBeenCalled();
  });
});

function fakeEl(open = true) {
  return {
    open,
    animate: vi.fn(() => ({})),
    getAnimations: vi.fn(() => []),
    lastElementChild: null as unknown,
  };
}

describe("expansão, seleção e esqueleto (#64)", () => {
  it("abrir <details> anima só o conteúdo (opacidade/translate); fechar não anima", () => {
    media(false);
    const content = fakeEl();
    const d = { ...fakeEl(true), lastElementChild: content };
    revealOnOpen({ currentTarget: d } as never);
    expect(content.animate).toHaveBeenCalledOnce();
    const frames = (content.animate.mock.calls[0] as unknown[])[0] as Record<
      string,
      string
    >[];
    for (const f of frames)
      for (const k of Object.keys(f))
        expect(["opacity", "transform"]).toContain(k);
    const closed = { ...fakeEl(false), lastElementChild: fakeEl() };
    revealOnOpen({ currentTarget: closed } as never);
    expect(closed.lastElementChild.animate).not.toHaveBeenCalled();
  });

  it("seleção usa só opacidade/escala e respeita movimento reduzido", () => {
    media(false);
    const el = fakeEl();
    playSelected(el as never);
    const frames = (el.animate.mock.calls[0] as unknown[])[0] as Record<
      string,
      string
    >[];
    for (const f of frames)
      for (const k of Object.keys(f))
        expect(["opacity", "transform"]).toContain(k);
    media(true);
    const quiet = fakeEl();
    playSelected(quiet as never);
    expect(quiet.animate).not.toHaveBeenCalled();
  });

  it("observador reage só à virada false→true (nunca à montagem) e desconecta", () => {
    media(false);
    let cb: (r: unknown[]) => void = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal(
      "MutationObserver",
      class {
        constructor(f: (r: unknown[]) => void) {
          cb = f;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const el = {
      ...fakeEl(),
      attrs: { "aria-pressed": "true" } as Record<string, string>,
      getAttribute(n: string) {
        return this.attrs[n] ?? null;
      },
    };
    const stop = watchSelection({} as HTMLElement);
    cb([{ target: el, attributeName: "aria-pressed", oldValue: "true" }]);
    expect(el.animate).not.toHaveBeenCalled();
    cb([{ target: el, attributeName: "aria-pressed", oldValue: "false" }]);
    expect(el.animate).toHaveBeenCalledOnce();
    stop();
    expect(disconnect).toHaveBeenCalled();
  });

  it("estado de carregamento mantém status acessível e esqueleto decorativo", () => {
    const html = renderToString(<LoadingState label="Carregando" />);
    expect(html).toContain('role="status"');
    expect(html).toContain("Carregando");
    expect(html).toMatch(/aria-hidden="true" class="grid gap-3"/);
    const css = readFileSync("src/styles/tokens.css", "utf8");
    expect(css).toMatch(
      /prefers-reduced-motion[\s\S]*\.fs-skeleton\s*{\s*animation: none/,
    );
    expect(css).toMatch(/@keyframes fs-skeleton-pulse\s*{\s*50%\s*{\s*opacity/);
  });
});
