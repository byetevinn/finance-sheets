import { beforeEach, describe, expect, it, vi } from "vitest";
import { mentionsMoney } from "../../src/shared/privacy/money-mention";
import { demoSnapshot } from "../../src/shared/session/demo-snapshot";
import { renderEventSections, renderPage } from "../helpers/session-page";

// Spy: o gráfico não pode nem ser instanciado com valores ocultos.
const chartCalls = vi.hoisted(() => [] as unknown[]);
vi.mock("../../src/features/dashboard/MonthlyChart", () => ({
  MonthlyChart: (props: unknown) => {
    chartCalls.push(props);
    return <div data-testid="chart" />;
  },
}));

const N = {
  eventPt: "Viagem quinhentos reais",
  eventEn: "Trip five hundred dollars",
  group: "Grupo R$ 300 amigos",
  person: "Carla 50 euros",
  participant: "Davi cem pesos",
  normal: "Viagem fictícia de verão",
};
const snapshot = {
  ...demoSnapshot,
  events: demoSnapshot.events.map((e, i) => ({
    ...e,
    name: i === 0 ? N.eventPt : i === 1 ? N.eventEn : e.name,
  })),
  debtGroups: demoSnapshot.debtGroups.map((g) => ({ ...g, name: N.group })),
  people: demoSnapshot.people.map((p) =>
    p.name === "Carla Modelo" ? { ...p, name: N.person } : p,
  ),
  participants: demoSnapshot.participants.map((p, i) =>
    i === 0 ? { ...p, name: N.participant } : p,
  ),
};

describe("nomes com indicação monetária (valores ocultos)", () => {
  it("detector: símbolo, código, unidade e número com cara de valor; nomes comuns passam", () => {
    for (const bad of [
      N.eventPt,
      N.eventEn,
      N.group,
      N.person,
      N.participant,
      "Trip USD",
      "Conta 12,50",
    ])
      expect(mentionsMoney(bad)).toBe(true);
    for (const ok of [
      "Viagem fictícia de verão",
      "Real Madrid",
      "Ana Exemplo",
      "Jantar de teste",
      "Casa 12",
      null,
    ])
      expect(mentionsMoney(ok)).toBe(false);
  });

  it("só valores ocultos: nomes monetários viram pseudônimo estável; nomes normais ficam", async () => {
    for (const path of ["/events", "/receivables", "/"]) {
      const html = await renderPage(snapshot, path, true, false);
      for (const leak of [
        "quinhentos",
        "five hundred",
        "R$ 300",
        "50 euros",
        "cem pesos",
      ])
        expect(html).not.toContain(leak);
    }
    const events = await renderPage(snapshot, "/events", true, false);
    expect(events).toMatch(/Evento 0[12]/);
    const dash = await renderPage(snapshot, "/", true, false);
    expect(dash).toContain("Ana Exemplo");
    // pseudônimo igual na lista e no detalhe (mesma projeção)
    const alias = /Evento 01/.exec(events)?.[0];
    expect(alias).toBeDefined();
    const detail = await renderEventSections(
      snapshot,
      snapshot.events[0].id,
      true,
      false,
    );
    expect(detail).toContain(alias as string);
    expect(detail).toContain("Ana Exemplo"); // nomes de pessoas seguem visíveis só com valores ocultos
  });

  it("valores visíveis: nomes originais intactos (sem regressão)", async () => {
    const events = await renderPage(snapshot, "/events", false, false);
    expect(events.includes(N.eventPt) || events.includes(N.eventEn)).toBe(true);
  });

  it("identificação oculta continua pseudonimizando todos os nomes", async () => {
    const html = await renderPage(snapshot, "/events", false, true);
    expect(html).not.toContain(N.eventPt);
    expect(html).not.toContain(N.normal);
    expect(html).toMatch(/Evento 0\d/);
  });
});

describe("gráfico com valores ocultos", () => {
  beforeEach(() => {
    chartCalls.length = 0;
  });

  it("não instancia o gráfico nem passa séries/rótulos/formatadores; mostra placeholder acessível", async () => {
    for (const personal of [false, true]) {
      const html = await renderPage(demoSnapshot, "/", true, personal);
      expect(chartCalls).toHaveLength(0);
      expect(html).not.toContain('data-testid="chart"');
      expect(html).not.toContain("recharts");
      expect(html).toContain('role="note"');
      expect(html).toContain("Gráfico oculto");
    }
  });

  it("com valores visíveis o gráfico recebe os meses e continua funcionando", async () => {
    await renderPage(demoSnapshot, "/", false, false);
    expect(chartCalls).toHaveLength(1);
    const props = chartCalls[0] as { points: { planned: number | null }[] };
    expect(props.points.length).toBeGreaterThan(0);
    // nulo continua nulo, nunca vira zero
    expect(
      props.points.every(
        (r) => r.planned === null || Number.isInteger(r.planned),
      ),
    ).toBe(true);
  });
});
