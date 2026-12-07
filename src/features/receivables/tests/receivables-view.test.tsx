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
    expect(html).toContain("Grupo fictício Ana");
    expect(html).toContain("não somado");
  });

  it("distingue data confirmada, flexível e sem prazo, e mostra acordos e histórico", () => {
    expect(html).toContain("data confirmada");
    expect(html).toContain("flexível, sem data fixa");
    expect(html).toContain("Data desconhecida");
    expect(html).toContain("Acordos e renegociações");
    expect(html).toContain("Renegociado");
    expect(html).toContain("Histórico");
  });

  it("é somente leitura: sem formulários de edição", () => {
    expect(html).not.toContain("<form");
    expect(html).not.toContain('type="submit"');
  });

  it("renderiza em inglês", () => {
    expect(wrap(<ReceivablesView snapshot={demoSnapshot} />, "en")).toContain(
      "Agreements and renegotiations",
    );
  });
});

describe("PayablesView", () => {
  it("lista contas, pagamentos e prazo desconhecido", () => {
    const html = wrap(
      <PayablesView snapshot={demoSnapshot} today="2026-12-07" />,
    );
    expect(html).toContain("Aluguel de equipamento fictício");
    expect(html).toContain("R$ 850,00");
    expect(html).toContain("sem prazo");
    expect(html).toContain("Pagamentos");
  });
});
