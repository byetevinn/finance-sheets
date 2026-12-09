import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildResetPlan,
  executeResetPlan,
  LabTargetError,
  resolveLabTarget,
  type SheetWriter,
} from "../lab/lab-environment";
import {
  buildStructureManifest,
  columnLetter,
  compareStructure,
  type SheetStructure,
  type StructureManifest,
} from "../lab/lab-structure";

const template = (
  JSON.parse(
    readFileSync("src/data/fixtures/template-sintetico.json", "utf8"),
  ) as { sheets: Record<string, unknown[][]> }
).sheets;
function clone(manifest: StructureManifest): StructureManifest {
  return structuredClone(manifest);
}
function edit(
  manifest: StructureManifest,
  name: string,
  change: (sheet: SheetStructure & { headers: string[] | null }) => void,
) {
  const sheet = manifest.sheets.find((item) => item.name === name)!;
  change(sheet as SheetStructure & { headers: string[] | null });
  return manifest;
}

describe("manifesto estrutural do laboratório (#162)", () => {
  const manifest = buildStructureManifest();
  it("representa as 17 abas, 14 operacionais, com locale e fuso de referência", () => {
    expect(manifest.sheets).toHaveLength(17);
    expect(manifest.sheets.filter((s) => s.operational)).toHaveLength(14);
    expect(manifest.locale).toBe("pt_BR");
    expect(manifest.timeZone).toBe("America/Sao_Paulo");
    expect(Object.keys(template)).toEqual(manifest.sheets.map((s) => s.name));
  });
  it("declara honestamente o que não foi fornecido", () => {
    expect(manifest.coverage.formats).toBe("not_provided");
    const withFormulas = manifest.sheets.filter((s) => s.formulas);
    expect(withFormulas.map((s) => s.key)).toEqual(["debtGroups"]);
    expect(
      manifest.sheets.filter((s) => !s.operational).every((s) => !s.headers),
    ).toBe(true);
    expect(columnLetter(0) + columnLetter(25) + columnLetter(26)).toBe("AZAA");
  });
  it("não detecta drift contra o template sintético versionado, só extras compatíveis", () => {
    const observed = clone(manifest);
    for (const sheet of observed.sheets as (SheetStructure & {
      headers: string[] | null;
    })[]) {
      const rows = template[sheet.name];
      sheet.headers = rows?.length ? (rows[0] as string[]) : null;
    }
    const report = compareStructure(manifest, observed);
    expect(report.drifts.filter((d) => d.severity === "error")).toEqual([]);
    expect(report.drifts.map((d) => `${d.sheet}:${d.code}`)).toEqual([
      "Grupos de dívidas:header_extra",
    ]);
  });
  it("detecta drift de cabeçalhos, fórmulas, validações, abas, locale e fuso", () => {
    const observed = clone(manifest);
    edit(observed, "Dívidas", (s) => (s.headers![7] = "Valor"));
    edit(observed, "Pessoas", (s) => s.headers!.pop());
    edit(
      observed,
      "Grupos de dívidas",
      (s) => (s.formulas = [{ column: "N", formula: "=0" }]),
    );
    edit(
      observed,
      "Recebimentos",
      (s) => (s.validations = [{ column: "M", values: ["Data real"] }]),
    );
    edit(observed, "Pagamentos", (s) => (s.validations = []));
    (observed as { locale: string }).locale = "en_US";
    (observed as { timeZone: string }).timeZone = "UTC";
    (observed as unknown as { sheets: SheetStructure[] }).sheets = [
      ...observed.sheets.filter((s) => s.name !== "Rateios"),
      { ...observed.sheets[0], name: "Extra" },
    ];
    const codes = compareStructure(manifest, observed).drifts.map(
      (d) => `${d.sheet ?? "-"}:${d.code}${d.column ? `@${d.column}` : ""}`,
    );
    expect(codes).toEqual(
      expect.arrayContaining([
        "Dívidas:header_changed@H",
        "Pessoas:header_missing@J",
        "Grupos de dívidas:formula_changed@N",
        "Recebimentos:validation_changed@M",
        "Pagamentos:validation_missing@K",
        "Rateios:missing_sheet",
        "Extra:extra_sheet",
        "-:value_changed",
      ]),
    );
  });
  it("não trata aspecto não capturado como equivalente", () => {
    expect(compareStructure(manifest, manifest).notVerified).toEqual(
      expect.arrayContaining([
        "*:formulas",
        "*:validations",
        "*:formats",
        "*:ranges",
        "*:auxiliaryAreas",
      ]),
    );
    const observed = clone(manifest);
    edit(observed, "Grupos de dívidas", (s) => (s.formulas = null));
    edit(observed, "Acordos", (s) => (s.headers = null));
    const report = compareStructure(manifest, observed);
    expect(report.drifts).toEqual([]);
    expect(report.notVerified).toEqual(
      expect.arrayContaining(["Grupos de dívidas:formulas", "Acordos:headers"]),
    );
  });
  it("detecta abas e regras duplicadas e regras adicionais observadas", () => {
    const observed = clone(manifest);
    const group = observed.sheets.find((s) => s.key === "debtGroups")!;
    group.formulas = [
      ...group.formulas!,
      { column: "N", formula: "=0" },
      { column: "O", formula: "=1" },
    ];
    const payments = observed.sheets.find((s) => s.key === "payments")!;
    payments.validations = [
      ...payments.validations!,
      payments.validations![0],
      { column: "Z", values: ["synthetic"] },
    ];
    (observed.sheets as SheetStructure[]).push(group);
    expect(
      compareStructure(manifest, observed).drifts.map((d) => d.code),
    ).toEqual(
      expect.arrayContaining([
        "duplicate_sheet",
        "formula_duplicate",
        "validation_duplicate",
        "formula_extra",
        "validation_extra",
      ]),
    );
  });
});

