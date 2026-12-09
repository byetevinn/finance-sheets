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
    "Notes.txt": /kebab-case.*raiz/,
    "bad_name.ts": /kebab-case.*raiz/,
    "BadName.ts": /kebab-case/,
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

test("F2: raiz segue a convenção; padrões e ferramentas continuam aceitos", () => {
  const ok = [
    "README.md",
    "LICENSE",
    ".editorconfig",
    "index.html",
    "package.json",
    "pnpm-lock.yaml",
    "tsconfig.json",
    "vite.config.ts",
    "eslint.config.js",
    "playwright.config.ts",
  ];
  assert.deepEqual(checkNaming(ok, reader({})), []);
  for (const bad of ["bad_name.ts", "BadName.ts", "Notes.txt", "CHANGELOG2.md"])
    assert.equal(checkNaming([bad], reader({})).length, 1, bad);
});

const bad = {
  "type-only reexport": 'export type { Person } from "./types";\n',
  "valor não componente": "export const NotComponent = 123;\n",
  "função sem JSX": "export function NotComponent() { return 1; }\n",
  "reexport de valor": 'export { NotComponent } from "./other";\n',
  "apenas tipos":
    "export interface NotComponentProps { a: number }\nexport type X = string;\n",
  "componente não exportado":
    "function NotComponent() { return <div />; }\nexport const other = 1;\n",
  "constante UPPER": "export const NOT_COMPONENT = () => <div />;\n",
  "classe sem render": "export class NotComponent { run() { return 1; } }\n",
};
const good = {
  "função com JSX": "export function NotComponent() { return <div />; }\n",
  "arrow com JSX": "export const NotComponent = () => <><b /></>;\n",
  "retorna null": "export function NotComponent() { return null; }\n",
  memo: 'import { memo } from "react";\nexport const NotComponent = memo(function Inner() { return <i />; });\n',
  "forwardRef React.":
    'import React from "react";\nexport const NotComponent = React.forwardRef(() => <i />);\n',
  "classe com render":
    'import { Component } from "react";\nexport class NotComponent extends Component { render() { return <i />; } }\n',
  default: "export default function Screen() { return <div />; }\n",
  "export nomeado posterior":
    'const NotComponent = () => <div />;\nexport { NotComponent };\nexport type { Person } from "./types";\n',
  "componente + tipo":
    "export interface Props { a: number }\nexport function NotComponent(_: Props) { return <p />; }\n",
};

test("F2: NotComponent.tsx só passa se declarar componente React real", () => {
  for (const [label, code] of Object.entries(bad)) {
    const v = checkNaming(
      ["src/shared/ui/NotComponent.tsx"],
      reader({ "src/shared/ui/NotComponent.tsx": code }),
    );
    assert.equal(v.length, 1, label);
    assert.match(
      v[0],
      /declarar e exportar ao menos um componente React/,
      label,
    );
  }
  for (const [label, code] of Object.entries(good))
    assert.deepEqual(
      checkNaming(
        ["src/shared/ui/NotComponent.tsx"],
        reader({ "src/shared/ui/NotComponent.tsx": code }),
      ),
      [],
      label,
    );
});
