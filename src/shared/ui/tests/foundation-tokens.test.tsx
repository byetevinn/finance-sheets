import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ErrorState } from "../ErrorState";
import { EmptyState } from "../EmptyState";
import { MetricCard } from "../MetricCard";
import { Wallet } from "../icons";

const css = readFileSync(
  new URL("../../../styles/tokens.css", import.meta.url),
  "utf8",
);

function theme(name: ":root" | ".dark"): Record<string, string> {
  const start = css.indexOf(`${name} {`);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [
      m[1],
      m[2],
    ]),
  );
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("tokens da fundação visual (#61)", () => {
  for (const name of [":root", ".dark"] as const) {
    const t = theme(name);
    const surfaces = ["color-bg", "color-surface", "color-surface-2"];
    it(`${name}: texto e semânticas ≥ 4.5:1 nas superfícies`, () => {
      for (const s of surfaces)
        for (const fg of [
          "color-fg",
          "color-muted",
          "color-primary",
          "color-income",
          "color-expense",
          "color-warning",
          "color-info",
        ])
          expect(ratio(t[fg], t[s]), `${fg} em ${s}`).toBeGreaterThanOrEqual(
            4.5,
          );
    });
    it(`${name}: ícones semânticos legíveis sobre suas tintas e seleção (≥ 4.5:1)`, () => {
      for (const [fg, bg] of [
        ["color-income", "tint-income"],
        ["color-expense", "tint-expense"],
        ["color-warning", "tint-warning"],
        ["color-primary", "color-primary-soft"],
        ["color-on-primary", "color-primary"],
      ])
        expect(ratio(t[fg], t[bg]), `${fg} em ${bg}`).toBeGreaterThanOrEqual(
          4.5,
        );
    });
    it(`${name}: borda de controle ≥ 3:1 contra a superfície (WCAG 1.4.11)`, () => {
      expect(
        ratio(t["color-border"], t["color-surface"]),
      ).toBeGreaterThanOrEqual(3);
    });
  }

  it("hover escuro nunca é branco: camada elevada de slate", () => {
    expect(theme(".dark")["color-surface-2"]).not.toMatch(/^#f/i);
    expect(css).not.toMatch(/\.fs-hover:hover[^{]*{[^}]*(#fff|white)/i);
  });

  it("não baixa fonte externa e declara Inter só como fonte local", () => {
    expect(css).not.toMatch(/@import\s+url|fonts\.googleapis/);
    expect(css).toMatch(/--font-sans:\s*Inter,/);
  });
});

describe("componentes base", () => {
  it("MetricCard: título curto, valor dominante, ícone decorativo e sem barra de acento", () => {
    const html = renderToString(
      <MetricCard
        label="A receber"
        value="R$ 1,00"
        icon={Wallet}
        tone="income"
      />,
    );
    expect(html).toContain("<h3");
    expect(html).toContain("A receber");
    expect(html).toContain("text-2xl");
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("w-1.5");
  });
  it("Empty/Error: ícone decorativo e erro como alerta (não só cor)", () => {
    expect(renderToString(<EmptyState title="Vazio" />)).toContain(
      'aria-hidden="true"',
    );
    const err = renderToString(<ErrorState title="Falhou" />);
    expect(err).toContain('role="alert"');
    expect(err).toContain("<svg");
  });
});

describe("variantes de card e foco integrado (#61)", () => {
  it("texto principal e secundário mantêm contraste nas superfícies de variante", () => {
    for (const name of [":root", ".dark"] as const) {
      const t = theme(name);
      for (const surface of ["tint-warning", "tint-info", "color-primary-soft"])
        for (const [text, min] of [
          ["color-fg", 7],
          ["color-muted", 4.5],
        ] as const)
          expect(ratio(t[text], t[surface])).toBeGreaterThanOrEqual(min);
    }
  });
  it("cada variante tem classe própria e o foco de campos fica dentro do raio", () => {
    for (const v of ["primary", "financial", "attention", "info", "content"])
      expect(css).toContain(`.fs-card--${v}`);
    expect(renderToString(<MetricCard label="x" value="1" />)).toContain(
      "fs-card--content",
    );
    expect(
      renderToString(<MetricCard label="x" value="1" variant="primary" />),
    ).toContain("fs-card--primary");
    expect(css).toMatch(/input:focus-visible[\s\S]*outline-offset: -2px/);
  });
});

describe("contraste dos estados de select e switch (#61)", () => {
  it("opção selecionada, hover e trilho do switch legíveis nos dois temas", () => {
    for (const name of [":root", ".dark"] as const) {
      const t = theme(name);
      expect(
        ratio(t["color-primary"], t["color-primary-soft"]),
      ).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t["color-fg"], t["color-surface-2"])).toBeGreaterThanOrEqual(
        7,
      );
      // trilho desligado (muted) contra a superfície: componente de UI >= 3:1
      expect(
        ratio(t["color-muted"], t["color-surface"]),
      ).toBeGreaterThanOrEqual(3);
      // polegar (surface) sobre trilho ligado (primary) e desligado (muted)
      expect(
        ratio(t["color-surface"], t["color-primary"]),
      ).toBeGreaterThanOrEqual(3);
      expect(
        ratio(t["color-surface"], t["color-muted"]),
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
