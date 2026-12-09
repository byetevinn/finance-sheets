import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HiddenValues, VisibleValues } from "../../../../tests/helpers/privacy";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { AgendaCalendar } from "../AgendaCalendar";
import { AgendaDayPanel } from "../AgendaDayPanel";
import { kindKey } from "../AgendaRow";
import { addDays, daysInMonth, moveFocus } from "../lib/agenda-dates";
import { buildAgenda, summarizeDay } from "../lib/agenda-model";

const TODAY = "2026-12-09";
const agenda = buildAgenda(demoSnapshot, "2026-12", TODAY);
const cal = (
  W: typeof VisibleValues = VisibleValues,
  sel: string | null = "2026-12-10",
) =>
  renderToString(
    <LocaleContext.Provider value="pt-BR">
      <W>
        <AgendaCalendar
          month="2026-12"
          items={agenda.items}
          today={TODAY}
          selected={sel}
          focusDay={TODAY}
          onFocusDay={() => {}}
          onSelect={() => {}}
        />
      </W>
    </LocaleContext.Provider>,
  ).replace(/<!-- -->/g, "");

describe("F4: navegação acessível da grade", () => {
  it("setas atravessam semanas e meses; Home/End; PageUp/PageDown preservam o dia com limite", () => {
    expect(moveFocus("2026-12-31", "ArrowRight")).toBe("2027-01-01");
    expect(moveFocus("2026-12-01", "ArrowLeft")).toBe("2026-11-30");
    expect(moveFocus("2026-12-29", "ArrowDown")).toBe("2027-01-05");
    expect(moveFocus("2026-12-03", "ArrowUp")).toBe("2026-11-26");
    expect(moveFocus("2026-12-09", "Home")).toBe("2026-12-06"); // quarta → domingo
    expect(moveFocus("2026-12-09", "End")).toBe("2026-12-12"); // → sábado
    expect(moveFocus("2026-01-31", "PageDown")).toBe("2026-02-28");
    expect(moveFocus("2026-03-31", "PageUp")).toBe("2026-02-28");
    expect(moveFocus("2026-12-15", "PageDown")).toBe("2027-01-15");
    expect(daysInMonth("2028-02")).toBe(29);
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("grade ARIA: linhas/células, um único tabindex=0, dias vazios selecionáveis, hoje e seleção distintos", () => {
    const html = cal();
    expect(html).toContain('role="grid"');
    expect((html.match(/role="row"/g) ?? []).length).toBeGreaterThanOrEqual(5);
    expect((html.match(/role="gridcell"[^>]*tabindex="0"/g) ?? []).length).toBe(
      1,
    );
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-current="date"');
    // 31 dias, todos com nome acessível, inclusive os sem itens
    expect((html.match(/role="gridcell"[^>]*aria-label=/g) ?? []).length).toBe(
      31,
    );
    expect(html).toContain("Nenhum item neste dia");
    expect(html).toContain("selecionado");
    expect(html).toContain("hoje");
  });

  it("nomes acessíveis nunca carregam valores (nem com valores visíveis)", () => {
    for (const W of [VisibleValues, HiddenValues as typeof VisibleValues]) {
      const labels = [...cal(W).matchAll(/aria-label="([^"]*)"/g)].map(
        (m) => m[1],
      );
      expect(labels.length).toBeGreaterThan(0);
      expect(labels.join(" ")).not.toMatch(/R\$|\d,\d{2}/);
    }
  });

  it("células largas resumem receber e pagar separados; valores ocultos não aparecem na grade", () => {
    const visible = cal();
    expect(visible).toContain("R$");
    const hidden = cal(HiddenValues as typeof VisibleValues);
    expect(hidden.replace(/&nbsp;|\s/g, " ")).not.toMatch(
      /R\$\s*-?\d|\d{1,3}(\.\d{3})*,\d{2}/,
    );
  });

  it("painel do dia: só o dia selecionado; dia vazio e sem seleção têm mensagem", () => {
    const render = (day: string | null, items: typeof agenda.items) =>
      renderToString(
        <LocaleContext.Provider value="pt-BR">
          <VisibleValues>
            <AgendaDayPanel day={day} items={items} />
          </VisibleValues>
        </LocaleContext.Provider>,
      ).replace(/<!-- -->/g, "");
    const day10 = agenda.items.filter((i) => i.date === "2026-12-10");
    expect(render("2026-12-10", day10)).toContain("Empréstimo fictício");
    expect(render("2026-12-10", day10)).not.toContain("Aluguel");
    expect(render("2026-12-11", [])).toContain("Nenhum item neste dia");
    expect(render(null, [])).toContain("Selecione um dia");
  });

  it("resumo do dia: saldos por natureza, realizado ≠ quitado, eventos sem valor", () => {
    const nov = buildAgenda(demoSnapshot, "2026-11", TODAY).items;
    const d12 = summarizeDay(nov.filter((i) => i.date === "2026-11-12"));
    expect(d12.realized).toBe(1);
    expect(d12.settled).toBe(0);
    const d10 = summarizeDay(nov.filter((i) => i.date === "2026-11-10"));
    expect(d10.settled).toBe(1); // parcela i2 quitada, sem receber/pagar em aberto
    expect(d10.receivable.count).toBe(0);
    const dec15 = summarizeDay(
      agenda.items.filter((i) => i.date === "2026-12-15"),
    );
    expect(dec15.payable).toEqual({ count: 1, cents: 60_000 });
    expect(dec15.receivable.count).toBe(0);
  });

  it("rótulos distinguem parcela quitada de recebimento realizado", () => {
    const nov = buildAgenda(demoSnapshot, "2026-11", TODAY).items;
    expect(kindKey(nov.find((i) => i.id === "i:i2")!)).toBe(
      "agenda.kind.receivableSettled",
    );
    expect(kindKey(nov.find((i) => i.id === "r:r1")!)).toBe(
      "agenda.kind.receipt",
    );
    expect(kindKey(agenda.items[0])).toBe("agenda.kind.receivable");
  });
});

describe("células uniformes (#63 acabamento)", () => {
  const render = (month: string, sel: string | null, focus: string) =>
    renderToString(
      <LocaleContext.Provider value="pt-BR">
        <VisibleValues>
          <AgendaCalendar
            month={month}
            items={buildAgenda(demoSnapshot, month, TODAY).items}
            today={TODAY}
            selected={sel}
            focusDay={focus}
            onFocusDay={() => {}}
            onSelect={() => {}}
          />
        </VisibleValues>
      </LocaleContext.Provider>,
    );
  const sizeOf = (html: string) =>
    [...html.matchAll(/role="gridcell"[^>]*class="([^"]*)"/g)]
      .map((m) => m[1])
      .map((c) => c.match(/\bh-14\b[^"]*?@xl:h-\[6\.5rem\]/)?.[0] ?? "")
      .filter(Boolean);

  it("toda célula (vazia, lotada, hoje, selecionada) tem as mesmas dimensões fixas, em 4 a 6 semanas", () => {
    for (const month of ["2026-02", "2026-12", "2026-08"]) {
      const days = daysInMonth(month);
      const plain = render(month, null, `${month}-01`);
      const picked = render(month, `${month}-10`, `${month}-10`);
      expect(sizeOf(plain)).toHaveLength(days);
      expect(new Set(sizeOf(plain)).size).toBe(1);
      // selecionar não altera dimensões (só estado visual)
      expect(sizeOf(picked)).toEqual(sizeOf(plain));
    }
    expect(
      render("2026-08", null, "2026-08-01").match(/role="row"/g),
    ).toHaveLength(7); // cabeçalho + 6 semanas
    expect(
      render("2026-02", null, "2026-02-01").match(/role="row"/g),
    ).toHaveLength(5); // cabeçalho + 4 semanas
  });

  it("detalhe do dia: lista com altura limitada e rolagem própria, focável", () => {
    const html = renderToString(
      <LocaleContext.Provider value="pt-BR">
        <VisibleValues>
          <AgendaDayPanel day="2026-12-10" items={agenda.items} />
        </VisibleValues>
      </LocaleContext.Provider>,
    );
    expect(html).toContain("max-h-[26rem]");
    expect(html).toContain("overflow-y-auto");
    expect(html).toContain('tabindex="0"');
  });
});
