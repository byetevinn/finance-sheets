import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { buildAgenda } from "../lib/agenda-model";
import { uncertainInstallments } from "../lib/agenda-plans";

const TODAY = "2026-12-09";
const base = demoSnapshot.installments.find((i) => i.id === "i3")!;
const withInst = (
  extra: Partial<typeof base>[],
  drop: string[] = [],
): SnapshotView => ({
  ...demoSnapshot,
  installments: [
    ...demoSnapshot.installments.filter((i) => !drop.includes(i.id)),
    ...extra.map((e, n) => ({ ...base, id: `x${n}`, ...e })),
  ],
});
const dec = (s: SnapshotView) => buildAgenda(s, "2026-12", TODAY);

describe("F2: planos incertos na agenda (conservador, sem omitir)", () => {
  it("fixture canônica: nenhuma parcela incerta", () => {
    expect(uncertainInstallments(demoSnapshot).size).toBe(0);
    expect(dec(demoSnapshot).totals.uncertainCount).toBe(0);
  });

  it("estado do plano desconhecido: listado, sinalizado e fora dos totais (nunca ativo comprovado)", () => {
    const s = withInst([], []);
    s.installments = s.installments.map((i) =>
      i.id === "i3" ? { ...i, planState: "estado-novo-desconhecido" } : i,
    );
    const a = dec(s);
    const it3 = a.items.find((x) => x.id === "i:i3")!;
    expect(it3.uncertain).toBe("unknownState");
    expect(a.totals.uncertainCount).toBeGreaterThan(0);
    // i3 (50.000) e as demais parcelas do mesmo débito saem do total; i7 (outro débito) permanece
    expect(a.totals.receivableCents).toBe(120_000 + 70_000);
  });

  it("estado vazio/null também é indeterminado, mas parcela quitada de estado incerto não conta", () => {
    const s = withInst([], []);
    s.installments = s.installments.map((i) =>
      i.id === "i7"
        ? { ...i, planState: null }
        : i.id === "i2"
          ? { ...i, planState: null }
          : i,
    );
    const m = uncertainInstallments(s);
    expect(m.get("i7")).toBe("unknownState");
    expect(m.has("i2")).toBe(false); // saldo zero: não contribui a nenhum total
  });

  it("versões ativas concorrentes (replanejamento mal marcado) → divergente, sem dupla contagem no total", () => {
    const s = withInst([
      {
        id: "dup",
        version: 2,
        number: 3,
        balanceCents: 50_000,
        planState: "active",
      },
    ]);
    const m = uncertainInstallments(s);
    expect(m.get("i3")).toBe("divergent");
    expect(m.get("dup")).toBe("divergent");
    const a = dec(s);
    expect(a.items.filter((x) => x.date === "2026-12-10")).toHaveLength(2); // ambas listadas
    expect(a.totals.receivableCents).toBe(120_000 + 70_000); // nenhuma entra no total
  });

  it("linhas duplicadas (mesma versão e número) → divergente", () => {
    const s = withInst([
      { id: "dup2", version: base.version, number: base.number },
    ]);
    expect(uncertainInstallments(s).get("dup2")).toBe("divergent");
  });

  it("versão substituída (inativa) é ignorada: replanejamento correto continua certo", () => {
    const s = withInst([{ id: "old", version: 0, planState: "superseded" }]);
    expect(uncertainInstallments(s).size).toBe(0);
    expect(dec(s).items.filter((x) => x.date === "2026-12-10")).toHaveLength(1);
  });

  it("plano que não explica o saldo da dívida → divergente (mesma invariante do resumo copiável)", () => {
    const s: SnapshotView = {
      ...demoSnapshot,
      debts: demoSnapshot.debts.map((d) =>
        d.id === "d1" ? { ...d, balanceCents: 999 } : d,
      ),
    };
    expect(uncertainInstallments(s).get("i3")).toBe("divergent");
  });

  it("saldo nulo: mantém o item, total desconhecido (nunca zero) e plano não declarado divergente", () => {
    const s = withInst([]);
    s.installments = s.installments.map((i) =>
      i.id === "i3" ? { ...i, balanceCents: null } : i,
    );
    expect(dec(s).totals.receivableCents).toBeNull();
    expect(uncertainInstallments(s).has("i3")).toBe(false);
  });

  it("não inventa data: parcela incerta sem data fica no bloco sem prazo, não em um dia", () => {
    const s = withInst([]);
    s.installments = s.installments.map((i) =>
      i.id === "i6" ? { ...i, planState: "???" } : i,
    );
    const a = dec(s);
    const u = a.undated.find((x) => x.id === "i:i6")!;
    expect(u.date).toBeNull();
    expect(u.uncertain).toBe("unknownState");
  });
});
