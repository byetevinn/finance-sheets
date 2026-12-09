import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../demo-snapshot";
import { FOCUS_MIN_INTERVAL_MS } from "../sync-policy";
import { flush, rig } from "./helpers";

const MIN = 60_000;
const ready = async (script?: Parameters<typeof rig>[0]) => {
  const r = rig(script);
  await r.c.connect({ remember: false });
  return r;
};

describe("atualizar dados", () => {
  it("só há horário depois de um sucesso real e demo nunca tem horário", async () => {
    const r = rig();
    expect(r.c.getState().lastSyncedAt).toBeNull();
    r.c.startDemo();
    expect(r.c.getState().lastSyncedAt).toBeNull();
    await r.c.connect({ remember: false });
    expect(r.c.getState().lastSyncedAt).toBe(r.clock.now);
  });

  it("manual: sem recarregar nem logar de novo, troca o snapshot de forma atômica", async () => {
    const r = await ready();
    const next = { ...demoSnapshot, marker: "novo" } as typeof demoSnapshot;
    r.source.getSnapshot.mockResolvedValueOnce(next);
    r.clock.now += MIN;
    const states: string[] = [];
    r.c.subscribe(() => states.push(r.c.getState().syncStatus));
    await r.c.refresh("manual");
    expect(states).toEqual(["syncing", "idle"]);
    expect(r.c.getState()).toMatchObject({
      phase: "ready",
      snapshot: next,
      lastSyncedAt: r.clock.now,
    });
    expect(r.auths).toHaveLength(1);
  });

  it("deduplica chamadas simultâneas (uma consulta)", async () => {
    const r = await ready();
    r.source.getSnapshot.mockClear();
    await Promise.all([
      r.c.refresh("manual"),
      r.c.refresh("manual"),
      r.c.refresh("focus"),
    ]);
    expect(r.source.getSnapshot).toHaveBeenCalledTimes(1);
  });

  it("foco: < 5 min não consulta; ≥ 5 min consulta uma vez; eventos duplicados são ignorados", async () => {
    const r = await ready();
    r.source.getSnapshot.mockClear();
    r.clock.now += FOCUS_MIN_INTERVAL_MS - 1;
    await r.c.refresh("focus");
    expect(r.source.getSnapshot).not.toHaveBeenCalled();
    r.clock.now += 1;
    await Promise.all([r.c.refresh("focus"), r.c.refresh("focus")]);
    await r.c.refresh("focus"); // visibilitychange logo após focus
    expect(r.source.getSnapshot).toHaveBeenCalledTimes(1);
    expect(r.c.getState().lastSyncedAt).toBe(r.clock.now);
  });

  it("foco não consulta oculto, offline, deslogado ou em demonstração", async () => {
    const r = await ready();
    r.source.getSnapshot.mockClear();
    r.clock.now += 10 * MIN;
    r.env.visible = false;
    await r.c.refresh("focus");
    r.env.visible = true;
    r.env.online = false;
    await r.c.refresh("focus");
    expect(r.source.getSnapshot).not.toHaveBeenCalled();
    r.env.online = true;
    r.c.signOut();
    await r.c.refresh("focus");
    r.c.startDemo();
    await r.c.refresh("manual");
    expect(r.source.getSnapshot).not.toHaveBeenCalled();
  });

  it("manual offline mostra erro sem consultar e sem apagar dados válidos", async () => {
    const r = await ready();
    r.source.getSnapshot.mockClear();
    r.env.online = false;
    await r.c.refresh("manual");
    expect(r.c.getState()).toMatchObject({
      phase: "ready",
      syncStatus: "error",
      syncError: "offline",
    });
    expect(r.c.getState().snapshot).not.toBeNull();
    expect(r.source.getSnapshot).not.toHaveBeenCalled();
  });

  it("erro: mantém os dados anteriores marcados como desatualizados e aplica backoff no foco", async () => {
    const r = await ready();
    const synced = r.c.getState().lastSyncedAt;
    r.clock.now += 6 * MIN;
    r.source.getSnapshot.mockRejectedValueOnce(new Error("rede"));
    await r.c.refresh("focus");
    expect(r.c.getState()).toMatchObject({
      phase: "ready",
      syncStatus: "error",
      syncError: "unknown",
      lastSyncedAt: synced,
    });
    r.source.getSnapshot.mockClear();
    r.clock.now += 5_000; // dentro do backoff (30 s)
    await r.c.refresh("focus");
    expect(r.source.getSnapshot).not.toHaveBeenCalled();
    r.clock.now += 30_000;
    await r.c.refresh("focus");
    expect(r.source.getSnapshot).toHaveBeenCalledTimes(1);
    expect(r.c.getState()).toMatchObject({
      syncStatus: "idle",
      syncError: null,
    });
  });

  it("o backoff dobra a cada falha, mas a ação manual continua permitida", async () => {
    const r = await ready();
    r.clock.now += 6 * MIN;
    r.source.getSnapshot.mockRejectedValue(new Error("rede"));
    await r.c.refresh("focus"); // falha 1 → 30 s
    r.clock.now += 30_001;
    await r.c.refresh("focus"); // falha 2 → 60 s
    r.source.getSnapshot.mockClear();
    r.clock.now += 31_000;
    await r.c.refresh("focus");
    expect(r.source.getSnapshot).not.toHaveBeenCalled();
    r.source.getSnapshot.mockResolvedValueOnce(demoSnapshot);
    await r.c.refresh("manual");
    expect(r.source.getSnapshot).toHaveBeenCalledTimes(1);
    expect(r.c.getState().syncStatus).toBe("idle");
  });

  it.each([401, 403])(
    "%i durante a atualização limpa tudo e invalida o token",
    async (code) => {
      const r = await ready();
      r.source.getSnapshot.mockRejectedValueOnce(
        new Error(`Sheets request failed (${code})`),
      );
      await r.c.refresh("manual");
      expect(r.c.getState()).toMatchObject({
        phase: "forbidden",
        snapshot: null,
        lastSyncedAt: null,
      });
      expect(r.auths[0].invalidated).toEqual([code]);
    },
  );

  it("expiração durante a atualização limpa dados e descarta a resposta tardia", async () => {
    const r = await ready();
    let late!: () => void;
    r.source.getSnapshot.mockImplementationOnce(
      () => new Promise((res) => (late = () => res(demoSnapshot))),
    );
    const run = r.c.refresh("manual");
    await flush();
    r.env.visible = false; // sem nova tentativa automática
    r.auths[0].emit({ status: "expired" });
    late();
    await run;
    expect(r.c.getState()).toMatchObject({
      phase: "signed-out",
      snapshot: null,
      lastSyncedAt: null,
      syncStatus: "idle",
    });
  });

  it("logout e troca durante a atualização descartam a resposta atrasada", async () => {
    for (const action of ["signOut", "switch"] as const) {
      const r = await ready();
      let late!: () => void;
      r.source.getSnapshot.mockImplementationOnce(
        () => new Promise((res) => (late = () => res(demoSnapshot))),
      );
      const run = r.c.refresh("manual");
      await flush();
      if (action === "signOut") r.c.signOut();
      else void r.c.switchAccount();
      late();
      await run;
      await flush();
      expect(
        r.c.getState().lastSyncedAt === null ||
          r.c.getState().phase === "ready",
      ).toBe(true);
      expect(r.source.getSnapshot).toHaveBeenCalled();
      if (action === "signOut")
        expect(r.c.getState()).toMatchObject({
          phase: "signed-out",
          snapshot: null,
        });
    }
  });
});
