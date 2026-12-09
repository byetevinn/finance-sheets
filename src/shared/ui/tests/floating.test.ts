import { describe, expect, it } from "vitest";
import { computePlacement, samePlacement } from "../use-floating";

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
  it("viewport visual deslocada (pinch zoom): posiciona e limita dentro da área visível", () => {
    // 2×: área visível 195×350 a partir de (179, 350) nas coordenadas do layout.
    const visible = { width: 195, height: 350, left: 179, top: 350 };
    const p = computePlacement(
      trig(330, 503),
      { width: 288, height: 60 },
      visible,
      288,
    );
    expect(p.maxWidth).toBe(195 - 16);
    expect(p.left).toBeGreaterThanOrEqual(179 + 8);
    expect(p.left + Math.min(288, p.maxWidth)).toBeLessThanOrEqual(
      179 + 195 - 8,
    );
    expect(p.top).toBeGreaterThanOrEqual(350);
    expect(p.top + 60).toBeLessThanOrEqual(350 + 350);
  });
  it("inverte para cima usando a borda inferior da área visível, não a do layout", () => {
    const visible = { width: 195, height: 350, left: 0, top: 350 };
    // gatilho a 20 px do fim da área visível (y = 700): só cabe acima
    const p = computePlacement(
      trig(50, 656),
      { width: 150, height: 80 },
      visible,
      288,
    );
    expect(p.top).toBe(656 - 6 - 80);
  });
});

describe("alinhamento de dropdown (#61)", () => {
  it("align start alinha a borda esquerda ao gatilho e prende na viewport", () => {
    const wide = { left: 100, right: 200, top: 100, bottom: 144 };
    expect(
      computePlacement(wide, { width: 150, height: 80 }, VP, 288, "start").left,
    ).toBe(100);
    const edge = { left: 250, right: 310, top: 100, bottom: 144 };
    expect(
      computePlacement(edge, { width: 200, height: 80 }, VP, 288, "start").left,
    ).toBe(320 - 8 - 200);
  });
  it("abre acima quando não há espaço abaixo", () => {
    const low = { left: 20, right: 120, top: 560, bottom: 604 };
    const p = computePlacement(
      low,
      { width: 120, height: 300 },
      VP,
      288,
      "start",
    );
    expect(p.top).toBeLessThan(560);
  });
});

describe("samePlacement (#155: atualização idempotente)", () => {
  const base = { left: 10, top: 20, maxWidth: 300, maxHeight: 400 };
  it("mesma geometria (inclusive ruído sub-pixel) mantém o estado anterior", () => {
    expect(samePlacement(base, { ...base })).toBe(true);
    expect(samePlacement(base, { ...base, left: 10.2, top: 19.8 })).toBe(true);
    expect(samePlacement(null, null)).toBe(true);
  });
  it("mudança legítima de posição ou limite não é descartada", () => {
    expect(samePlacement(base, { ...base, left: 11 })).toBe(false);
    expect(samePlacement(base, { ...base, top: 21 })).toBe(false);
    expect(samePlacement(base, { ...base, maxWidth: 280 })).toBe(false);
    expect(samePlacement(base, { ...base, maxHeight: 399 })).toBe(false);
    expect(samePlacement(null, base)).toBe(false);
    expect(samePlacement(base, null)).toBe(false);
  });
  it("recomputar com as mesmas entradas dá geometria equivalente", () => {
    const a = computePlacement(
      trig(100, 100),
      { width: 200, height: 120 },
      VP,
      360,
      "start",
    );
    const b = computePlacement(
      trig(100, 100),
      { width: 200, height: 120 },
      VP,
      360,
      "start",
    );
    expect(samePlacement(a, b)).toBe(true);
  });
});
