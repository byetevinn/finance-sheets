// Regras e exceções dos gates estruturais (#150). Fonte detalhada: docs/architecture/organization.md.
// Exceções são pontuais e justificadas; nunca ignorar uma classe inteira de erro.

/** Limites físicos de linhas (AGENTS.md): implementação 300, testes 400. */
export const LINE_LIMITS = { implementation: 300, test: 400 };
export const LIMIT_EXTENSIONS = [".ts", ".tsx", ".mjs", ".js", ".css", ".gs"];
export const LIMIT_ROOTS = ["src/", "scripts/", "tests/"];
/** path -> { limit, reason }. Vazio: nenhum arquivo aplicável excede os limites. */
export const LIMIT_EXCEPTIONS = {};

/** Arquivos padrão da raiz com nome em maiúsculas (convenção do GitHub/ferramentas). */
export const ROOT_STANDARD_FILES = [
  "README.md",
  "AGENTS.md",
  "CHANGELOG.md",
  "CONTRIBUTING.md",
  "LICENSE",
  "SECURITY.md",
];
/** Diretórios de ferramentas/GitHub: nomes exigidos externamente; só colisões são verificadas. */
export const TOOL_DIRS = [".github/", ".agents/"];
export const FILE_SUFFIXES = ["test", "spec", "d", "config"];
export const LOCALES = ["en", "pt-br"];

/** Exceções exatas de nome de arquivo, com razão. */
export const NAME_EXCEPTIONS = {
  "scripts/backup/Code.gs":
    "Apps Script: nome do arquivo faz parte do projeto implantado pelo proprietário (contrato externo).",
  "scripts/backup/Managed.gs":
    "Apps Script: nome do arquivo faz parte do projeto implantado pelo proprietário (contrato externo).",
};
/** .tsx em kebab-case que não são componente dedicado (módulos de contexto/coleção/entrypoint). */
export const KEBAB_TSX_EXCEPTIONS = {
  "src/app/main.tsx": "entrypoint referenciado por index.html",
  "src/shared/ui/flags.tsx": "coleção de bandeiras SVG (2 componentes)",
  "src/shared/ui/icons.tsx": "reexport de ícones Lucide (import individual)",
  "src/shared/ui/count-up.tsx":
    "contexto + funções puras de contagem; nenhum componente dedicado",
};

export const LAYERS = [
  "app",
  "auth",
  "data",
  "domain",
  "features",
  "shared",
  "styles",
];
/** Direção das camadas (produção em src/): quem pode importar quem. `*` = qualquer camada. */
export const LAYER_RULES = {
  app: ["*"],
  features: ["shared", "domain"],
  shared: ["domain"],
  auth: ["domain"],
  data: ["domain"],
  domain: [],
  styles: [],
};
/**
 * Integrações reais entre features: apenas estes arquivos podem ser importados por outra feature
 * (runtime ou type). Não são barrels; são os módulos que de fato formam a fronteira.
 */
export const PUBLIC_ENTRIES = {
  search: ["search-intent.ts", "search-index.ts", "BilateralShortcut.tsx"],
  receivables: [
    "copy/CopySummaryDialog.tsx",
    "copy/debt-summary-model.ts",
    "copy/debt-summary-types.ts",
    "copy/due-classification.ts",
    "copy/plan-progress.ts",
    "lib/receivables-model.ts",
  ],
  payables: ["lib/payables-model.ts"],
  events: ["lib/event-model.ts", "EventOriginLink.tsx"],
  agenda: [
    "AgendaRow.tsx",
    "lib/agenda-model.ts",
    "lib/agenda-cut.ts",
    "lib/agenda-dates.ts",
  ],
};
/** Módulos de produção em src/ fora das camadas conhecidas: path -> razão. Vazio. */
export const UNLAYERED_ALLOWED = {};
/** Produção em src/ importando de fora de src/ (nunca testes/scripts): "from -> to" -> razão. Vazio. */
export const EXTERNAL_IMPORT_ALLOWLIST = {};
/** Produção com import dinâmico/require/glob não estático (não analisável): path -> razão. Vazio. */
export const COMPUTED_IMPORT_ALLOWLIST = {};
/** Extensões de ativos importados por efeito colateral/valor (resolvidos no disco). */
export const ASSET_EXTENSIONS = [
  ".css",
  ".svg",
  ".png",
  ".json",
  ".webmanifest",
];
