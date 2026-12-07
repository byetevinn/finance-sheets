import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { messages } from "../../src/shared/i18n/messages";
import { CurrencyText, formatCents } from "../../src/shared/ui/CurrencyText";
import { VisibleValues } from "../helpers/privacy";
import { EmptyState } from "../../src/shared/ui/EmptyState";
import { ErrorState } from "../../src/shared/ui/ErrorState";
import { LoadingState } from "../../src/shared/ui/LoadingState";
import { ResponsiveTable } from "../../src/shared/ui/ResponsiveTable";
import { StatusBadge } from "../../src/shared/ui/StatusBadge";

const nbsp = /\s/g;

describe("componentes base", () => {
  it("formata centavos inteiros em BRL e rejeita não inteiros", () => {
    expect(formatCents(520_000, "pt-BR").replace(nbsp, " ")).toBe(
      "R$ 5.200,00",
    );
    expect(formatCents(-1, "pt-BR").replace(nbsp, " ")).toBe("-R$ 0,01");
    expect(() => formatCents(1.5, "pt-BR")).toThrow(RangeError);
    expect(
      renderToString(
        <VisibleValues>
          <CurrencyText cents={-5} locale="en" tone="auto" />
        </VisibleValues>,
      ),
    ).toContain("expense");
  });

  it("estados têm semântica acessível", () => {
    expect(renderToString(<LoadingState label="Carregando" />)).toContain(
      'role="status"',
    );
    expect(
      renderToString(
        <ErrorState title="Erro" retryLabel="Tentar" onRetry={() => {}} />,
      ),
    ).toContain('role="alert"');
    expect(renderToString(<EmptyState title="Vazio" />)).toContain("Vazio");
  });

  it("status usa ícone e texto, não só cor", () => {
    const html = renderToString(
      <StatusBadge status="overdue" label="Em atraso" />,
    );
    expect(html).toContain("Em atraso");
    expect(html).toContain('aria-hidden="true"');
  });

  it("tabela responsiva renderiza tabela e lista com os mesmos dados", () => {
    const html = renderToString(
      <ResponsiveTable
        caption="Itens"
        rows={[{ id: "1", n: "Alfa" }]}
        rowKey={(r) => r.id}
        columns={[{ key: "n", header: "Nome", render: (r) => r.n }]}
      />,
    );
    expect(html).toContain("<table");
    expect(html).toContain("<dl");
    expect(html.match(/Alfa/g)).toHaveLength(2);
  });

  it("catálogos PT-BR e EN têm as mesmas chaves e sem valores vazios", () => {
    const pt = Object.keys(messages["pt-BR"]).sort();
    expect(Object.keys(messages.en).sort()).toEqual(pt);
    for (const l of ["pt-BR", "en"] as const)
      for (const v of Object.values(messages[l]))
        expect(v.length).toBeGreaterThan(0);
  });
});
