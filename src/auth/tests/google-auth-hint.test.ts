import { afterEach, describe, expect, it, vi } from "vitest";
import { createGoogleAuth } from "../google-auth";

type Cfg = {
  login_hint?: string;
  prompt?: string;
  scope: string;
  callback: (r: {
    scope?: string;
    access_token?: string;
    expires_in?: number;
    error?: string;
  }) => void;
  error_callback: (e: { type?: string }) => void;
};

/** Explicit mock of the GIS callbacks. It proves this app's logic, NOT Google's real behaviour. */
function setup() {
  const cfgs: Cfg[] = [];
  const revoke = vi.fn();
  vi.stubGlobal("window", {
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (c: Cfg) => {
            cfgs.push(c);
            return { requestAccessToken: vi.fn() };
          },
          revoke,
        },
      },
    },
  });
  return { cfgs, revoke };
}

describe("Google auth: dica, prompt e motivos de falha", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("solicita somente os três escopos aprovados e só envia login_hint/prompt quando informados", () => {
    const m = setup();
    void createGoogleAuth("cliente")
      .authorize()
      .catch(() => {});
    expect(m.cfgs[0].scope).toBe(
      "https://www.googleapis.com/auth/spreadsheets.readonly openid https://www.googleapis.com/auth/userinfo.email",
    );
    expect(m.cfgs[0]).not.toHaveProperty("login_hint");
    expect(m.cfgs[0]).not.toHaveProperty("prompt");
    void createGoogleAuth("cliente")
      .authorize({ hint: "a@example.com", prompt: "none" })
      .catch(() => {});
    expect(m.cfgs[1]).toMatchObject({
      login_hint: "a@example.com",
      prompt: "none",
    });
    void createGoogleAuth("cliente")
      .authorize({ prompt: "" })
      .catch(() => {});
    expect(m.cfgs[2]).toHaveProperty("prompt", "");
    void createGoogleAuth("cliente")
      .authorize({ prompt: "select_account" })
      .catch(() => {});
    expect(m.cfgs[3]).not.toHaveProperty("login_hint");
  });

  it("sanitiza erros arbitrários do Google sem perder o motivo", async () => {
    const m = setup();
    const auth = createGoogleAuth("cliente");
    const pending = auth.authorize();
    m.cfgs[0].callback({ error: "dado privado sintético" });
    await expect(pending).rejects.toMatchObject({
      message: "Authorization failed",
      reason: "unknown",
    });
    expect(auth.getState()).toMatchObject({
      error: "Authorization failed",
      reason: "unknown",
    });
  });

  it.each([
    ["popup_failed_to_open", "popup-blocked", "signed-out"],
    ["popup_closed", "cancelled", "signed-out"],
    ["unknown", "unknown", "error"],
  ])("error_callback %s → %s", async (type, reason, status) => {
    const m = setup();
    const auth = createGoogleAuth("cliente");
    const p = auth.authorize({ prompt: "none" });
    m.cfgs[0].error_callback({ type });
    await expect(p).rejects.toMatchObject({ reason });
    expect(auth.getState()).toMatchObject({ status, reason });
  });

  it.each(["interaction_required", "login_required", "consent_required"])(
    "resposta %s → interação necessária (não é erro)",
    async (error) => {
      const m = setup();
      const auth = createGoogleAuth("cliente");
      const p = auth.authorize({ prompt: "none" });
      m.cfgs[0].callback({ error });
      await expect(p).rejects.toMatchObject({ reason: "interaction-required" });
      expect(auth.getState()).toMatchObject({
        status: "signed-out",
        reason: "interaction-required",
      });
    },
  );

  it("access_denied é erro; GIS indisponível é 'unavailable'", async () => {
    const m = setup();
    const auth = createGoogleAuth("cliente");
    const p = auth.authorize();
    m.cfgs[0].callback({ error: "access_denied" });
    await expect(p).rejects.toMatchObject({ reason: "denied" });
    expect(auth.getState().status).toBe("error");
    vi.stubGlobal("window", {});
    await expect(createGoogleAuth("c").authorize()).rejects.toMatchObject({
      reason: "unavailable",
    });
  });

  it("callback tardio de tentativa cancelada é ignorado e não vaza token", async () => {
    const m = setup();
    const auth = createGoogleAuth("cliente");
    const first = auth.authorize({ prompt: "none" });
    first.catch(() => {});
    auth.signOut({ revoke: false });
    m.cfgs[0].callback({ access_token: "tardio", expires_in: 3600 });
    await expect(auth.getAccessToken()).rejects.toThrow();
    expect(auth.getState().status).toBe("signed-out");
    expect(m.revoke).not.toHaveBeenCalled();
  });

  it("signOut revoga por padrão e não revoga com revoke:false", async () => {
    const m = setup();
    const auth = createGoogleAuth("cliente");
    const p = auth.authorize();
    m.cfgs[0].callback({
      scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
      access_token: "t1",
      expires_in: 3600,
    });
    await p;
    auth.signOut({ revoke: false });
    expect(m.revoke).not.toHaveBeenCalled();
    const p2 = auth.authorize();
    m.cfgs[1].callback({
      scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
      access_token: "t2",
      expires_in: 3600,
    });
    await p2;
    auth.signOut();
    expect(m.revoke).toHaveBeenCalledWith("t2", expect.any(Function));
  });
});
