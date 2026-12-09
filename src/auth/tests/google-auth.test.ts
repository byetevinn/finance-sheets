import { afterEach, describe, expect, it, vi } from "vitest";
import { createGoogleAuth } from "../google-auth";

describe("Google auth", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  function setup() {
    let callback!: (response: {
      scope?: string;
      access_token?: string;
      expires_in?: number;
      error?: string;
    }) => void;
    let errorCallback!: (error: { type?: string }) => void;
    const revoke = vi.fn();
    const init = vi.fn((config) => {
      callback = config.callback;
      errorCallback = config.error_callback;
      return { requestAccessToken: vi.fn() };
    });
    vi.stubGlobal("window", {
      google: { accounts: { oauth2: { initTokenClient: init, revoke } } },
    });
    return {
      init,
      revoke,
      respond: (value: Parameters<typeof callback>[0]) => callback(value),
      fail: (type: string) => errorCallback({ type }),
    };
  }
  it("keeps the token in memory, expires and notifies", async () => {
    vi.useFakeTimers();
    const mock = setup();
    const auth = createGoogleAuth("client-example");
    const listener = vi.fn();
    auth.subscribe(listener);
    const pending = auth.authorize();
    expect(mock.init.mock.calls[0][0].scope).toBe(
      "https://www.googleapis.com/auth/spreadsheets.readonly openid https://www.googleapis.com/auth/userinfo.email",
    );
    mock.respond({
      scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
      access_token: "synthetic-token",
      expires_in: 1,
    });
    await pending;
    expect(await auth.getAccessToken()).toBe("synthetic-token");
    vi.advanceTimersByTime(1000);
    expect(auth.getState().status).toBe("expired");
    await expect(auth.getAccessToken()).rejects.toThrow();
    expect(listener).toHaveBeenLastCalledWith({ status: "expired" });
  });
  it("clears access on 401, 403 and logout", async () => {
    const mock = setup();
    const auth = createGoogleAuth("client-example");
    for (const status of [401, 403]) {
      const pending = auth.authorize();
      mock.respond({
        scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
        access_token: "synthetic-token",
        expires_in: 60,
      });
      await pending;
      auth.invalidate(status);
      await expect(auth.getAccessToken()).rejects.toThrow();
      expect(auth.getState().status).toBe("error");
    }
    const pending = auth.authorize();
    mock.respond({
      scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
      access_token: "synthetic-token",
      expires_in: 60,
    });
    await pending;
    auth.signOut();
    expect(mock.revoke).toHaveBeenCalledOnce();
    expect(auth.getState().status).toBe("signed-out");
  });
  it("handles popup cancellation and ignores responses after logout", async () => {
    const mock = setup();
    const auth = createGoogleAuth("client-example");
    const pending = auth.authorize();
    mock.fail("popup_closed");
    await expect(pending).rejects.toMatchObject({ reason: "cancelled" });
    const second = auth.authorize();
    auth.signOut();
    await expect(second).rejects.toThrow("cancelled");
    mock.respond({
      scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
      access_token: "synthetic-token",
      expires_in: 60,
    });
    expect(auth.getState().status).toBe("signed-out");
  });
});
