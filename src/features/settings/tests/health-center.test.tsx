import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { assembleSnapshot } from "../../../data/sheets/assemble-snapshot";
import { contractFor } from "../../../data/sheets/contract";
import { sheetSchemas } from "../../../data/sheets/schema";
import type { SheetKey } from "../../../domain/availability";
import { LocaleContext } from "../../../shared/i18n/locale-context";
import type { SessionState } from "../../../shared/session/ports";
import { SessionProvider } from "../../../shared/session/session-context";
import { SessionController } from "../../../shared/session/session-controller";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { HealthCenter } from "../health/HealthCenter";
import { buildHealth } from "../health/health-model";

function tables(invalidDebt: boolean) {
  const t: Record<string, unknown[][]> = {};
  for (const s of sheetSchemas) t[s.name] = [[...s.headers]];
  const put = (key: SheetKey, props: Record<string, unknown>) => {
    const c = contractFor(key);
    const row = Array<unknown>(c.headers.length).fill("");
    for (const [p, v] of Object.entries(props))
      row[c.fields.find((f) => f.property === p)!.column] = v;
    t[c.name].push(row);
  };
  put("people", { id: "PES-1" });
  put("debts", {
    id: "DIV-1",
    personId: "PES-1",
    originalCents: invalidDebt ? "texto" : 100,
    adjustmentCents: 0,
    receivedCents: 0,
    balanceCents: 100,
    scheduledCents: 0,
    undatedCents: 100,
    overdueCents: 0,
    status: "Em aberto",
  });
  return t;
}
const snapshot = (invalid: boolean) => {
  const t = tables(invalid);
  return assembleSnapshot(
    sheetSchemas.map((s) => ({
      key: s.key,
      sheet: s.name,
      ok: true as const,
      rows: t[s.name],
    })),
  );
};
const session = (over: Partial<SessionState>): SessionState => ({
  phase: "ready",
  mode: "private",
  snapshot: snapshot(false),
  error: null,
  lastSyncedAt: 1_000,
  lastFullSyncAt: 1_000,
  attempt: null,
  syncStatus: "idle",
  syncError: null,
  recovery: "idle",
  account: null,
  identityEmail: null,
  notice: null,
  ...over,
});

describe("modelo de saúde da integração (#166)", () => {
  it("saudável: sem problemas, atual e todas as áreas confiáveis", () => {
    const h = buildHealth(session({}))!;
    expect(h).toMatchObject({ state: "healthy", freshness: "current" });
    expect(h.problems).toEqual([]);
    expect(h.areas.every((a) => a.lists === "available")).toBe(true);
  });

  it("registro inválido: parcial, localizado e com telas dependentes; independentes preservadas", () => {
    const h = buildHealth(session({ snapshot: snapshot(true) }))!;
    expect(h.state).toBe("partial");
    expect(h.excluded).toBe(1);
    const p = h.problems[0];
    expect(p.diagnostic).toMatchObject({
      sheet: "Dívidas",
      field: "originalCents",
      locations: [{ row: 2, column: 8 }],
    });
    expect(p.lists).toEqual(
      expect.arrayContaining(["receivables", "dashboard"]),
    );
    expect(p.lists).not.toContain("payables");
    const area = (m: string) => h.areas.find((a) => a.module === m)!;
    expect(area("receivables")).toMatchObject({
      lists: "partial",
      totals: "indeterminate",
    });
    expect(area("payables")).toMatchObject({
      lists: "available",
      totals: "available",
    });
  });

  it("atualidade é eixo próprio: dados saudáveis podem estar desatualizados", () => {
    expect(buildHealth(session({ syncStatus: "error" }))!.freshness).toBe(
      "stale",
    );
    expect(buildHealth(session({ syncStatus: "syncing" }))!.freshness).toBe(
      "syncing",
    );
    expect(buildHealth(session({ syncStatus: "error" }))!.state).toBe(
      "healthy",
    );
  });

  it("tentativa rejeitada fica separada dos dados apresentados", () => {
    const rejected = snapshot(true).availability!;
    const h = buildHealth(
      session({
        syncStatus: "error",
        syncError: "rejected",
        attempt: { at: 2_000, outcome: "rejected", rejected },
      }),
    )!;
    expect(h.state).toBe("healthy"); // o que está apresentado é a leitura válida anterior
    expect(h.lastValidAt).toBe(1_000);
    expect(h.rejected).toEqual(rejected);
  });

  it("sem sessão privada pronta não há modelo (demonstração, saída, carregando)", () => {
    expect(
      buildHealth(session({ mode: "demo", snapshot: demoSnapshot })),
    ).toBeNull();
    expect(
      buildHealth(session({ phase: "loading", snapshot: null })),
    ).toBeNull();
  });
});

describe("central de saúde (renderização)", () => {
  const render = (locale: "pt-BR" | "en", over: Partial<SessionState>) => {
    const controller = new SessionController(null);
    const state = session(over);
    Object.defineProperty(controller, "getState", { value: () => state });
    return renderToString(
      <MemoryRouter>
        <LocaleContext.Provider value={locale}>
          <SessionProvider controller={controller}>
            <HealthCenter />
          </SessionProvider>
        </LocaleContext.Provider>
      </MemoryRouter>,
    );
  };

  it("PT e EN com localização A1, impacto e ação, sem valores nem IDs", () => {
    const pt = render("pt-BR", { snapshot: snapshot(true) });
    expect(pt).toContain("Saúde da integração");
    expect(pt).toContain("Parcial");
    expect(pt).toContain("H2"); // coluna física 8 → H, linha 2
    expect(pt).toContain("Atualizar agora");
    expect(pt).not.toMatch(/texto|DIV-1|PES-1/);
    const en = render("en", { snapshot: snapshot(true) });
    expect(en).toContain("Integration health");
    expect(en).toContain("Isolated record");
    expect(en).not.toMatch(/texto|DIV-1|PES-1/);
  });

  it("sem sessão privada não renderiza (acesso discreto, sem item de navegação)", () => {
    expect(render("pt-BR", { mode: "demo" })).toBe("");
  });
});
