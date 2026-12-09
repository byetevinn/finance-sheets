import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { VisibleValues } from "../../../../tests/helpers/privacy";
import { PayablesView } from "../../payables/PayablesView";
import { ReceivablesView } from "../ReceivablesView";

const plain = (h: string) =>
  h.replace(/<!-- -->/g, "").replace(/&nbsp;|\s/g, " ");
const wrap = (node: React.ReactNode, locale: "pt-BR" | "en" = "pt-BR") =>
  plain(
    renderToString(
      <LocaleContext.Provider value={locale}>
        <VisibleValues>{node}</VisibleValues>
      </LocaleContext.Provider>,
    ),
  );

describe("ReceivablesView", () => {
  const html = wrap(<ReceivablesView snapshot={demoSnapshot} />);
  // Detalhe sob demanda: aberto pela seleção da linha (aqui, pré-selecionado).
  const opened = wrap(
    <ReceivablesView snapshot={demoSnapshot} initialSelectedId="d3" />,
  );

  it("mostra totais conciliados e cada dívida individual", () => {
    expect(html).toContain("R$ 4.100,00");
    for (const d of [
      "Empréstimo fictício",
      "Compra parcelada fictícia",
      "Acordo flexível fictício",
    ])
      expect(html).toContain(d);
  });

  it("informa o saldo do grupo como não somado", () => {
    // Saldo do grupo só no detalhe (não repetido por linha); aqui, sem repetição na lista.
    expect(html).not.toContain("não somado");
    for (const id of ["d1", "d2", "d3"]) {
      const d = wrap(
        <ReceivablesView snapshot={demoSnapshot} initialSelectedId={id} />,
      );
      if (d.includes("Grupo fictício Ana")) {
        expect(d).toContain("não somado");
        return;
      }
    }
    throw new Error("nenhuma dívida do grupo encontrada");
  });

  it("distingue data confirmada, flexível e sem prazo, e mostra acordos e histórico", () => {
    expect(html).toContain("data confirmada");
    expect(html).toContain("Data desconhecida");
    expect(opened).toContain("flexível, sem data fixa");
    expect(opened).toContain("Acordos e renegociações");
    expect(opened).toContain("Renegociado");
    expect(opened).toContain("Histórico");
  });

  it("é somente leitura: sem formulários de edição", () => {
    expect(html).not.toContain("<form");
    expect(html).not.toContain('type="submit"');
  });

  it("renderiza em inglês", () => {
    expect(
      wrap(
        <ReceivablesView snapshot={demoSnapshot} initialSelectedId="d3" />,
        "en",
      ),
    ).toContain("Agreements and renegotiations");
  });
});

describe("PayablesView", () => {
  it("lista contas, pagamentos e prazo desconhecido", () => {
    const html = wrap(
      <PayablesView
        snapshot={demoSnapshot}
        today="2026-12-07"
        initialSelectedId="a1"
      />,
    );
    expect(html).toContain("Aluguel de equipamento fictício");
    expect(html).toContain("R$ 850,00");
    expect(html).toContain("sem prazo");
    expect(html).toContain("Pagamentos");
  });
});
