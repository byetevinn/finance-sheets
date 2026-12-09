import { describe, expect, it } from "vitest";
import {
  formatCompact,
  formatDate,
  formatDateTime,
  formatMonthLong,
  formatMonthShort,
  formatNumber,
  formatPercent,
} from "../format-locale";
import { formatCents } from "../../ui/CurrencyText";

describe("datas somente-data (sem timezone, sem deslocamento)", () => {
  it("PT-BR DD/MM/YYYY e EN YYYY-MM-DD", () => {
    expect(formatDate("2026-12-05", "pt-BR")).toBe("05/12/2026");
    expect(formatDate("2026-12-05", "en")).toBe("2026-12-05");
  });
  it("virada de mês/ano e bissexto sem deslocar o dia", () => {
    expect(formatDate("2026-12-31", "pt-BR")).toBe("31/12/2026");
    expect(formatDate("2027-01-01", "pt-BR")).toBe("01/01/2027");
    expect(formatDate("2028-02-29", "en")).toBe("2028-02-29");
  });
  it("ausente ou inválido mostra o texto de desconhecido, nunca um chute", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "2026-13-01",
      "2027-02-29",
      "5/1/2026",
      "2026-01",
    ])
      expect(formatDate(bad, "pt-BR", "Sem data")).toBe("Sem data");
  });
  it("mesmo resultado em qualquer TZ do processo", () => {
    const original = process.env.TZ;
    for (const tz of [
      "Pacific/Kiritimati",
      "America/Sao_Paulo",
      "Pacific/Pago_Pago",
    ]) {
      process.env.TZ = tz;
      expect(formatDate("2026-12-31", "en")).toBe("2026-12-31");
      expect(formatMonthLong("2026-12", "pt-BR")).toBe("dezembro de 2026");
    }
    process.env.TZ = original;
  });
});

describe("meses localizados", () => {
  it("completo e abreviado em PT-BR e EN", () => {
    expect(formatMonthLong("2026-09", "pt-BR")).toBe("setembro de 2026");
    expect(formatMonthLong("2026-09", "en")).toBe("September 2026");
    expect(formatMonthShort("2026-09", "pt-BR")).toMatch(/^set\.? de 26$/);
    expect(formatMonthShort("2027-01", "en")).toBe("Jan 27");
  });
  it("nunca devolve a chave YYYY-MM crua; ausente usa o texto informado", () => {
    expect(formatMonthLong("2026-12", "en")).not.toMatch(/\d{4}-\d{2}/);
    expect(formatMonthLong(null, "en", "No month")).toBe("No month");
    expect(formatMonthLong("2026-00", "en", "?")).toBe("?");
    expect(formatMonthShort("lixo", "en", "?")).toBe("?");
  });
});

describe("instantes com timezone explícito", () => {
  const at = Date.UTC(2027, 0, 1, 2, 30); // 31/12/2026 23:30 em São Paulo
  const now = Date.UTC(2027, 0, 5, 12, 0);
  it("a mesma data/hora muda só pelo timezone informado", () => {
    expect(formatDateTime(at, "pt-BR", now, "America/Sao_Paulo")).toBe(
      "31/12/2026 23:30",
    );
    expect(formatDateTime(at, "en", now, "UTC")).toBe("2027-01-01 02:30");
  });
  it("mesmo dia mostra só a hora", () => {
    expect(formatDateTime(at, "en", at + 60_000, "UTC")).toBe("02:30");
  });
});

describe("números, percentuais e moeda", () => {
  it("separadores por idioma, sem conversão de moeda", () => {
    expect(formatNumber(1234.5, "pt-BR", 1)).toBe("1.234,5");
    expect(formatNumber(1234.5, "en", 1)).toBe("1,234.5");
    expect(formatCompact(1800, "en")).toBe("1.8K");
    expect(formatPercent(0.25, "en")).toBe("25%");
  });
  it("centavos inteiros em BRL nos dois idiomas, zero preservado", () => {
    expect(formatCents(123456, "pt-BR")).toMatch(/R\$\s?1\.234,56/);
    expect(formatCents(123456, "en")).toMatch(/R\$\s?1,234\.56/);
    expect(formatCents(0, "pt-BR")).toMatch(/R\$\s?0,00/);
  });
});
