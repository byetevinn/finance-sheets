import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppLayout } from "../../src/app/app-layout";
import { DashboardView } from "../../src/features/dashboard/DashboardView";
import {
  DiagnosticsPanel,
  summarizeDiagnostics,
} from "../../src/features/dashboard/DiagnosticsPanel";
import { EventsView } from "../../src/features/events/EventsView";
import { PayablesView } from "../../src/features/payables/PayablesView";
import { ReceivablesView } from "../../src/features/receivables/ReceivablesView";
import { LocaleContext } from "../../src/shared/i18n/locale-context";
import { PrivacyProvider } from "../../src/shared/privacy/privacy-context";
import { createPrivacyStore } from "../../src/shared/privacy/privacy-store";
import { demoSnapshot } from "../../src/shared/session/demo-snapshot";
import { SessionProvider } from "../../src/shared/session/session-context";
import { SessionController } from "../../src/shared/session/session-controller";
import { CurrencyText, MASK } from "../../src/shared/ui/CurrencyText";
import { HiddenValues, VisibleValues, memoryStorage } from "../helpers/privacy";

// Qualquer montante em reais (1.234,56 / 12,00) ou dígitos após "R$".
const AMOUNT = /R\$\s*-?\d|\d{1,3}(\.\d{3})*,\d{2}/;
const hiddenHtml = (node: React.ReactNode, locale: "pt-BR" | "en" = "pt-BR") =>
  renderToString(
    <HiddenValues>
      <LocaleContext.Provider value={locale}>{node}</LocaleContext.Provider>
    </HiddenValues>,
  );

describe("modo de privacidade: telas financeiras", () => {
  const views = {
    dashboard: <DashboardView snapshot={demoSnapshot} today="2026-12" />,
    recebíveis: <ReceivablesView snapshot={demoSnapshot} />,
    "a pagar": <PayablesView snapshot={demoSnapshot} />,
    eventos: <EventsView snapshot={demoSnapshot} />,
  };

  it.each(Object.entries(views))(
    "%s não deixa montantes no DOM, em PT-BR e EN",
    (_, view) => {
      for (const locale of ["pt-BR", "en"] as const) {
        const html = hiddenHtml(view, locale);
        expect(html).not.toMatch(AMOUNT);
        expect(html).toContain(MASK);
      }
    },
  );

  it("as mesmas telas mostram valores quando visíveis (controle)", () => {
    const html = renderToString(
      <VisibleValues>
        <LocaleContext.Provider value="pt-BR">
          {views.dashboard}
        </LocaleContext.Provider>
      </VisibleValues>,
    );
    expect(html).toMatch(AMOUNT);
  });

  it("gráfico oculto vira estado neutro sem séries, escalas ou barras", () => {
    const html = hiddenHtml(views.dashboard);
    expect(html).not.toContain("recharts");
    expect(html).toContain("Gráfico oculto");
  });

  it("histórico, notas e detalhes de recebíveis não vazam texto financeiro", () => {
    const html = hiddenHtml(views.recebíveis);
    expect(html).toContain("Detalhe oculto");
    expect(html).not.toMatch(/→/);
  });

  it("nomes, descrições e datas continuam navegáveis", () => {
    const html = hiddenHtml(views.recebíveis);
    expect(html).toContain("Empréstimo fictício");
    expect(html).toContain("Ana Exemplo");
  });

  it("tom por sinal e rótulo acessível não revelam o valor", () => {
    const html = hiddenHtml(
      <CurrencyText cents={-12345} locale="en" tone="auto" />,
    );
    expect(html).not.toContain("expense");
    expect(html).not.toContain("123");
    expect(html).toContain("Hidden value");
  });

  it("dado nulo continua desconhecido, nunca vira zero nem máscara de valor", () => {
    const html = hiddenHtml(<CurrencyText cents={null} locale="pt-BR" />);
    expect(html).toContain("Valor desconhecido");
    expect(html).not.toContain(MASK);
  });

  it("sem provider o padrão é ocultar (falha segura)", () => {
    const html = renderToString(<CurrencyText cents={500} locale="pt-BR" />);
    expect(html).toContain(MASK);
    expect(html).not.toMatch(AMOUNT);
  });
});

describe("modo de privacidade: cabeçalho", () => {
  function shell(hidden: boolean) {
    const storage = memoryStorage({
      "fs.hideFinancialValues": hidden ? "1" : "0",
    });
    const controller = new SessionController(null);
    return renderToString(
      <PrivacyProvider store={createPrivacyStore(storage)}>
        <SessionProvider controller={controller}>
          <MemoryRouter initialEntries={["/"]}>
            <AppLayout />
          </MemoryRouter>
        </SessionProvider>
      </PrivacyProvider>,
    );
  }

  it("oculto: EyeOff e ação Mostrar valores com estado acessível", () => {
    const html = shell(true);
    expect(html).toContain(
      'aria-label="Mostrar valores. Valores ocultos no momento."',
    );
    expect(html).toContain("lucide-eye-off");
  });

  it("visível: Eye e ação Ocultar valores", () => {
    const html = shell(false);
    expect(html).toContain(
      'aria-label="Ocultar valores. Valores visíveis no momento."',
    );
    expect(html).toContain("lucide-eye");
    expect(html).not.toContain("lucide-eye-off");
  });
});

describe("diagnósticos do snapshot", () => {
  const diagnostics = [
    { code: "history_reference_missing", recordId: "EVT-SECRETO-1" },
    { code: "history_reference_missing", recordId: "EVT-SECRETO-2" },
    { code: "codigo_novo", recordId: "DIV-SECRETO-3" },
  ];

  it("agrupa por código, localiza e nunca mostra IDs", () => {
    for (const [locale, title] of [
      ["pt-BR", "Avisos de consistência"],
      ["en", "Data consistency warnings"],
    ] as const) {
      const html = renderToString(
        <LocaleContext.Provider value={locale}>
          <DiagnosticsPanel diagnostics={diagnostics} />
        </LocaleContext.Provider>,
      );
      expect(html).toContain(title);
      expect(html).not.toContain("SECRETO");
      expect(html.replace(/<!-- -->/g, "")).toContain(": 2 ");
    }
    expect(summarizeDiagnostics(diagnostics)).toHaveLength(2);
  });

  it("sem diagnósticos não renderiza nada e não altera cálculo", () => {
    expect(renderToString(<DiagnosticsPanel diagnostics={undefined} />)).toBe(
      "",
    );
    expect(summarizeDiagnostics([])).toEqual([]);
  });

  it("aviso aparece no dashboard e não contém montante nem ID mesmo oculto", () => {
    const snapshot = { ...demoSnapshot, diagnostics };
    const html = hiddenHtml(
      <DashboardView snapshot={snapshot} today="2026-12" />,
    );
    expect(html).toContain("Avisos de consistência");
    expect(html).not.toContain("SECRETO");
    expect(html).not.toMatch(AMOUNT);
  });
});
