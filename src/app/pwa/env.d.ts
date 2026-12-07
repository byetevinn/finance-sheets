/** Minimal Vite env typing used by the PWA registration (avoids touching shared tsconfig). */
interface ImportMeta {
  readonly env: { readonly PROD: boolean };
}
