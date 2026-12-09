import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HiddenValues, VisibleValues } from "../../../../tests/helpers/privacy";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { PayablesView } from "../../payables/PayablesView";
import { ReceivablesView } from "../ReceivablesView";

const plain = (h: string) =>
  h.replace(/<!-- -->/g, "").replace(/&nbsp;|\s/g, " ");
const wrap = (
  node: React.ReactNode,
  locale: "pt-BR" | "en" = "pt-BR",
  W: typeof VisibleValues = VisibleValues,
) =>
  plain(
    renderToString(
      <LocaleContext.Provider value={locale}>
        <W>{node}</W>
      </LocaleContext.Provider>,
    ),
  );

describe("listas compartilhadas (#90)", () => {
  it("barra: busca, ordenação, agrupamento, densidade e avançados recolhíveis (PT-BR)", () => {
    for (const view of [
      <ReceivablesView key="r" snapshot={demoSnapshot} />,
      <PayablesView key="p" snapshot={demoSnapshot} today="2026-12-09" />,
    ]) {
      const html = wrap(view);
      for (const txt of [
        "Buscar nesta lista",
        "Filtros",
        "Visualização",
        "Situação",
      ])
        expect(html).toContain(txt);
      expect(html).toContain('type="search"');
      expect(html).toContain('aria-expanded="false"');
      expect(html).toContain('role="radiogroup"');
    }
  });

  it("EN", () => {
    const html = wrap(<ReceivablesView snapshot={demoSnapshot} />, "en");
    for (const txt of ["Search this list", "Filters", "View"])
      expect(html).toContain(txt);
  });

  it("detalhe: sem item selecionado não há painel; com seleção há painel de detalhes", () => {
    expect(wrap(<ReceivablesView snapshot={demoSnapshot} />)).not.toContain(
      'aria-label="Detalhes"',
    );
    const open = wrap(
      <ReceivablesView snapshot={demoSnapshot} initialSelectedId="d3" />,
    );
    expect(open).toContain("Fechar detalhes");
    expect(open).toContain('aria-pressed="true"');
  });

  it("detalhe simplificado: saldo primeiro, técnico recolhido sob demanda sem perder informação", () => {
    const open = wrap(
      <ReceivablesView snapshot={demoSnapshot} initialSelectedId="d3" />,
    );
    expect(open).toContain("<details");
    expect(open).toContain("Versões, acordos e histórico");
    expect(open.indexOf("Saldo")).toBeLessThan(open.indexOf("Original"));
    expect(open).toContain("Acordos e renegociações");
  });

  it("estados vazios distintos: nada registrado × tudo quitado", () => {
    const none = wrap(
      <ReceivablesView
        snapshot={{
          ...demoSnapshot,
          debts: [],
          installments: [],
          receipts: [],
        }}
      />,
    );
    expect(none).toContain("Nenhuma obrigação registrada");
    const paid = wrap(
      <PayablesView
        snapshot={{
          ...demoSnapshot,
          payables: demoSnapshot.payables.map((p) => ({
            ...p,
            balanceCents: 0,
          })),
        }}
        today="2026-12-09"
      />,
    );
    expect(paid).toContain("Tudo quitado");
    expect(paid).not.toContain("Nenhuma obrigação registrada");
  });

  it("valores ocultos: lista e detalhe sem montantes, busca continua disponível", () => {
    const html = wrap(
      <PayablesView
        snapshot={demoSnapshot}
        today="2026-12-09"
        initialSelectedId="a1"
      />,
      "pt-BR",
      HiddenValues as typeof VisibleValues,
    );
    expect(html).not.toMatch(/R\$\s*-?\d|\d{1,3}(\.\d{3})*,\d{2}/);
    expect(html).toContain('type="search"');
  });
});
