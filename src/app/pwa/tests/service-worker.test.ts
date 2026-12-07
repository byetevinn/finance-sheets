import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const SW = readFileSync("public/sw.js", "utf8");

type Handler = (event: Record<string, unknown>) => void;

function load() {
  const handlers = new Map<string, Handler>();
  const stored: string[] = [];
  const cache = {
    addAll: async (urls: string[]) => void stored.push(...urls),
    put: async (req: unknown) =>
      void stored.push(
        typeof req === "string" ? req : (req as { url: string }).url,
      ),
  };
  const caches = {
    open: async () => cache,
    match: async () => undefined,
    keys: async () => ["fs-shell-v0", "fs-shell-v1"],
    delete: async () => true,
  };
  const self = {
    location: { origin: "https://exemplo.test" },
    addEventListener: (type: string, h: Handler) => handlers.set(type, h),
    clients: { claim: async () => {} },
    skipWaiting: () => {},
  };
  vm.runInNewContext(SW, {
    self,
    caches,
    fetch: async () => new Response("ok"),
    URL,
    Promise,
  });
  return { handlers, stored };
}

function request(
  url: string,
  init: { method?: string; auth?: boolean; mode?: string } = {},
) {
  return {
    url,
    method: init.method ?? "GET",
    mode: init.mode ?? "no-cors",
    headers: { has: (n: string) => !!init.auth && n === "Authorization" },
  };
}

function fire(h: Handler, req: ReturnType<typeof request>) {
  let responded: Promise<unknown> | null = null;
  h({ request: req, respondWith: (p: Promise<unknown>) => (responded = p) });
  return responded;
}

describe("service worker (somente casca pública)", () => {
  it("ignora requisições entre origens, como Google Sheets e OAuth", () => {
    const { handlers } = load();
    const f = handlers.get("fetch")!;
    expect(
      fire(
        f,
        request(
          "https://sheets.googleapis.com/v4/spreadsheets/x/values:batchGet",
        ),
      ),
    ).toBeNull();
    expect(
      fire(f, request("https://accounts.google.com/gsi/client")),
    ).toBeNull();
  });

  it("ignora métodos não GET e requisições com Authorization", () => {
    const { handlers } = load();
    const f = handlers.get("fetch")!;
    expect(
      fire(f, request("https://exemplo.test/assets/a.js", { method: "POST" })),
    ).toBeNull();
    expect(
      fire(f, request("https://exemplo.test/assets/a.js", { auth: true })),
    ).toBeNull();
  });

  it("trata arquivos estáticos da mesma origem", () => {
    const { handlers } = load();
    expect(
      fire(
        handlers.get("fetch")!,
        request("https://exemplo.test/assets/app.js"),
      ),
    ).not.toBeNull();
  });

  it("pré-carrega apenas a casca pública", async () => {
    const { handlers, stored } = load();
    let done: Promise<unknown> = Promise.resolve();
    handlers.get("install")!({
      waitUntil: (p: Promise<unknown>) => (done = p),
    });
    await done;
    expect(stored.sort()).toEqual(
      [
        "./",
        "./icons/icon-192.png",
        "./icons/icon-512.png",
        "./manifest.webmanifest",
        "./offline.html",
      ].sort(),
    );
  });

  it("não contém referências a APIs do Google, tokens ou dados", () => {
    expect(SW).not.toMatch(
      /googleapis|accounts\.google|access_token|localStorage|sessionStorage|indexedDB/i,
    );
  });

  it("recusa guardar respostas no-store ou privadas", () => {
    expect(SW).toMatch(/no-store\|private/);
  });
});
