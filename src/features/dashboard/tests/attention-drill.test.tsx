import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { HiddenValues, VisibleValues } from "../../../../tests/helpers/privacy";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { AgendaView } from "../../agenda/AgendaView";
import { cutItems } from "../../agenda/lib/agenda-model";
import { EventsView } from "../../events/EventsView";
import { clearSearchIntent, setSearchIntent } from "../../search/search-intent";
import { buildAttention, upcomingWindow } from "../lib/attention";

const TODAY = "2026-12-09";
const plain = (h: string) =>
  h.replace(/<!-- -->/g, "").replace(/&nbsp;|\s/g, " ");
const render = (node: React.ReactNode, W = VisibleValues, locale = "pt-BR") =>
  plain(
    renderToString(
      <LocaleContext.Provider value={locale as "pt-BR"}>
        <W>{node}</W>
      </LocaleContext.Provider>,
    ),
  );
const upcoming = (s: typeof demoSnapshot, today: string, who?: string) =>
  buildAttention(s, today, who ?? null).find((a) => a.kind === "upcoming");

afterEach(() => clearSearchIntent());

describe("drill-down com recorte exato (#89 F1)", () => {
  it("próximos: alvo carrega intervalo e pessoa; contagem = itens do recorte", () => {
    const a = upcoming(demoSnapshot, TODAY);
    expect(a?.unit).toBe("entries");
    expect(a?.target).toMatchObject({
      section: "agenda",
      window: { from: "2026-12-09", to: "2026-12-16" },
    });
    const w = a?.target.window as { from: string; to: string };
    const list = cutItems(demoSnapshot, TODAY, { ...w, personId: "" });
    expect(list.filter((i) => !i.uncertain)).toHaveLength(a?.count ?? -1);
    const ana = upcoming(demoSnapshot, TODAY, "p-ana");
    expect(ana?.target.personId).toBe("p-ana");
    expect(
      cutItems(demoSnapshot, TODAY, {
        ...(ana?.target.window as { from: string; to: string }),
        personId: "p-ana",
      }).every((i) => i.personId === "p-ana"),
    ).toBe(true);
  });

  it("intervalo atravessa mês e ano; quitados, atrasados, sem data e realizados ficam fora", () => {
    const s = {
      ...demoSnapshot,
      installments: demoSnapshot.installments.map((i) =>
        i.id === "i3" ? { ...i, dueDate: "2027-01-03" } : i,
      ),
    };
    expect(upcomingWindow("2026-12-29")).toEqual({
      from: "2026-12-29",
      to: "2027-01-05",
    });
    const items = cutItems(s, "2026-12-29", {
      ...upcomingWindow("2026-12-29"),
      personId: "",
    });
    expect(items.map((i) => i.id)).toContain("i:i3");
    expect(items.every((i) => !i.settled && i.kind !== "receipt")).toBe(true);
    expect(items.every((i) => (i.date ?? "") >= "2026-12-29")).toBe(true);
  });

  it("plano indeterminado não entra como normal: fica em contagem separada, sinalizado", () => {
    const s = {
      ...demoSnapshot,
      installments: demoSnapshot.installments.map((i) =>
        i.id === "i3" ? { ...i, planState: "???" } : i,
      ),
    };
    const a = upcoming(s, TODAY);
    expect(a?.uncertainCount).toBe(1);
    expect(a?.count).toBe(1);
    const flagged = cutItems(s, TODAY, {
      ...upcomingWindow(TODAY),
      personId: "",
    }).filter((i) => i.uncertain);
    expect(flagged.map((i) => i.id)).toEqual(["i:i3"]);
  });

  it("agenda aberta pela central mostra recorte removível e só os itens do intervalo", () => {
    const a = upcoming(demoSnapshot, TODAY);
    setSearchIntent(a!.target);
    const html = render(<AgendaView snapshot={demoSnapshot} today={TODAY} />);
    expect(html).toContain("Recorte do painel");
    expect(html).toContain("Remover recorte");
    expect(html).toContain(`${a!.count} no recorte`);
    expect(html).toContain("09/12/2026");
    expect(html).toContain("16/12/2026");
    // sem intenção, não há recorte (nada persiste)
    clearSearchIntent();
    expect(
      render(<AgendaView snapshot={demoSnapshot} today={TODAY} />),
    ).not.toContain("Recorte do painel");
  });

  it("acertos: alvo por status e pessoa; EventsView lista só eventos em acerto", () => {
    const s = {
      ...demoSnapshot,
      events: demoSnapshot.events.map((e, i) =>
        i === 0 ? { ...e, status: "awaiting-settlement" } : e,
      ),
    };
    const a = buildAttention(s, TODAY).find(
      (x) => x.kind === "pendingSettlements",
    );
    expect(a).toMatchObject({
      unit: "events",
      target: { section: "events", status: "awaiting-settlement" },
    });
    setSearchIntent(a!.target);
    const html = render(<EventsView snapshot={s} />);
    expect(html).toContain("Eventos aguardando acerto");
    expect(html).toContain(`${a!.count} no recorte`);
  });

  it("módulo indisponível não gera linha nem link enganoso", () => {
    const s = {
      ...demoSnapshot,
      availability: {
        unavailable: ["participants" as const],
        diagnostics: [],
      },
    };
    const kinds = buildAttention(s, TODAY).map((a) => a.kind);
    expect(kinds).not.toContain("upcoming");
    expect(kinds).not.toContain("pendingSettlements");
    expect(kinds).toContain("overdueReceivables");
  });

  it("privacidade: recorte não expõe valores nem nomes ocultos", () => {
    setSearchIntent({
      section: "agenda",
      personId: "p-ana",
      window: upcomingWindow(TODAY),
    });
    const html = render(
      <AgendaView snapshot={demoSnapshot} today={TODAY} />,
      HiddenValues,
    );
    expect(html).toContain("Recorte do painel");
    expect(html).not.toMatch(/R\$\s?\d/);
  });
});
