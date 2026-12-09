import { describe, expect, it } from "vitest";
import { ACCOUNT_KEY } from "../account-preference";
import { flush, rig } from "./helpers";

const stale = { stale: true } as never;

describe("trocar conta durante conexão em andamento", () => {
  it("em loading: substitui, autoriza de novo e ignora a resposta tardia da conta antiga", async () => {
    const r = rig(() => "ok");
    let late!: () => void;
    r.source.getSnapshot.mockImplementationOnce(
      () => new Promise((res) => (late = () => res(stale))),
    );
    const first = r.c.connect({ remember: true });
    await flush();
    expect(r.c.getState().phase).toBe("loading");
    await r.c.switchAccount();
    late();
    await first;
    expect(r.auths).toHaveLength(2);
    expect(r.auths[0].signOuts).toEqual([{ revoke: false }]);
    expect(r.auths[1].calls).toEqual([{ prompt: "select_account" }]);
    const s = r.c.getState();
    expect(s.phase).toBe("ready");
    expect(s.snapshot).not.toBe(stale);
  });

  it("em authorizing: substitui sem concorrer autorizações e ignora o callback tardio", async () => {
    let created = 0;
    const r = rig(() => (created++ === 0 ? "hang" : "ok"));
    void r.c.connect({ remember: true });
    await flush();
    expect(r.c.getState().phase).toBe("authorizing");
    await r.c.switchAccount();
    expect(r.auths).toHaveLength(2);
    expect(r.auths[0].signOuts).toEqual([{ revoke: false }]);
    expect(r.c.getState().phase).toBe("ready");
    expect(r.c.getState().snapshot).not.toBeNull();
    // The old attempt never resolves; the new one's preference is the only one kept (opt-out first).
    expect(r.storage.data.get(ACCOUNT_KEY)).toBeUndefined();
  });

  it("connect geral continua deduplicado em authorizing/loading", async () => {
    const r = rig(() => "hang");
    void r.c.connect();
    await flush();
    await r.c.connect();
    expect(r.auths).toHaveLength(1);
  });

  it("logout durante a troca em andamento não deixa a resposta tardia reabrir dados", async () => {
    const r = rig(() => "ok");
    let late!: () => void;
    r.source.getSnapshot.mockImplementationOnce(
      () => new Promise((res) => (late = () => res(stale))),
    );
    const first = r.c.connect({ remember: true });
    await flush();
    const sw = r.c.switchAccount();
    r.c.signOut();
    late();
    await first;
    await sw;
    expect(r.c.getState().snapshot).toBeNull();
    expect(r.c.getState().phase).toBe("signed-out");
  });
});
