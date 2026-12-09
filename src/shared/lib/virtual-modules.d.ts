declare module "virtual:app-version" {
  export const appVersion: string;
  /** True somente com VITE_RELEASE_CHANNEL=candidate (canal explícito, sem depender de issue). */
  export const appIsCandidate: boolean;
}
