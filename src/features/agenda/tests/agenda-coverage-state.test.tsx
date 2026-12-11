import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VisibleValues } from "../../../../tests/helpers/privacy";
import { assembleSnapshot } from "../../../data/sheets/assemble-snapshot";
import { contractFor } from "../../../data/sheets/contract";
import { sheetSchemas } from "../../../data/sheets/schema";
import { generateLab } from "../../../data/lab/lab-seeds";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import type { SheetKey } from "../../../domain/availability";
import { AgendaView } from "../AgendaView";
import { buildAgenda, summarizeDay } from "../lib/agenda-model";

type Tables = Record<string, unknown[][]>;
const assemble = (tables: Tables) =>
  assembleSnapshot(
    sheetSchemas.map((s) => ({
      key: s.key,
      sheet: s.name,
      ok: true as const,
      rows: tables[s.name],
    })),
  );
const fresh = () =>
  structuredClone(generateLab("complete", { seed: 1 }).tables);
function invalidate(tables: Tables, key: SheetKey, property: string) {
  const c = contractFor(key);
  const col = c.fields.find((f) => f.property === property)!.column;
  const row = tables[c.name].findIndex(
    (r, i) =>
      i > 0 &&
      (key !== "payments" ||
        r[c.fields.find((f) => f.property === "payableId")!.column]),
  );
  tables[c.name][row][col] = "texto";
}
const TODAY = "2026-12-31";
const monthsOf = (items: { date: string | null }[]) =>
  [
    ...new Set(items.map((i) => i.date?.slice(0, 7)).filter(Boolean)),
  ] as string[];

describe("F03-R1: estado financeiro indeterminado na agenda", () => {
  it("pagamento inválido: conta associada fica indeterminada, visível e sem atraso", () => {
    const s = assemble(
      (() => {
        const t = fresh();
        invalidate(t, "payments", "amountCents");
        return t;
      })(),
    );
    const flagged = s.payables.filter(
      (p) => p.balanceCents === null && p.paidCents === null,
    );
    expect(flagged.length).toBeGreaterThan(0);
    for (const month of monthsOf(flagged.map((p) => ({ date: p.dueDate })))) {
      const agenda = buildAgenda(s, month, TODAY);
      const items = agenda.items.filter(
        (i) => i.kind === "payable" && i.uncertain === "coverage",
      );
      expect(items.length).toBeGreaterThan(0);
      for (const it of items) {
        expect(it.status).toBe("unknown");
        expect(it.amountCents).toBeNull();
        expect(it.date).not.toBeNull();
        expect(it.settled).toBe(false);
      }
      const sum = summarizeDay(items, agenda.known);
      expect(sum.overdue).toBe(false);
      expect(sum.uncertain).toBe(items.length);
      // Com outra obrigação comprovadamente atrasada no dia, o alerta volta.
      const overdue = {
        ...items[0],
        id: "x",
        status: "overdue" as const,
        uncertain: null,
      };
      expect(summarizeDay([...items, overdue], agenda.known).overdue).toBe(
        true,
      );
    }
  });

  it("recebimento inválido: parcela indeterminada; datas vencida/futura/ausente preservadas", () => {
    const t = fresh();
    invalidate(t, "receipts", "amountCents");
    const s = assemble(t);
    const flagged = s.installments.filter((i) => i.balanceCents === null);
    expect(flagged.length).toBeGreaterThan(0);
    let seen = 0;
    for (const month of monthsOf(flagged.map((i) => ({ date: i.dueDate })))) {
      for (const today of ["2020-01-01", TODAY]) {
        const a = buildAgenda(s, month, today);
        for (const it of [...a.items, ...a.undated]) {
          if (it.uncertain !== "coverage") continue;
          seen++;
          expect(it.status).toBe("unknown");
          expect(it.settled).toBe(false);
        }
        expect(
          summarizeDay(
            a.items.filter((i) => i.uncertain === "coverage"),
            a.known,
          ).overdue,
        ).toBe(false);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("obrigação incerta sem data permanece visível e indeterminada", () => {
    const t = fresh();
    invalidate(t, "payments", "amountCents");
    const s = assemble(t);
    const dueCol = contractFor("payables").fields.find(
      (f) => f.property === "dueDate",
    )!;
    void dueCol;
    const undatedSnapshot = {
      ...s,
      payables: s.payables.map((p) =>
        p.balanceCents === null ? { ...p, dueDate: null } : p,
      ),
    };
    const a = buildAgenda(undatedSnapshot, "2026-12", TODAY);
    const u = a.undated.filter((i) => i.uncertain === "coverage");
    expect(u.length).toBeGreaterThan(0);
    expect(u.every((i) => i.status === "unknown")).toBe(true);
  });

  it("saudável e recuperação: classificação normal, sem indeterminados", () => {
    const s = assemble(fresh());
    for (const month of monthsOf(
      s.payables.map((p) => ({ date: p.dueDate })),
    )) {
      const a = buildAgenda(s, month, TODAY);
      expect(a.items.some((i) => i.status === "unknown")).toBe(false);
    }
    const kinds = new Set(
      buildAgenda(
        s,
        s.payables.find((p) => p.dueDate)!.dueDate!.slice(0, 7),
        TODAY,
      ).items.map((i) => i.status),
    );
    expect(kinds.has("unknown")).toBe(false);
  });

  it("apresentação PT/EN: rótulo indeterminado, sem selo de atraso para o item incerto", () => {
    const t = fresh();
    invalidate(t, "payments", "amountCents");
    const s = assemble(t);
    const flagged = s.payables.find(
      (p) => p.balanceCents === null && p.dueDate,
    )!;
    const render = (locale: "pt-BR" | "en") =>
      renderToString(
        <LocaleContext.Provider value={locale}>
          <VisibleValues>
            <AgendaView
              snapshot={{
                ...s,
                payables: [flagged],
                installments: [],
                receipts: [],
                payments: [],
                events: [],
              }}
              today={flagged.dueDate!}
            />
          </VisibleValues>
        </LocaleContext.Provider>,
      ).replace(/<!-- -->/g, "");
    expect(render("pt-BR")).toContain("Indeterminado");
    expect(render("en")).toContain("Undetermined");
    expect(render("pt-BR")).not.toContain("Em atraso");
    expect(render("en")).not.toContain("Overdue");
  });
});
