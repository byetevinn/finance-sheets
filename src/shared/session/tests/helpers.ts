import { vi } from "vitest";
import { demoSnapshot } from "../demo-snapshot";
import {
  createAccountStore,
  type AccountStorage,
  type AccountStore,
} from "../account-preference";
import type {
  AccountIdentity,
  AuthFailure,
  AuthPort,
  AuthState,
  AuthorizeOptions,
  SessionServices,
  SourcePort,
} from "../ports";
import { SessionController } from "../session-controller";

export class AuthFail extends Error {
  constructor(
    message: string,
    readonly reason: AuthFailure,
  ) {
    super(message);
  }
}

/** Scriptable auth double. `script` decides each authorize() outcome; never a real Google call. */
export const IDENT: AccountIdentity = {
  sub: "sub-111",
  email: "pessoa.ficticia@example.com",
};

export class FakeAuth implements AuthPort {
  identityOf: () => Promise<AccountIdentity | null> = async () => IDENT;
  async identity() {
    return this.identityOf();
  }
  state: AuthState = { status: "signed-out" };
  listeners = new Set<(s: AuthState) => void>();
  calls: AuthorizeOptions[] = [];
  signOuts: Array<{ revoke?: boolean } | undefined> = [];
  invalidated: number[] = [];
  pending: Array<() => void> = [];
  script: (n: number) => "ok" | AuthFailure | "hang" = () => "ok";
  async authorize(options: AuthorizeOptions = {}) {
    this.calls.push(options);
    const outcome = this.script(this.calls.length);
    if (outcome === "hang") return new Promise<void>(() => {});
    if (outcome !== "ok") {
      const soft = ["cancelled", "popup-blocked", "interaction-required"];
      this.emit(
        soft.includes(outcome)
          ? { status: "signed-out", reason: outcome }
          : { status: "error", error: outcome, reason: outcome },
      );
      throw new AuthFail(outcome, outcome);
    }
    this.state = { status: "authorized" };
  }
  async getAccessToken() {
    return "token-ficticio";
  }
  signOut(options?: { revoke?: boolean }) {
    this.signOuts.push(options);
  }
  getState() {
    return this.state;
  }
  invalidate(status: number) {
    this.invalidated.push(status);
  }
  subscribe(l: (s: AuthState) => void) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  emit(state: AuthState) {
    this.state = state;
    this.listeners.forEach((l) => l(state));
  }
}

export class MemoryStorage implements AccountStorage {
  data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, v);
  removeItem = (k: string) => void this.data.delete(k);
}

export interface Rig {
  c: SessionController;
  /** Every auth created by createAuth, oldest first. */
  auths: FakeAuth[];
  storage: MemoryStorage;
  store: AccountStore;
  clock: { now: number };
  env: { online: boolean; visible: boolean };
  source: { getSnapshot: ReturnType<typeof vi.fn> };
  /** What UserInfo "returns" for the next authorizations (null = unavailable). */
  ident: { value: AccountIdentity | null; hang: boolean };
}

export function rig(
  script: FakeAuth["script"] = () => "ok",
  opts: {
    storage?: MemoryStorage;
    source?: SourcePort;
    events?: Parameters<typeof createAccountStore>[1];
  } = {},
): Rig {
  const storage = opts.storage ?? new MemoryStorage();
  const store = createAccountStore(storage, opts.events);
  const auths: FakeAuth[] = [];
  const source = { getSnapshot: vi.fn(async () => demoSnapshot) };
  const services: SessionServices = {
    createAuth: () => {
      const a = new FakeAuth();
      a.script = script;
      a.identityOf = () =>
        ident.hang ? new Promise(() => {}) : Promise.resolve(ident.value);
      auths.push(a);
      return a;
    },
    createSource: () => opts.source ?? source,
    prepare: async () => {},
  };
  const ident = { value: IDENT as AccountIdentity | null, hang: false };
  const clock = { now: 1_000_000 };
  const env = { online: true, visible: true };
  const c = new SessionController(
    services,
    {
      status: "ok",
      config: {
        clientId: "cliente-ficticio",
        spreadsheetId: "planilha-ficticia",
      },
    },
    {
      accounts: store,
      now: () => clock.now,
      online: () => env.online,
      visible: () => env.visible,
    },
  );
  return { c, auths, storage, store, clock, env, source, ident };
}

export const flush = () => new Promise((r) => setTimeout(r, 0));
export const HINT = "pessoa.ficticia@example.com";
export const VERIFIED = {
  v: 2,
  kind: "remember",
  sub: IDENT.sub,
  label: "p•••@example.com",
};
