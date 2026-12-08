import { describe, expect, it, vi } from "vitest";
import { fetchUserInfo, parseUserInfo, USERINFO_URL } from "../userinfo";
import { parseScopes } from "../google-auth";

const identity = {
  sub: "synthetic-sub",
  email: "fixture@example.com",
  email_verified: true,
};
const sheets = "https://www.googleapis.com/auth/spreadsheets.readonly";
const email = "https://www.googleapis.com/auth/userinfo.email";

describe("identidade e consentimento", () => {
  it("aceita somente identidade completa e verificada", () => {
    expect(parseUserInfo(identity)).toEqual({
      sub: identity.sub,
      email: identity.email,
    });
    for (const value of [
      null,
      {},
      { ...identity, email_verified: false },
      { ...identity, email: "invalid" },
      { ...identity, sub: "" },
    ])
      expect(parseUserInfo(value)).toBeNull();
  });
  it("verifica cada escopo concedido", () => {
    expect(parseScopes(`${sheets} openid ${email}`)).toEqual({
      sheets: true,
      identity: true,
    });
    expect(parseScopes(sheets)).toEqual({ sheets: true, identity: false });
    expect(parseScopes(`openid ${email}`)).toEqual({
      sheets: false,
      identity: true,
    });
    expect(parseScopes(undefined)).toEqual({ sheets: false, identity: false });
  });
  it("usa o mesmo bearer no cabeçalho sem cache e rejeita resposta inválida", async () => {
    const fetchFn = vi.fn(
      async () => new Response(JSON.stringify(identity), { status: 200 }),
    );
    expect(await fetchUserInfo("synthetic-token", { fetchFn })).toEqual({
      sub: identity.sub,
      email: identity.email,
    });
    expect(fetchFn).toHaveBeenCalledWith(
      USERINFO_URL,
      expect.objectContaining({
        headers: { Authorization: "Bearer synthetic-token" },
        cache: "no-store",
        credentials: "omit",
      }),
    );
    expect(
      await fetchUserInfo("synthetic-token", {
        fetchFn: async () => new Response("{}", { status: 403 }),
      }),
    ).toBeNull();
    expect(
      await fetchUserInfo("synthetic-token", {
        fetchFn: async () => new Response("invalid", { status: 200 }),
      }),
    ).toBeNull();
  });
});
