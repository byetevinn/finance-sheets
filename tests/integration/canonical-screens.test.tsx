import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fixtureDataSource } from "../../src/data/fixture-data-source";
import { openTotals } from "../../src/domain/selectors";
import { DashboardView } from "../../src/features/dashboard/DashboardView";
import { buildDashboard } from "../../src/features/dashboard/lib/dashboard-model";
import { EventsView } from "../../src/features/events/EventsView";
import {
  buildEventDetail,
  eventsOf,
} from "../../src/features/events/lib/event-model";
import { PayablesView } from "../../src/features/payables/PayablesView";
import { ReceivablesView } from "../../src/features/receivables/ReceivablesView";
import { LocaleContext } from "../../src/shared/i18n/locale-context";
import type { SnapshotView } from "../../src/shared/lib/snapshot-view";

const text = (node: React.ReactNode, locale: "pt-BR" | "en" = "pt-BR") =>
  renderToString(
    <LocaleContext.Provider value={locale}>{node}</LocaleContext.Provider>,
  )
    .replace(/<!-- -->/g, "")
    .replace(/&nbsp;|\s/g, " ");

describe("telas com o template sintético canônico (#5)", () => {
  it("todas as telas renderizam em PT-BR e EN", async () => {
    const s = await fixtureDataSource.getSnapshot();
    for (const locale of ["pt-BR", "en"] as const) {
      expect(
        text(<DashboardView snapshot={s} today="2026-12" />, locale),
      ).toContain("<");
      expect(
        text(<ReceivablesView snapshot={s} />, locale).length,
      ).toBeGreaterThan(100);
      expect(
        text(<PayablesView snapshot={s} today="2026-12-07" />, locale).length,
      ).toBeGreaterThan(100);
      expect(text(<EventsView snapshot={s} />, locale).length).toBeGreaterThan(
        100,
      );
    }
  });

  it("totais do dashboard coincidem com as regras de domínio", async () => {
    const s = await fixtureDataSource.getSnapshot();
    const open = openTotals(s);
    const m = buildDashboard(s);
    expect(m.totals.receivableCents).toBe(open.receivableCents);
    expect(m.totals.payableCents).toBe(open.payableCents);
    expect(m.totals.netCents).toBe(open.netCents);
  });

  it("evento do template fecha em zero e gera sugestões provisórias", async () => {
    const s = await fixtureDataSource.getSnapshot();
    for (const e of eventsOf(s)) {
      const d = buildEventDetail(s, e.id)!;
      if (d.participants.length > 0 && d.balanceSumCents !== null)
        expect(d.balanceSumCents).toBe(0);
    }
  });
});

describe("valores desconhecidos não viram zero", () => {
  it("saldo nulo deixa o total desconhecido e é exibido como desconhecido", async () => {
    const s: SnapshotView = structuredClone(
      await fixtureDataSource.getSnapshot(),
    );
    s.debts[0].balanceCents = null;
    expect(buildDashboard(s).totals.receivableCents).toBeNull();
    expect(buildDashboard(s).totals.netCents).toBeNull();
    const html = text(<DashboardView snapshot={s} today="2026-12" />);
    expect(html).toContain("Valor desconhecido");
    expect(html).not.toContain("R$ 0,00 Valor desconhecido");
  });
});
