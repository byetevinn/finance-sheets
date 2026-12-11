import { describe, expect, it } from "vitest";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import { renderPage } from "../../../../tests/helpers/session-page";

const tab = (id: string, values = false, personal = false) =>
  renderPage(
    demoSnapshot,
    { pathname: "/settings", state: { tab: id } },
    values,
    personal,
  ).then((h) => h.replace(/&#x27;/g, "'"));

const TABS = [
  "Conta e sessão",
  "Aparência e idioma",
  "Privacidade",
  "Integração e dados",
  "Instalação",
  "Sobre",
];

describe("central de configurações (#93): seções sobre controles existentes", () => {
  it("seis seções navegáveis (tablist), Conta aberta por padrão, sem módulo financeiro novo", async () => {
    const h = await renderPage(demoSnapshot, "/settings", false, false);
    expect(h).toContain('role="tablist"');
    expect(h).toContain('aria-label="Seções de configurações"');
    for (const name of TABS) expect(h).toContain(name);
    expect(h).toMatch(
      /role="tab"[^>]*aria-selected="true"[^>]*>Conta e sessão/,
    );
    expect(h).toContain("Preferência não é autorização");
  });

  it("conta: trocar, esquecer e sair no mesmo lugar, sem token nem ID", async () => {
    const h = await tab("account");
    expect(h).not.toMatch(/ya29\.|SYNTHETIC_finance|apps\.googleusercontent/);
    expect(h).toContain("Sair e limpar dados");
    expect(h).toContain("Trocar conta");
  });

  it("aparência: tema e idioma reutilizam os controles do menu rápido", async () => {
    const h = await tab("appearance");
    expect(h).toContain("Aparência");
    expect(h).toContain("Idioma");
    expect(h).toContain("PT-BR");
    expect(h).toContain("nada é enviado a servidor");
  });

  it("privacidade: as duas chaves independentes e o link de atalhos", async () => {
    const h = await tab("privacy");
    expect(h).toContain('role="switch"');
    expect(h).toContain("Atalhos de teclado");
    expect(h).toContain("independentes");
  });

  it("integração: estado real, sem backup/Calendar inventados e central de saúde reutilizada", async () => {
    const h = await tab("integration");
    expect(h).toContain("Conectado à planilha, somente leitura");
    expect(h).toContain("Última atualização");
    expect(h).toContain("Atualizar agora");
    expect(h).toContain("Saúde da integração");
    expect(h).toContain("Detalhes técnicos");
    expect(h).not.toMatch(
      /backup automático|Google Calendar|monitoramento ativo/i,
    );
  });

  it("instalação e sobre: guia, versão real e licença", async () => {
    expect(await tab("install")).toContain("Instalar");
    const about = await tab("about");
    expect(about).toContain('data-testid="app-version"');
    expect(about).toContain("PolyForm Noncommercial 1.0.0");
    expect(about).toContain("Aplicativo somente leitura");
  });

  it.each([
    [true, false],
    [false, true],
    [true, true],
  ])(
    "privacidade valores=%s identificação=%s: nenhuma seção expõe dado financeiro/pessoal",
    async (v, p) => {
      for (const id of ["account", "integration", "about"]) {
        const h = await tab(id, v, p);
        expect(h).not.toContain("Ana Exemplo");
        expect(h).not.toMatch(/R\$\s?\d/);
      }
    },
  );
});
