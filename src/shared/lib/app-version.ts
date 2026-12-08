/** Injected by Vite `define` from package.json; see vite.config.ts. */
declare const __APP_VERSION__: string;
declare const __APP_CANDIDATE__: boolean;

export const APP_VERSION: string = __APP_VERSION__;
/** True only when the build was explicitly flagged (VITE_RELEASE_CHANNEL=candidate). */
export const APP_IS_CANDIDATE: boolean = __APP_CANDIDATE__;
