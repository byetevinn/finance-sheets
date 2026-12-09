import { describe, expect, it } from "vitest";
import {
  capture,
  FULL,
  head,
  list,
  rowsWith,
  sheet,
  sheetOf,
  code,
  type Cell,
} from "./lab-capture-support";
import { captureRequests, CAPTURE_FIELDS } from "../lab/lab-capture-api";
import { contractFor } from "../sheets/contract";

describe("combinação de respostas, limites e requisições (#162/F8)", () => {
  const rows = rowsWith(() => ({ dataValidation: list("A") }));
  it("blocos de respostas distintas completam a cobertura da mesma aba", () => {
    const top = sheet("Pessoas", [FULL, 4], rows, [
      { r0: 0, c0: 0, rows: 1, cols: 4 },
    ]);
    const rest = sheet("Pessoas", [FULL, 4], rows, [
      { r0: 1, c0: 0, rows: FULL - 1, cols: 4 },
    ]);
    const s = sheetOf(capture([top, rest]), "Pessoas");
    expect(s.validations).toHaveLength(1);
    expect(s.headers).toHaveLength(4);
  });
  it("grade, ambiente ou observação conflitantes são rejeitados", () => {
    const a = sheet("Pessoas", [FULL, 4], rows);
    expect(
      code(() => capture([a, sheet("Pessoas", [FULL + 1, 4], rows)])),
    ).toBe("conflicting_grid");
    const b = sheet("Pessoas", [FULL, 4], rows);
    b.properties.locale = "en_US";
    expect(code(() => capture([a, b]))).toBe("conflicting_environment");
    const other = rowsWith(() => ({ dataValidation: list("Z") }));
    expect(code(() => capture([a, sheet("Pessoas", [FULL, 4], other)]))).toBe(
      "conflicting_observation",
    );
  });
  it("respeita limites #81 e rejeita grade sem dimensões, tipo de aba e conteúdo sensível", () => {
    expect(code(() => capture(sheet("Pessoas", [10001, 4], {})))).toBe(
      "grid_exceeds_limits",
    );
    expect(code(() => capture(sheet("Pessoas", [5, 257], {})))).toBe(
      "grid_exceeds_limits",
    );
    const none = sheet("Pessoas", [5, 4], {});
    delete (none.sheets[0].properties as Record<string, unknown>)
      .gridProperties;
    expect(code(() => capture(none))).toBe("grid");
    const chart = sheet("Pessoas", [5, 4], {});
    chart.sheets[0].properties.sheetType = "OBJECT";
    expect(code(() => capture(chart))).toBe("sheet");
    const leak = rowsWith(() => null);
    leak[1][2] = {
      userEnteredValue: { formulaValue: '=IMPORTRANGE("abc";"A1")' },
    };
    expect(code(() => capture(sheet("Pessoas", [FULL, 4], leak)))).toBe(
      "sensitive_content",
    );
    expect(
      code(() =>
        capture(
          sheet("Pessoas", [5, 4], {}),
          "ID-REAL-QUE-PARECE-UM-TOKEN-LONGO-0000000",
        ),
      ),
    ).toBe("sensitive_content");
  });
  it("deriva áreas auxiliares dos cabeçalhos além do contrato, inclusive separadas", () => {
    const name = "Grupos de dívidas";
    const width = contractFor("debtGroups").headers.length;
    const headers = Array.from({ length: width }, (_, i) => `H${i}`);
    const row: Cell[] = [
      ...head(...headers),
      ...head("X1", "X2"),
      {},
      ...head("Y1"),
    ];
    const s = sheetOf(capture(sheet(name, [3, width + 4], { 0: row })), name);
    expect(s.auxiliary).toEqual([
      {
        range: `${"ABCDEFGHIJKLMNOPQRSTUVWXYZ"[width]}1:${"ABCDEFGHIJKLMNOPQRSTUVWXYZ"[width + 1]}1`,
        headers: ["X1", "X2"],
      },
      {
        range: `${"ABCDEFGHIJKLMNOPQRSTUVWXYZ"[width + 3]}1:${"ABCDEFGHIJKLMNOPQRSTUVWXYZ"[width + 3]}1`,
        headers: ["Y1"],
      },
    ]);
  });
  it("gera uma requisição por aba, com ID como marcador e máscara que inclui a extensão", () => {
    const requests = captureRequests();
    expect(requests).toHaveLength(17);
    expect(requests[0].path).toContain("{SPREADSHEET_ID}");
    expect(requests[0].path).toContain("includeGridData=true");
    expect(decodeURIComponent(requests[0].path)).toContain(CAPTURE_FIELDS);
    expect(CAPTURE_FIELDS).toContain("rowMetadata");
    expect(CAPTURE_FIELDS).toContain("columnMetadata");
    expect(
      requests.find((r) => r.sheet === "Grupos de dívidas")!.path,
    ).toContain("ranges='Grupos%20de%20d%C3%ADvidas'&");
  });
});
