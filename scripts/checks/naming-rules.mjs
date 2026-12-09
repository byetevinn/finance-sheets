import { exportsComponent } from "./component-exports.mjs";
import {
  FILE_SUFFIXES,
  KEBAB_TSX_EXCEPTIONS,
  LOCALES,
  NAME_EXCEPTIONS,
  ROOT_STANDARD_FILES,
  TOOL_DIRS,
} from "./structure-config.mjs";

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PASCAL = /^[A-Z][A-Za-z0-9]*$/;

/** Valida o nome do arquivo (sem diretório). Devolve mensagem ou null. */
function checkFileName(path, base, readText) {
  if (base === ".gitkeep") return null;
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return `arquivo sem extensão: ${base}`;
  const ext = base.slice(dot + 1);
  // docs: versões no nome (mvp-v1.0.md) não contam como sufixos
  const bare = base.slice(0, dot);
  const parts = (
    path.startsWith("docs/")
      ? bare.replace(/(\d+)\.(\d+)(\.\d+)*/g, "$1-$2")
      : bare
  ).split(".");
  const [stem, ...rest] = parts;
  const testSuffix =
    rest.length > 0 && ["test", "spec"].includes(rest[rest.length - 1]);

  if (ext === "tsx" && !testSuffix && PASCAL.test(stem) && rest.length === 0) {
    const text = readText?.(path);
    if (text !== undefined && !exportsComponent(text))
      return `${base} em PascalCase deve declarar e exportar ao menos um componente React (função/classe/memo/forwardRef que renderiza JSX ou null); hooks, contexto, utilitários, valores, tipos e módulos só de reexport usam kebab-case`;
    return null;
  }
  if (!KEBAB.test(stem))
    return `nome "${stem}" fora do padrão: kebab-case (ou PascalCase apenas para componente .tsx dedicado)`;
  if (stem === "messages") return checkMessages(rest);
  for (const s of rest)
    if (!FILE_SUFFIXES.includes(s))
      return `sufixo ".${s}" não previsto (${FILE_SUFFIXES.join(", ")})`;
  if (
    ext === "tsx" &&
    !testSuffix &&
    !/(^|\/)tests\//.test(path) &&
    !stem.endsWith("-context")
  )
    return `.tsx kebab-case só para módulos *-context ou exceção documentada; componente dedicado usa PascalCase`;
  return null;
}

/** i18n: messages[.dominio].<locale>.ts */
function checkMessages(rest) {
  if (rest.length === 0) return null; // messages.ts: registro dos locales
  const locale = rest[rest.length - 1];
  const domain = rest.slice(0, -1);
  if (!LOCALES.includes(locale))
    return `módulo i18n precisa terminar com locale (${LOCALES.join(", ")})`;
  if (domain.length > 1 || (domain[0] && !KEBAB.test(domain[0])))
    return "módulo i18n: messages.<dominio-kebab>.<locale>.ts";
  return null;
}

/**
 * @param {string[]} paths caminhos posix rastreados
 * @param {(p:string)=>string} [readText] leitor de conteúdo (verificação de exports de componentes)
 * @returns {string[]} violações acionáveis
 */
export function checkNaming(paths, readText) {
  const violations = [];
  // Colisões case-insensitive (Windows/macOS/WSL): arquivos e diretórios.
  const seen = new Map();
  const note = (p) => {
    const k = p.toLowerCase();
    if (seen.has(k) && seen.get(k) !== p)
      violations.push(`colisão case-insensitive: "${seen.get(k)}" e "${p}"`);
    else seen.set(k, p);
  };
  for (const p of paths) {
    note(p);
    const segs = p.split("/");
    for (let i = 1; i < segs.length; i++) note(segs.slice(0, i).join("/"));
  }
  for (const p of paths) {
    if (TOOL_DIRS.some((d) => p.startsWith(d))) continue;
    const segs = p.split("/");
    const base = segs[segs.length - 1];
    if (segs.length === 1) {
      // Raiz: dotfiles e arquivos padrão são exceções; o resto segue a convenção (kebab-case + sufixos).
      if (base.startsWith(".") || ROOT_STANDARD_FILES.includes(base)) continue;
      const rootMsg = NAME_EXCEPTIONS[p]
        ? null
        : checkFileName(p, base, readText);
      if (rootMsg)
        violations.push(
          `${p}: ${rootMsg} (raiz; padrões: ${ROOT_STANDARD_FILES.join(", ")})`,
        );
      continue;
    }
    for (const dir of segs.slice(0, -1))
      if (!KEBAB.test(dir))
        violations.push(`${p}: pasta "${dir}" deve ser kebab-case/minúscula`);
    if (NAME_EXCEPTIONS[p]) continue;
    if (KEBAB_TSX_EXCEPTIONS[p]) continue;
    const msg = checkFileName(p, base, readText);
    if (msg) violations.push(`${p}: ${msg}`);
    if (
      /\.(test|spec)\.[a-z]+$/.test(base) &&
      !segs.slice(0, -1).includes("tests")
    )
      violations.push(
        `${p}: testes ficam em uma pasta tests/ da feature/domínio ou em tests/`,
      );
  }
  return violations;
}
