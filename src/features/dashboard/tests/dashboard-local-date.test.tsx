import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VisibleValues } from "../../../../tests/helpers/privacy";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { DashboardView } from "../DashboardView";
import { upcomingWindow } from "../lib/attention";

const html = (props: { today?: string; todayDate?: string }) =>
  renderToString(
    <LocaleContext.Provider value="pt-BR">
      <VisibleValues>
        <DashboardView snapshot={demoSnapshot} {...props} />
      </VisibleValues>
    </LocaleContext.Provider>,
  );

afterEach(() => vi.useRealTimers());

describe("dashboard: referência de data local no caminho real (#89)", () => {
  it("sem injeção usa a data local completa (meio do mês), não o dia 1", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 15, 12, 0, 0) }); // 15/12/2026 local
    const real = html({});
    expect(real).toBe(html({ todayDate: "2026-12-15" }));
    expect(real).not.toBe(html({ today: "2026-12" })); // antes: dia 1 do mês
  });

  it("cruzamento de mês/ano: janela local de 7 dias", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 29, 23, 30, 0) }); // noite local, 29/12
    expect(html({})).toBe(html({ todayDate: "2026-12-29" }));
    expect(upcomingWindow("2026-12-29")).toEqual({
      from: "2026-12-29",
      to: "2027-01-05",
    });
  });

  it("injeção explícita de mês e de data continua valendo", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 15, 12, 0, 0) });
    expect(html({ today: "2026-12" })).toBe(
      html({ today: "2026-12", todayDate: "2026-12-01" }),
    );
  });
});
