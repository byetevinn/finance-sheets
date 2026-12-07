import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(
  readFileSync("public/manifest.webmanifest", "utf8"),
);
const html = readFileSync("index.html", "utf8");

describe("manifesto e instalação", () => {
  it("é instalável: nome, start_url relativo, standalone e cores", () => {
    expect(manifest.name).toBe("Finance Sheets");
    expect(manifest.start_url).toBe("./");
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toMatch(/^#/);
  });

  it("tem ícones locais 192, 512 e maskable existentes", () => {
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(
      manifest.icons.some((i: { purpose: string }) => i.purpose === "maskable"),
    ).toBe(true);
    for (const icon of manifest.icons) {
      expect(icon.src).not.toMatch(/^https?:/);
      expect(existsSync(`public/${icon.src}`)).toBe(true);
    }
    expect(existsSync("public/icons/apple-touch-icon.png")).toBe(true);
  });

  it("index.html liga manifesto, ícone iOS e viewport móvel sem CDN", () => {
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain("width=device-width, initial-scale=1.0");
    expect(html).not.toMatch(/(src|href)="https?:/);
  });

  it("página offline informa estado desconectado sem dados", () => {
    const offline = readFileSync("public/offline.html", "utf8");
    expect(offline).toContain("Desconectado");
    expect(offline).toContain("offline");
  });
});
