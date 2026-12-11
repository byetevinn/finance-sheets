import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { Privacy } from "../../../../tests/helpers/privacy";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { EventExpenses } from "../EventExpenses";
import { EventParticipants } from "../EventParticipants";
import { EventSettlements } from "../EventSettlements";
import { EventSummary } from "../EventSummary";
import { EventsView } from "../EventsView";
import { buildEventDetail } from "../lib/event-model";

type Loc = "pt-BR" | "en";
const plain = (h: string) =>
  h.replace(/<!-- -->/g, "").replace(/&nbsp;|\s/g, " ");
const render = (node: React.ReactNode, locale: Loc = "pt-BR") =>
  plain(
    renderToString(
      <LocaleContext.Provider value={locale}>
        <Privacy values={false} personal={false}>
          {node}
        </Privacy>
      </LocaleContext.Provider>,
    ),
  );
const view = (id: string | null, locale: Loc = "pt-BR") =>
  render(<EventsView snapshot={demoSnapshot} initialEventId={id} />, locale);
const detail = buildEventDetail(demoSnapshot, "ev1")!;

describe("EventsView: lista e detalhe (#91)", () => {
  it("lista cards com status, datas, participantes e total; sem detalhe nem dropdown de evento", () => {
    const h = view(null);
    expect(h).toContain("Lista de eventos");
    expect(h).toContain("Viagem fictícia de verão");
    expect(h).toContain("Em revisão");
    expect(h).toContain("12 participantes");
    expect(h).toContain("R$ 2.760,00");
    expect(h).toContain('type="search"');
    expect(h).not.toContain("Seções do evento");
  });

  it("detalhe: cabeçalho, itinerário sob demanda, quatro abas e Resumo ativo", () => {
    const h = view("ev1");
    expect(h).toContain("Voltar à lista");
    expect(h).toContain("Mostrar itinerário");
    expect(h).toMatch(/<p[^>]*hidden[^>]*>Dia 1: chegada/);
    for (const tab of ["Resumo", "Despesas", "Participantes", "Acertos"])
      expect(h).toContain(tab);
    expect(h).toContain('aria-selected="true"');
    expect(h).toContain("Custo total");
    expect(h).toContain("Minha parte");
    expect(h).toContain("Todos");
    expect(h).toContain("Meus");
  });

  it("seleção inválida é explícita e nunca abre outro evento", () => {
    const h = view("nao-existe");
    expect(h).toContain("Evento não encontrado");
    expect(h).not.toContain("Seções do evento");
    expect(h).toContain("Lista de eventos");
  });

  it("é somente leitura e funciona em inglês", () => {
    expect(view("ev1")).not.toContain("<form");
    expect(view(null, "en")).toContain("Event list");
    expect(view("ev1", "en")).toContain("Show itinerary");
  });
});

describe("Resumo, participantes, despesas e acertos (seções)", () => {
  it("resumo: custo, minha parte e categorias com proporção que fecha com o custo", () => {
    const h = render(<EventSummary detail={detail} />);
    expect(h).toContain("Custo total");
    expect(h).toContain("Por categoria");
    expect(h).toContain("As categorias somam o custo total do evento");
    const sum = detail.categories.reduce((t, c) => t + (c.totalCents ?? 0), 0);
    expect(sum).toBe(detail.costCents);
    expect(h).toContain("Provisório");
  });

  it("participantes com link para Pessoas só quando há callback e a pessoa existe", () => {
    expect(render(<EventParticipants detail={detail} />)).not.toContain(
      "Abrir em Pessoas",
    );
    expect(
      render(<EventParticipants detail={detail} onLink={() => {}} />),
    ).toContain("Abrir em Pessoas");
  });

  it("despesas: estorno, parcelas, rateio sob demanda e filtros por categoria/pagador/período", () => {
    const h = render(<EventExpenses detail={detail} scope="all" />);
    expect(h).toContain("estorno");
    expect(h).toContain("3×");
    expect(h).toContain("Ver rateio");
    expect(h).toContain("Pagador");
    expect(h).toContain("Mês da despesa");
    expect(h).toContain("Categoria");
  });

  it("acertos: sugestões provisórias separadas dos registrados", () => {
    const h = render(<EventSettlements detail={detail} />);
    expect(h).toContain("Acertos sugeridos");
    expect(h).toContain("Provisório");
    expect(h).toContain("Não são dívidas nem contas a pagar aprovadas");
    expect(h).toContain("Acertos definitivos e parciais");
    expect(render(<EventSettlements detail={detail} />, "en")).toContain(
      "Suggested settlements",
    );
  });

  it("participante perdido: lista e resumo qualificam a contagem parcial, sem custo nem sugestões", () => {
    const part = {
      ...demoSnapshot,
      participants: demoSnapshot.participants.filter(
        (p, i) => !(p.eventId === "ev1" && i === 0),
      ),
      availability: {
        unavailable: [],
        incomplete: ["participants" as const],
        diagnostics: [],
      },
    };
    const list = render(<EventsView snapshot={part} initialEventId={null} />);
    expect(list).toContain("11 participantes · parcial");
    expect(list).not.toContain("12 participantes");
    const sum = render(
      <EventSummary detail={buildEventDetail(part, "ev1")!} />,
    );
    expect(sum).toContain("parcial: só registros válidos");
    const set = render(
      <EventSettlements detail={buildEventDetail(part, "ev1")!} />,
    );
    expect(set).toContain("Sugestões indisponíveis");
    expect(set).not.toContain("Nenhum acerto sugerido");
  });
});
