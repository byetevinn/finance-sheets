/** Minimal Vite env typing (avoids touching shared tsconfig). VITE_* values are PUBLIC identifiers. */
interface ImportMeta {
  readonly env: {
    readonly PROD: boolean;
    readonly VITE_GOOGLE_CLIENT_ID?: string;
    readonly VITE_SPREADSHEET_ID?: string;
  };
}
