import assert from "node:assert/strict";
import { test } from "node:test";
import { checkLimits } from "../limits-rules.mjs";
import { checkNaming } from "../naming-rules.mjs";

const comp = "export function Foo() { return null; }\n";
const reader = (map) => (p) => map[p] ?? "";

test("nomes válidos: kebab, componente PascalCase, contexto, testes, i18n, d.ts, config e exceções", () => {
  const paths = [
    "README.md",
    "package.json",
    "vite.config.ts",
    ".github/ISSUE_TEMPLATE/feature.md",
    "src/app/main.tsx",
    "src/features/agenda/AgendaRow.tsx",
    "src/features/agenda/lib/agenda-model.ts",
    "src/features/agenda/tests/agenda-model.test.ts",
    "src/shared/session/session-context.tsx",
    "src/shared/i18n/messages.agenda.pt-br.ts",
    "src/shared/i18n/messages.en.ts",
    "src/shared/i18n/messages.ts",
    "src/vite-env.d.ts",
    "tests/e2e/critical-flows.spec.ts",
    "tests/helpers/session-page.tsx",
    "docs/governance/mvp-v1.0.md",
    "scripts/backup/Code.gs",
    "src/styles/.gitkeep",
  ];
  const read = reader({ "src/features/agenda/AgendaRow.tsx": comp });
  assert.deepEqual(checkNaming(paths, read), []);
});

test("nomes inválidos geram diagnóstico acionável", () => {
  const cases = {
    "src/shared/lib/DateUtils.ts": /kebab-case/,
    "src/shared/lib/date_utils.ts": /kebab-case/,
    "src/Features/x.ts": /pasta "Features"/,
    "src/features/agenda/agenda-row.tsx": /componente dedicado usa PascalCase/,
    "src/features/agenda/Hook.tsx": /ao menos um componente/,
    "src/shared/i18n/messages.agenda.fr.ts": /locale/,
    "src/shared/lib/a.helper.ts": /sufixo "\.helper"/,
    "src/shared/lib/a.test.ts": /tests\//,
    "Notes.txt": /raiz/,
    "docs/Guia Final.md": /kebab-case/,
  };
  for (const [path, re] of Object.entries(cases)) {
    const v = checkNaming([path], reader({ [path]: "export const x = 1;\n" }));
    assert.ok(v.length >= 1 && re.test(v.join("\n")), `${path}: ${v}`);
  }
});

test("colisões case-insensitive de arquivos e de pastas", () => {
  const v = checkNaming(
    [
      "src/shared/ui/Card.tsx",
      "src/shared/ui/card.tsx",
      "src/Foo/a.ts",
      "src/foo/b.ts",
    ],
    reader({ "src/shared/ui/Card.tsx": comp }),
  );
  assert.ok(
    v.some(
      (m) => m.includes("colisão case-insensitive") && m.includes("Card.tsx"),
    ),
  );
  assert.ok(
    v.some(
      (m) => m.includes("colisão case-insensitive") && /src\/(F|f)oo"/.test(m),
    ),
  );
});

test("limites: 300 implementação, 400 testes, exceção pontual e escopo", () => {
  const lines = (n) => "x\n".repeat(n);
  const files = {
    "src/a.ts": lines(300),
    "src/b.ts": lines(301),
    "src/tests/c.test.ts": lines(400),
    "src/tests/d.test.ts": lines(401),
    "tests/e2e/e.spec.ts": lines(401),
    "docs/f.md": lines(900),
    "src/g.css": lines(301),
    "scripts/h.mjs": lines(301),
  };
  const v = checkLimits(Object.keys(files), reader(files), {});
  assert.deepEqual(v.map((m) => m.split(":")[0]).sort(), [
    "scripts/h.mjs",
    "src/b.ts",
    "src/g.css",
    "src/tests/d.test.ts",
    "tests/e2e/e.spec.ts",
  ]);
  assert.match(v.join("\n"), /divida por responsabilidade/);
  const withException = checkLimits(["src/b.ts"], reader(files), {
    "src/b.ts": { limit: 310, reason: "gerado" },
  });
  assert.deepEqual(withException, []);
});
