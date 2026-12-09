import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MOTION_MS,
  cancelMotion,
  playChange,
  prefersReducedMotion,
} from "../motion";

function fakeEl() {
  const cancel = vi.fn();
  return {
    animate: vi.fn(() => ({})),
    getAnimations: vi.fn(() => [{ cancel }]),
    cancel,
  };
}
const withMedia = (reduce: boolean) =>
  vi.stubGlobal("window", {
    matchMedia: () => ({ matches: reduce }),
  });

afterEach(() => vi.unstubAllGlobals());

describe("movimento discreto (#64)", () => {
  it("duração curta dentro de 120–250 ms", () => {
    expect(MOTION_MS).toBeGreaterThanOrEqual(120);
    expect(MOTION_MS + 40).toBeLessThanOrEqual(250);
  });
  it("anima só opacidade/translate (sem layout) e cancela a anterior", () => {
    withMedia(false);
    const el = fakeEl();
    playChange(el as unknown as HTMLElement);
    expect(el.cancel).toHaveBeenCalledOnce();
    const [frames, opts] = el.animate.mock.calls[0] as unknown as [
      Record<string, string>[],
      { duration: number },
    ];
    for (const f of frames)
      expect(Object.keys(f).sort()).toEqual(
        ["opacity", "transform"].filter((k) => k in f).sort(),
      );
    expect(opts.duration).toBe(MOTION_MS);
  });
  it("movimento reduzido: nenhuma animação", () => {
    withMedia(true);
    expect(prefersReducedMotion()).toBe(true);
    const el = fakeEl();
    playChange(el as unknown as HTMLElement);
    expect(el.animate).not.toHaveBeenCalled();
  });
  it("cancelar interrompe qualquer animação em curso e tolera elemento ausente", () => {
    const el = fakeEl();
    cancelMotion(el as unknown as HTMLElement);
    expect(el.cancel).toHaveBeenCalledOnce();
    expect(() => cancelMotion(null)).not.toThrow();
  });
});
