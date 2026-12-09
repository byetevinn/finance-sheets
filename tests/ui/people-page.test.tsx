import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../src/shared/session/demo-snapshot";
import type { FinancialSnapshot } from "../../src/domain/financial-snapshot";
import { renderPage } from "../helpers/session-page";

const page = (
  s: FinancialSnapshot,
  values: boolean,
  personal: boolean,
  path = "/people",
) => renderPage(s, path, values, personal);

describe("Central de pessoas — renderização por modo de privacidade (SSR; interação no E2E)", () => {
  it("visível: nomes, três valores em centavos e direção; navegação com Pessoas", async () => {
    const html = await page(demoSnapshot, false, false);
    expect(html).toContain("Ana Exemplo");
    expect(html).toMatch(/R\$\s2\.200,00/); // 150.000 + 70.000 centavos, sem grupo
    expect(html).toMatch(/R\$\s600,00/); // Elisa a pagar
    expect(html).toContain("Você recebe");
    expect(html).toContain("Você paga");
    expect(html).toContain("Saldo líquido (informativo)");
    expect(html).toContain("Pessoas");
  });

  it("valores ocultos: nenhum montante, sem direção e sem ordenação por valor", async () => {
    const html = await page(demoSnapshot, true, false);
    expect(html).not.toMatch(/R\$\s?\d/);
    expect(html).not.toContain("2.200,00");
    expect(html).toContain("R$ •••••");
    expect(html).not.toContain("Você recebe");
    expect(html).not.toContain("Você paga");
    expect(html).toContain("Direção oculta");
    expect(html).not.toContain("Maior valor a receber");
    expect(html).toContain("Ana Exemplo"); // nomes seguem visíveis só com valores ocultos
  });

  it("identificação oculta: pseudônimos, sem nomes, com valores visíveis", async () => {
    const html = await page(demoSnapshot, false, true);
    expect(html).not.toContain("Ana Exemplo");
    expect(html).not.toContain("Elisa Demo");
    expect(html).toContain("Pessoa 01");
    expect(html).toMatch(/R\$\s2\.200,00/);
  });

  it("ambos ocultos: sem nome nem valor nem direção", async () => {
    const html = await page(demoSnapshot, true, true);
    expect(html).not.toContain("Ana Exemplo");
    expect(html).not.toMatch(/R\$\s?\d/);
    expect(html).toContain("Pessoa 01");
    expect(html).toContain("Direção oculta");
  });

  it("fonte degradada: lado indisponível explícito, nunca zero; módulo segue", async () => {
    const html = await page(
      {
        ...demoSnapshot,
        availability: { unavailable: ["payments"], diagnostics: [] },
      },
      false,
      false,
    );
    expect(html).toContain("Indisponível");
    expect(html).toContain("Ana Exemplo");
    expect(html).toContain("Indeterminado");
  });

  it("sem pessoas: estado vazio distinto, em PT-BR", async () => {
    const html = await page({ ...demoSnapshot, people: [] }, false, false);
    expect(html).toContain("Nenhuma pessoa cadastrada");
  });
});
