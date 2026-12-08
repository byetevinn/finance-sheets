import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppLayout } from "../../src/app/app-layout";
import { buildEventDetail } from "../../src/features/events/lib/event-model";
import { anonymizeSnapshot } from "../../src/shared/privacy/anonymize-snapshot";
import { redactAmounts } from "../../src/shared/privacy/redact-amounts";
import { demoSnapshot } from "../../src/shared/session/demo-snapshot";
import type { SessionServices } from "../../src/shared/session/ports";
import { SessionProvider } from "../../src/shared/session/session-context";
import { SessionController } from "../../src/shared/session/session-controller";
import { Privacy } from "../helpers/privacy";

// Valores sentinela sintéticos: nenhum dado real.
const S = {
  cat: "CATEGORIA-LIVRE-SENTINELA",
  ref: "REF-LIVRE-SENTINELA 55,55",
  unknown: "ID-DESCONHECIDO-SENTINELA",
  desc: "Almoço SENTINELA R$ 77,70",
  kind: "TipoLivreSentinela",
  modality: "ModalidadeSentinela",
  debt: "Empréstimo SENTINELA 33,33",
  words: "Parcela de quinhentos reais SENTINELA",
};
const EV = demoSnapshot.events[0].id;
const snapshot = {
  ...demoSnapshot,
  expenses: [
    ...demoSnapshot.expenses,
    {
      ...demoSnapshot.expenses[0],
      id: "xS",
      description: S.desc,
      category: S.cat,
    },
  ],
  settlements: [
    {
      ...demoSnapshot.settlements[0],
      debtorId: S.unknown,
      obligationId: S.ref,
    },
  ],
  history: demoSnapshot.history.map((h, i) =>
    i === 0 ? { ...h, kind: S.kind } : h,
  ),
  agreements: demoSnapshot.agreements.map((a, i) =>
    i === 0 ? { ...a, modality: S.modality } : a,
  ),
  debts: demoSnapshot.debts.map((d, i) =>
    i === 0
      ? { ...d, description: S.debt }
      : i === 1
        ? { ...d, description: S.words }
        : d,
  ),
};

async function page(path: string, values: boolean, personal: boolean) {
  const services = {
    createAuth: () => ({
      authorize: async () => {},
      getAccessToken: async () => "t",
      signOut: () => {},
      getState: () => ({ status: "authorized" as const }),
      subscribe: () => () => {},
    }),
    createSource: () => ({ getSnapshot: async () => snapshot }),
  } satisfies SessionServices;
  const controller = new SessionController(services, {
    status: "ok",
    config: { clientId: "c", spreadsheetId: "s" },
  });
  await controller.connect();
  return renderToString(
    <Privacy values={values} personal={personal}>
      <SessionProvider controller={controller}>
        <MemoryRouter initialEntries={[path]}>
          <AppLayout />
        </MemoryRouter>
      </SessionProvider>
    </Privacy>,
  );
}
const text = (h: string) => h.replace(/<!-- -->/g, "");

describe("privacidade: campos livres (sentinelas)", () => {
  it("identificação oculta: categoria livre, ID desconhecido, referência, tipo e modalidade não aparecem", async () => {
    for (const values of [false, true]) {
      const events = text(await page("/events", values, true));
      for (const leak of [S.cat, S.unknown, "REF-LIVRE", S.kind])
        expect(events).not.toContain(leak);
      expect(events).toContain("Categoria não padronizada");
      expect(events).toContain("Pessoa não identificada");
      expect(events).toContain("Obrigação vinculada");
      const rec = text(await page("/receivables", values, true));
      for (const leak of [S.modality, S.kind, "SENTINELA"])
        expect(rec).not.toContain(leak);
    }
  });

  it("identificação visível e valores visíveis: texto original preservado (sem regressão)", async () => {
    const events = text(await page("/events", false, false));
    expect(events).toContain(S.cat);
    expect(events).toContain(S.unknown);
    expect(events).toContain(`obrigação vinculada: ${S.ref}`);
    expect(events).toContain("77,70"); // texto original e valores intactos
  });

  it("só valores ocultos: referência e montantes embutidos somem; nomes comuns permanecem", async () => {
    const events = text(await page("/events", true, false));
    expect(events).not.toContain("55,55");
    expect(events).not.toContain("77,70");
    expect(events).toContain("Obrigação vinculada");
    expect(events).toContain("Viagem fictícia de verão");
    const rec = text(await page("/receivables", true, false));
    expect(rec).not.toContain("33,33");
    // montante por extenso não é detectável: a descrição inteira é neutralizada
    expect(rec).not.toContain("quinhentos");
    expect(rec).not.toContain("SENTINELA");
    expect(rec).toMatch(/Dívida 0\d/);
    expect(rec).toContain("Ana Exemplo"); // nome estruturado permanece
    const visible = text(await page("/receivables", false, false));
    expect(visible).toContain("quinhentos");
  });

  it("só identificação oculta com valores visíveis: montantes permanecem", async () => {
    const events = text(await page("/events", false, true));
    expect(events).toMatch(/R\$\s*\d/);
  });

  it("categoria desconhecida vira um balde neutro sem alterar totais nem misturar eventos", () => {
    const before = buildEventDetail(snapshot, EV, "all")!;
    const anon = anonymizeSnapshot(snapshot, (k, n) => `${k}${n}`);
    const after = buildEventDetail(anon, EV, "all")!;
    expect(after.costCents).toBe(before.costCents);
    const sum = (d: typeof before) =>
      d.categories.reduce((a, c) => a + (c.totalCents ?? 0), 0);
    expect(sum(after)).toBe(sum(before));
    expect(after.categories.map((c) => c.category)).not.toContain(S.cat);
    expect(after.categories.map((c) => c.category)).toContain("other");
    expect(anon.expenses.map((e) => e.eventId)).toEqual(
      snapshot.expenses.map((e) => e.eventId),
    );
  });

  it("redação de montantes em texto: nulo continua nulo e só fragmentos de valor mudam", () => {
    expect(redactAmounts(null)).toBeNull();
    expect(redactAmounts("Jantar R$ 1.234,56 ok")).toBe("Jantar R$ ••••• ok");
    expect(redactAmounts("Casa 12 de Maio")).toBe("Casa 12 de Maio");
  });
});
