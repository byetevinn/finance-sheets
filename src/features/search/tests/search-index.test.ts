import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import {
  anonymizeSnapshot,
  padAlias,
} from "../../../shared/privacy/anonymize-snapshot";
import { redactSnapshotAmounts } from "../../../shared/privacy/redact-amounts";
import { buildSearchIndex, searchEntries } from "../search-index";
import {
  clearSearchIntent,
  peekSearchIntent,
  setSearchIntent,
} from "../search-intent";

const alias = (_k: string, n: number) => `Alias ${padAlias(n)}`;
const labels = (s = demoSnapshot, q = "") =>
  searchEntries(buildSearchIndex(s), q).map((e) => e.label);

describe("busca global em memória", () => {
  const first = demoSnapshot.people[0].name as string;
  it("encontra por pessoa, sem acento e sem diferenciar caixa", () => {
    const q = first.slice(0, 3).toUpperCase();
    expect(labels(demoSnapshot, q).length).toBeGreaterThan(0);
    expect(searchEntries(buildSearchIndex(demoSnapshot), "zzzz")).toEqual([]);
    expect(searchEntries(buildSearchIndex(demoSnapshot), "   ")).toEqual([]);
  });
  it("cobre pessoa, dívida, conta a pagar e evento", () => {
    const kinds = new Set(buildSearchIndex(demoSnapshot).map((e) => e.kind));
    expect([...kinds].sort()).toEqual(["debt", "event", "payable", "person"]);
  });
  it("com identificação oculta, o nome real não é encontrado (só pseudônimo)", () => {
    const hidden = anonymizeSnapshot(demoSnapshot, alias);
    expect(labels(hidden, first)).toEqual([]);
    expect(labels(hidden, "Alias 01").length).toBeGreaterThan(0);
    const hiddenValues = redactSnapshotAmounts(demoSnapshot, alias);
    const all = JSON.stringify(buildSearchIndex(hiddenValues));
    for (const d of demoSnapshot.debts)
      if (d.description) expect(all).not.toContain(d.description);
  });
  it("não indexa valores: buscar um montante não retorna nada", () => {
    expect(labels(demoSnapshot, "4.100")).toEqual([]);
    expect(labels(demoSnapshot, "850")).toEqual([]);
  });
  it("módulo indisponível não aparece como resultado", () => {
    const broken = {
      ...demoSnapshot,
      availability: { unavailable: ["payables" as const], diagnostics: [] },
    };
    const kinds = new Set(buildSearchIndex(broken).map((e) => e.kind));
    expect(kinds.has("payable")).toBe(false);
    expect(kinds.has("event")).toBe(true);
  });
  it("intenção só vale para a seção alvo e some ao limpar", () => {
    setSearchIntent({ section: "events", eventId: "e1" });
    expect(peekSearchIntent("payables")).toBeNull();
    expect(peekSearchIntent("events")?.eventId).toBe("e1");
    expect(peekSearchIntent("events")?.eventId).toBe("e1"); // idempotente (StrictMode)
    clearSearchIntent("receivables"); // another page remounting must not discard it
    expect(peekSearchIntent("events")?.eventId).toBe("e1");
    clearSearchIntent("events");
    expect(peekSearchIntent("events")).toBeNull();
  });
});
