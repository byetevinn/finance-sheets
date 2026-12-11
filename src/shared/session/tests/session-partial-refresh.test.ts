import { describe, expect, it } from "vitest";
import type { SnapshotAvailability } from "../../../domain/availability";
import { demoSnapshot } from "../demo-snapshot";
import { nextBackoff } from "../sync-policy";
import { rig } from "./helpers";

const MIN = 60_000;
const diag = {
  sheet: "Histórico",
  field: null,
  category: "missing_field",
  severity: "error" as const,
  action: "check_sheet" as const,
};
const withAvailability = (a: SnapshotAvailability, marker: string) =>
  ({ ...demoSnapshot, availability: a, marker }) as typeof demoSnapshot;
/** Registro isolado (cobertura parcial): coerente, aceito e sinalizado. */
const isolated = withAvailability(
  {
    unavailable: [],
    incomplete: ["debts"],
    diagnostics: [
      { ...diag, sheet: "Dívidas", category: "invalid_row", scope: "record" },
    ],
  },
  "isolado",
);
/** Aba que antes estava disponível e agora falhou: regressão, rejeitada. */
const lostHistory = withAvailability(
  { unavailable: ["history"], diagnostics: [diag] },
  "perdeu-historico",
);
const ready = async () => {
  const r = rig();
  await r.c.connect({ remember: false });
  return r;
};

