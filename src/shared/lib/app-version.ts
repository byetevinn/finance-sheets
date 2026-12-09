import { appIsCandidate, appVersion } from "virtual:app-version";

/** Versão efetiva de package.json via módulo virtual do Vite; ver scripts/dev/app-version-plugin.ts. */
export const APP_VERSION: string = appVersion;
/** True somente com VITE_RELEASE_CHANNEL=candidate (canal explícito). */
export const APP_IS_CANDIDATE: boolean = appIsCandidate;
