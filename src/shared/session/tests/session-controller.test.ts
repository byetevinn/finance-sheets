import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../demo-snapshot";
import type {
  AuthPort,
  AuthState,
  SessionServices,
  SourcePort,
} from "../ports";
import { SessionController } from "../session-controller";

class FakeAuth implements AuthPort {
  state: AuthState = { status: "signed-out" };
  listeners = new Set<(state: AuthState) => void>();
  invalidated: number[] = [];
  signedOut = 0;
  async authorize() {
    this.state = { status: "authorized" };
  }
  async getAccessToken() {
    return "token-ficticio";
  }
  signOut() {
    this.signedOut++;
  }
  getState() {
    return this.state;
  }
  invalidate(status: number) {
    this.invalidated.push(status);
  }
  subscribe(l: (state: AuthState) => void) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  emit(state: AuthState) {
    this.state = state;
    this.listeners.forEach((l) => l(state));
  }
}

function setup(source: SourcePort) {
  const auth = new FakeAuth();
  const services: SessionServices = {
    createAuth: () => auth,
    createSource: () => source,
  };
  const c = new SessionController(services);
  c.configure({
    clientId: "cliente-ficticio",
    spreadsheetId: "planilha-ficticia",
  });
  return { c, auth };
}

const ok: SourcePort = { getSnapshot: async () => demoSnapshot };

describe("sessão em memória", () => {
  it("demo não exige autenticação e expõe o snapshot fictício", () => {
    const c = new SessionController(null);
    c.startDemo();
    expect(c.getState()).toMatchObject({ phase: "ready", mode: "demo" });
    expect(c.getState().snapshot).toBe(demoSnapshot);
  });

  it("sem serviços ou configuração, o modo privado falha fechado", async () => {
    const c = new SessionController(null);
    await c.connect();
    expect(c.getState()).toMatchObject({ phase: "error", snapshot: null });
    const { c: c2 } = setup(ok);
    c2.configure({ clientId: "", spreadsheetId: "" });
    await c2.connect();
    expect(c2.getState().snapshot).toBeNull();
  });

  it("carrega após autorizar e só então expõe dados", async () => {
    const { c } = setup(ok);
    const phases: string[] = [];
    c.subscribe(() =>
      phases.push(
        `${c.getState().phase}:${c.getState().snapshot ? "dados" : "-"}`,
      ),
    );
    await c.connect({ remember: false });
    expect(phases).toEqual([
      "authorizing:-",
      "loading:-",
      "ready:dados",
      "ready:dados",
    ]);
  });

  it("403 vira acesso negado sem dados", async () => {
    const { c } = setup({
      getSnapshot: async () => {
        throw Object.assign(new Error("Forbidden"), { status: 403 });
      },
    });
    await c.connect();
    expect(c.getState()).toMatchObject({ phase: "forbidden", snapshot: null });
  });

  it("403 também invalida o token em memória e mantém o estado de acesso negado", async () => {
    const { c, auth } = setup({
      getSnapshot: async () => {
        throw new Error("Sheets request failed (403)");
      },
    });
    await c.connect();
    auth.emit({ status: "error", error: "Access denied (403)" });
    expect(auth.invalidated).toEqual([403]);
    expect(c.getState()).toMatchObject({ phase: "forbidden", snapshot: null });
  });

  it("erro genérico não mantém dados", async () => {
    const { c } = setup({
      getSnapshot: async () => Promise.reject(new Error("rede")),
    });
    await c.connect();
    expect(c.getState()).toMatchObject({ phase: "error", snapshot: null });
  });

  it("não publica mensagens privadas de falha da fonte ou autenticação", async () => {
    const { c, auth } = setup({
      getSnapshot: async () => {
        throw new Error("valor-ficticio-privado");
      },
    });
    await c.connect();
    expect(JSON.stringify(c.getState())).not.toContain(
      "valor-ficticio-privado",
    );
    auth.emit({ status: "error", error: "token-ficticio-privado" });
    expect(JSON.stringify(c.getState())).not.toContain(
      "token-ficticio-privado",
    );
  });

  it("token expirado limpa o snapshot", async () => {
    const { c, auth } = setup(ok);
    await c.connect();
    auth.emit({ status: "expired" });
    expect(c.getState()).toMatchObject({ phase: "signed-out", snapshot: null });
  });

  it("logout limpa o snapshot e encerra a autenticação", async () => {
    const { c, auth } = setup(ok);
    await c.connect();
    c.signOut();
    expect(c.getState().snapshot).toBeNull();
    expect(c.getState().phase).toBe("signed-out");
    expect(auth.signedOut).toBeGreaterThan(0);
  });

  it("resposta atrasada após logout não reexibe dados", async () => {
    let release: (v: typeof demoSnapshot) => void = () => {};
    const slow: SourcePort = {
      getSnapshot: () => new Promise((r) => (release = r)),
    };
    const { c } = setup(slow);
    const pending = c.connect();
    await Promise.resolve();
    await Promise.resolve();
    c.signOut();
    release(demoSnapshot);
    await pending;
    expect(c.getState().snapshot).toBeNull();
  });

  it("não usa armazenamento do navegador", async () => {
    const stored: string[] = [];
    const prev = (globalThis as { localStorage?: unknown }).localStorage;
    (globalThis as { localStorage?: unknown }).localStorage = {
      setItem: (k: string) => stored.push(k),
      getItem: () => null,
    };
    const { c } = setup(ok);
    await c.connect();
    c.signOut();
    (globalThis as { localStorage?: unknown }).localStorage = prev;
    expect(stored).toEqual([]);
  });
});
