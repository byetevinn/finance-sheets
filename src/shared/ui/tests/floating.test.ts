import { describe, expect, it } from "vitest";
import { computePlacement } from "../use-floating";

const VP = { width: 320, height: 640 };
const trig = (left: number, top: number, s = 44) => ({
  left,
  right: left + s,
  top,
  bottom: top + s,
});

describe("posicionamento adaptativo de tooltip/popover", () => {
  it("centraliza no gatilho quando há espaço e abre abaixo", () => {
    const p = computePlacement(
      trig(138, 100),
      { width: 100, height: 40 },
      VP,
      288,
    );
    expect(p.left).toBe(160 - 50);
    expect(p.top).toBe(144 + 6);
  });
  it("desloca para dentro nas bordas esquerda e direita (320px)", () => {
    const l = computePlacement(
      trig(0, 100),
      { width: 288, height: 40 },
      VP,
      288,
    );
    expect(l.left).toBe(8);
    const r = computePlacement(
      trig(276, 100),
      { width: 288, height: 40 },
      VP,
      288,
    );
    expect(r.left + 288).toBe(VP.width - 8);
  });
  it("limita a largura ao viewport (zoom/320px)", () => {
    const p = computePlacement(
      trig(100, 100),
      { width: 400, height: 40 },
      { width: 200, height: 640 },
      288,
    );
    expect(p.maxWidth).toBe(184);
    expect(p.left).toBeGreaterThanOrEqual(8);
  });
  it("inverte para cima perto da borda inferior", () => {
    const p = computePlacement(
      trig(100, 590),
      { width: 200, height: 80 },
      VP,
      288,
    );
    expect(p.top).toBe(590 - 6 - 80);
  });
  it("conteúdo longo: limita a altura ao maior lado e nunca sai da tela", () => {
    const p = computePlacement(
      trig(100, 300),
      { width: 288, height: 900 },
      VP,
      288,
    );
    expect(p.maxHeight).toBeLessThanOrEqual(640);
    expect(p.top).toBeGreaterThanOrEqual(8 - 1);
    expect(p.top + Math.min(900, p.maxHeight)).toBeLessThanOrEqual(VP.height);
  });
});
