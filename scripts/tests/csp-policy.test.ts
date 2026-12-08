import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CSP, CSP_DIRECTIVES, cspPlugin } from "../checks/csp-policy";

describe("CSP do shell de produção", () => {
  it("scripts só da origem e do GIS; sem unsafe-eval, unsafe-inline em script ou curinga", () => {
    expect(CSP_DIRECTIVES["script-src"]).toEqual([
      "'self'",
      "https://accounts.google.com/gsi/client",
    ]);
    expect(CSP).not.toContain("unsafe-eval");
    expect(CSP).not.toMatch(/\*/);
    expect(CSP).toContain("object-src 'none'");
    expect(CSP).toContain("base-uri 'self'");
  });

  it("conexões limitadas ao Sheets somente leitura e ao OAuth do Google", () => {
    expect(CSP_DIRECTIVES["connect-src"]).toEqual([
      "'self'",
      "https://accounts.google.com/gsi/",
      "https://sheets.googleapis.com",
      "https://oauth2.googleapis.com",
      "https://openidconnect.googleapis.com/v1/userinfo",
    ]);
    expect(CSP).toContain("worker-src 'self'");
    expect(CSP).toContain("manifest-src 'self'");
  });

  it("plugin injeta a meta como primeiro item do head, só no build", () => {
    const plugin = cspPlugin();
    expect(plugin.apply).toBe("build");
    const tags = (plugin.transformIndexHtml as () => unknown[])();
    expect(tags).toEqual([
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: CSP },
        injectTo: "head-prepend",
      },
    ]);
  });

  it("build estático (se existir): meta antes de qualquer recurso e sem script inline", () => {
    if (!existsSync("dist/index.html")) return;
    const html = readFileSync("dist/index.html", "utf8");
    const meta = html.indexOf("Content-Security-Policy");
    expect(meta).toBeGreaterThan(-1);
    for (const tag of ["<script", "<link", "<style"]) {
      const at = html.indexOf(tag);
      if (at !== -1) expect(at).toBeGreaterThan(meta);
    }
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/);
    expect(html).not.toMatch(/\son[a-z]+=/);
  });
});
