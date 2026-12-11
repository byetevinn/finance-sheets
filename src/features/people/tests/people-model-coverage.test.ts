import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { buildPeople } from "../lib/people-model";

const TODAY = "2026-12-07";
const withAvailability = (
  availability: SnapshotView["availability"],
): SnapshotView => ({ ...structuredClone(demoSnapshot), availability });

describe("posição bilateral × cobertura da fonte (v2.6)", () => {
  it("aba de recebíveis incompleta: lado receber indeterminado, nunca soma parcial; a pagar segue", () => {
    const base = buildPeople(structuredClone(demoSnapshot), TODAY);
    const ana = base.rows.find((r) => r.person.name === "Ana Exemplo")!;
    expect(ana.receivable.state).toBe("known");
    const s = withAvailability({
      unavailable: [],
      incomplete: ["debts"],
      diagnostics: [],
    });
    const row = buildPeople(s, TODAY).rows.find(
      (r) => r.person.id === ana.person.id,
    )!;
    expect(row.receivable.state).toBe("unknown");
    expect(row.receivable.cents).toBeNull();
    expect(row.netCents).toBeNull();
    expect(row.direction).toBeNull();
    expect(row.payable.state).toBe(ana.payable.state);
  });

  it("dependência transitiva (recibos incompletos) também torna o lado indeterminado", () => {
    const s = withAvailability({
      unavailable: [],
      incomplete: ["receipts"],
      diagnostics: [],
    });
    for (const r of buildPeople(s, TODAY).rows)
      if (r.receivable.state !== "unavailable") {
        expect(r.receivable.cents).toBeNull();
        expect(r.receivable.state).toBe("unknown");
      }
  });

  it("pagamentos incompletos: só o lado a pagar fica indeterminado", () => {
    const s = withAvailability({
      unavailable: [],
      incomplete: ["payments"],
      diagnostics: [],
    });
    for (const r of buildPeople(s, TODAY).rows) {
      expect(r.payable.cents).toBeNull();
      expect(r.receivable.state).toBe("known");
    }
  });
});
