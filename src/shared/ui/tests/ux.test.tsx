import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleControl, ThemeControl } from "../HeaderControls";
import { HelpTip } from "../Tooltip";

describe("controles de cabeçalho e ajuda", () => {
  const html = renderToString(
    <>
      <ThemeControl theme="dark" onThemeChange={() => {}} locale="en" />
      <LocaleControl locale="en" onLocaleChange={() => {}} />
    </>,
  );

  it("tema tem três botões só-ícone com nome acessível e estado", () => {
    expect(html).toContain('aria-label="Light"');
    expect(html).toContain('aria-label="Dark"');
    expect(html).toContain('aria-label="System"');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2); // tema + idioma ativos
  });

  it("idioma mostra bandeira SVG local e texto", () => {
    expect(html).toContain("PT-BR");
    expect(html).toContain("EN");
    expect(html).not.toMatch(/(src|href)="https?:/);
    expect(
      html.match(/<svg[^>]*aria-hidden="true"/g)!.length,
    ).toBeGreaterThanOrEqual(5);
  });

  it("dica de ajuda é um botão rotulado e fechado por padrão", () => {
    const tip = renderToString(<HelpTip label="Ajuda" text="Explicação" />);
    expect(tip).toContain('aria-label="Ajuda"');
    expect(tip).toContain('aria-expanded="false"');
    expect(tip).not.toContain("Explicação");
  });

  it("CSS define pointer em controles habilitados e not-allowed em desabilitados", () => {
    const css = readFileSync("src/styles/tokens.css", "utf8");
    expect(css).toMatch(/button:not\(:disabled\)[\s\S]*cursor: pointer/);
    expect(css).toMatch(/button:disabled[\s\S]*cursor: not-allowed/);
  });
});