describe("alvo do laboratório e reset (#162)", () => {
  const id = "SYNTHETIC-sandbox-id";
  it("padrão é mock sem Google; produção é sempre recusada", () => {
    expect(resolveLabTarget()).toMatchObject({
      kind: "mock",
      canWrite: false,
      spreadsheetId: null,
    });
    expect(() => resolveLabTarget({ LAB_TARGET: "production" })).toThrow(
      LabTargetError,
    );
    expect(() => resolveLabTarget({ LAB_TARGET: "prod" })).toThrow(
      "unknown_target",
    );
    expect(() => resolveLabTarget({ LAB_SPREADSHEET_ID: id })).toThrow(
      "mock_with_destination",
    );
  });
  it("sandbox exige destino confirmado; escrita exige autorização vinculada ao ID", () => {
    const base = { LAB_TARGET: "sandbox" };
    expect(() => resolveLabTarget(base)).toThrow("sandbox_without_destination");
    expect(() => resolveLabTarget({ ...base, LAB_SPREADSHEET_ID: id })).toThrow(
      "destination_not_confirmed",
    );
    expect(() =>
      resolveLabTarget({
        ...base,
        LAB_SPREADSHEET_ID: id,
        LAB_SANDBOX_CONFIRM: `sandbox:${id}`,
        LAB_FORBIDDEN_IDS: `x,${id}`,
      }),
    ).toThrow("destination_is_forbidden");
    const readOnly = resolveLabTarget({
      ...base,
      LAB_SPREADSHEET_ID: id,
      LAB_SANDBOX_CONFIRM: `sandbox:${id}`,
      LAB_WRITE_AUTH: "write:outro",
    });
    expect(readOnly).toMatchObject({ kind: "sandbox", canWrite: false });
    expect(readOnly.label).toContain("SANDBOX");
    expect(
      resolveLabTarget({
        ...base,
        LAB_SPREADSHEET_ID: id,
        LAB_SANDBOX_CONFIRM: `sandbox:${id}`,
        LAB_WRITE_AUTH: `write:${id}`,
      }).canWrite,
    ).toBe(true);
  });
  it("plano de reset é determinístico e cobre só as 14 abas operacionais", () => {
    const plan = buildResetPlan();
    expect(plan).toEqual(buildResetPlan());
    expect(plan).toHaveLength(28);
    expect(plan[0]).toEqual({
      action: "clear",
      sheet: "Dívidas",
      range: "'Dívidas'!A2:V",
    });
    expect(plan[1]).toMatchObject({
      action: "write",
      range: "'Dívidas'!A1:V1",
    });
    expect(plan.some((s) => s.sheet === "Dashboard")).toBe(false);
  });
  it("recusa qualquer reset antes de chamar o writer enquanto o preflight não existe", async () => {
    const calls: string[] = [];
    const writer: SheetWriter = {
      clear: async (range) => void calls.push(`clear ${range}`),
      write: async (range) => void calls.push(`write ${range}`),
    };
    const plan = buildResetPlan();
    await expect(
      executeResetPlan(plan, resolveLabTarget(), writer),
    ).rejects.toThrow("reset_preflight_unavailable");
    const locked = resolveLabTarget({
      LAB_TARGET: "sandbox",
      LAB_SPREADSHEET_ID: id,
      LAB_SANDBOX_CONFIRM: `sandbox:${id}`,
    });
    await expect(executeResetPlan(plan, locked, writer)).rejects.toThrow(
      "reset_preflight_unavailable",
    );
    expect(calls).toEqual([]);
    const open = { ...locked, canWrite: true };
    await expect(executeResetPlan(plan, open, writer)).rejects.toThrow(
      "reset_preflight_unavailable",
    );
    expect(calls).toEqual([]);
  });
});