describe("atualização parcial e recuperação (#167)", () => {
  it("conexão inicial integral registra horário integral e tentativa ok", async () => {
    const r = await ready();
    expect(r.c.getState()).toMatchObject({
      lastSyncedAt: r.clock.now,
      lastFullSyncAt: r.clock.now,
      attempt: { at: r.clock.now, outcome: "ok", rejected: null },
    });
  });

  it("parcial seguro (registro isolado) substitui, sinaliza e não renova o horário integral", async () => {
    const r = await ready();
    const full = r.clock.now;
    r.clock.now += 3 * MIN;
    r.source.getSnapshot.mockResolvedValueOnce(isolated);
    await r.c.refresh("manual");
    expect(r.c.getState()).toMatchObject({
      snapshot: isolated,
      lastSyncedAt: r.clock.now,
      lastFullSyncAt: full,
      syncStatus: "idle",
      attempt: { outcome: "partial", rejected: null },
    });
  });

  it("parcial rejeitado: mantém o último snapshot inteiro, desatualizado, com diagnóstico separado", async () => {
    const r = await ready();
    const before = r.c.getState();
    r.clock.now += 3 * MIN;
    r.source.getSnapshot.mockResolvedValueOnce(lostHistory);
    await r.c.refresh("manual");
    const s = r.c.getState();
    expect(s.snapshot).toBe(before.snapshot); // nada de outra leitura misturado
    expect(s).toMatchObject({
      phase: "ready",
      syncStatus: "error",
      syncError: "rejected",
      lastSyncedAt: before.lastSyncedAt, // horário da última leitura válida preservado
      lastFullSyncAt: before.lastFullSyncAt,
      attempt: { at: r.clock.now, outcome: "rejected" },
    });
    expect(s.attempt?.rejected).toEqual({
      unavailable: ["history"],
      diagnostics: [diag],
    });
    expect(s.snapshot?.availability?.diagnostics ?? []).toEqual([]);
  });

  it("diagnóstico da tentativa rejeitada só carrega campos estruturais", async () => {
    const r = await ready();
    const dirty = withAvailability(
      {
        unavailable: ["history"],
        diagnostics: [
          { ...diag, valor: "SEGREDO", id: "DIV-1" } as unknown as typeof diag,
        ],
      },
      "sujo",
    );
    r.source.getSnapshot.mockResolvedValueOnce(dirty);
    await r.c.refresh("manual");
    expect(JSON.stringify(r.c.getState().attempt)).not.toMatch(/SEGREDO|DIV-1/);
  });

  it("aba que já estava indisponível não impede atualizar as demais", async () => {
    const r = rig();
    r.source.getSnapshot.mockResolvedValueOnce(lostHistory);
    await r.c.connect({ remember: false });
    const next = withAvailability(lostHistory.availability!, "novo");
    r.clock.now += MIN;
    r.source.getSnapshot.mockResolvedValueOnce(next);
    await r.c.refresh("manual");
    expect(r.c.getState()).toMatchObject({
      snapshot: next,
      syncStatus: "idle",
      attempt: { outcome: "partial" },
    });
  });

  it("corrigir o dado e atualizar restaura a leitura integral", async () => {
    const r = await ready();
    r.source.getSnapshot.mockResolvedValueOnce(lostHistory);
    await r.c.refresh("manual");
    expect(r.c.getState().syncError).toBe("rejected");
    r.clock.now += MIN;
    const fixed = {
      ...demoSnapshot,
      marker: "corrigido",
    } as typeof demoSnapshot;
    r.source.getSnapshot.mockResolvedValueOnce(fixed);
    await r.c.refresh("manual");
    expect(r.c.getState()).toMatchObject({
      snapshot: fixed,
      syncStatus: "idle",
      syncError: null,
      lastFullSyncAt: r.clock.now,
      attempt: { outcome: "ok", rejected: null },
    });
  });

  it("falha temporária e offline registram a tentativa sem tocar nos dados", async () => {
    const r = await ready();
    const before = r.c.getState();
    r.source.getSnapshot.mockRejectedValueOnce(new Error("rede"));
    await r.c.refresh("manual");
    expect(r.c.getState()).toMatchObject({
      snapshot: before.snapshot,
      lastSyncedAt: before.lastSyncedAt,
      syncError: "unknown",
      attempt: { outcome: "failed" },
    });
    r.env.online = false;
    r.clock.now += 1;
    await r.c.refresh("manual");
    expect(r.c.getState()).toMatchObject({
      syncError: "offline",
      attempt: { outcome: "offline" },
    });
  });

  it("rejeição aplica backoff ao foco, mas a ação manual continua permitida", async () => {
    const r = await ready();
    r.clock.now += 10 * MIN;
    r.source.getSnapshot.mockResolvedValueOnce(lostHistory);
    await r.c.refresh("focus");
    r.source.getSnapshot.mockClear();
    r.clock.now += nextBackoff(1) - 1;
    await r.c.refresh("focus");
    expect(r.source.getSnapshot).not.toHaveBeenCalled();
    await r.c.refresh("manual");
    expect(r.source.getSnapshot).toHaveBeenCalledTimes(1);
  });

  it("logout durante a atualização descarta a resposta e não restaura dados nem diagnóstico", async () => {
    const r = await ready();
    let resolve!: (s: typeof demoSnapshot) => void;
    r.source.getSnapshot.mockImplementationOnce(
      () => new Promise((res) => (resolve = res)),
    );
    const pending = r.c.refresh("manual");
    r.c.signOut();
    resolve(lostHistory);
    await pending;
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
      attempt: null,
      lastSyncedAt: null,
    });
  });

  it("troca de sessão em voo: a resposta tardia da sessão antiga não entra na nova", async () => {
    const r = await ready();
    let resolve!: (s: typeof demoSnapshot) => void;
    r.source.getSnapshot.mockImplementationOnce(
      () => new Promise((res) => (resolve = res)),
    );
    const pending = r.c.refresh("manual");
    r.source.getSnapshot.mockResolvedValueOnce(
      withAvailability({ unavailable: [], diagnostics: [] }, "sessao-nova"),
    );
    await r.c.switchAccount();
    resolve(isolated);
    await pending;
    expect((r.c.getState().snapshot as { marker?: string }).marker).toBe(
      "sessao-nova",
    );
    expect(r.c.getState().attempt?.outcome).toBe("ok");
  });

  it("autorização que deixou de valer descarta a resposta mesmo sem evento de expiração", async () => {
    const r = await ready();
    let resolve!: (s: typeof demoSnapshot) => void;
    r.source.getSnapshot.mockImplementationOnce(
      () => new Promise((res) => (resolve = res)),
    );
    const pending = r.c.refresh("manual");
    r.auths[0].state = { status: "expired" }; // sem notificar assinantes
    resolve(isolated);
    await pending;
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
      attempt: null,
    });
  });

  it("401/403 na atualização apaga dados, tentativa e diagnóstico", async () => {
    const r = await ready();
    r.source.getSnapshot.mockRejectedValueOnce(
      Object.assign(new Error("Sheets request failed (403)"), { status: 403 }),
    );
    await r.c.refresh("manual");
    expect(r.c.getState()).toMatchObject({
      phase: "forbidden",
      snapshot: null,
      attempt: null,
      lastSyncedAt: null,
    });
  });

  it("nada da leitura é persistido: só a preferência mínima de conta existe no armazenamento", async () => {
    const r = rig();
    await r.c.connect({ remember: true });
    r.source.getSnapshot.mockResolvedValueOnce(lostHistory);
    await r.c.refresh("manual");
    const stored = JSON.stringify([...r.storage.data.values()]);
    expect(stored).not.toMatch(/history|Histórico|perdeu|attempt|diagnostics/);
  });
});
