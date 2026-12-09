import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";

export const VIRTUAL_ID = "virtual:app-version";
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

export interface AppVersionInfo {
  version: string;
  candidate: boolean;
}

/** Fonte única: package.json efetivo no disco (nunca uma release remota nem a antiga #79). */
export function readAppVersion(
  root: string,
  env: NodeJS.ProcessEnv = process.env,
): AppVersionInfo {
  const pkg = JSON.parse(
    readFileSync(resolve(root, "package.json"), "utf8"),
  ) as { version?: string };
  if (!pkg.version) throw new Error("package.json sem campo version");
  return {
    version: pkg.version,
    candidate: env.VITE_RELEASE_CHANNEL === "candidate",
  };
}

const render = (info: AppVersionInfo) =>
  `export const appVersion = ${JSON.stringify(info.version)};\n` +
  `export const appIsCandidate = ${JSON.stringify(info.candidate)};\n`;

/**
 * Serve a versão como módulo virtual. No dev, edição de package.json ou troca de
 * branch invalida o módulo e propaga um único HMR (preserva estado), somente se o valor efetivo
 * mudou (sem polling, sem loop). Edições de código/estilo seguem com Fast Refresh.
 */
export function appVersionPlugin(): Plugin {
  let root = process.cwd();
  return {
    name: "finance-sheets:app-version",
    configResolved(config) {
      root = config.root;
    },
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      this.addWatchFile(resolve(root, "package.json"));
      return render(readAppVersion(root));
    },
    configureServer(server) {
      const file = resolve(root, "package.json");
      let last = render(readAppVersion(root));
      server.watcher.add(file);
      const onChange = (changed: string) => {
        if (resolve(changed) !== file) return;
        let next: string;
        try {
          next = render(readAppVersion(root));
        } catch {
          return; // arquivo em escrita parcial (checkout): aguardar o próximo evento
        }
        if (next === last) return;
        last = next;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        // HMR pelo grafo: sobe até a fronteira de Fast Refresh (AppVersion), preservando o
        // estado da sessão; o Vite recorre a full-reload só se não houver fronteira.
        if (mod) void server.reloadModule(mod);
      };
      server.watcher.on("change", onChange);
      server.watcher.on("add", onChange);
    },
  };
}
