import type { Plugin } from "vite";

/**
 * Content-Security-Policy for the production shell (delivered by <meta>, so it cannot use
 * frame-ancestors or report-only, and does not isolate projects served from the same origin).
 * Only what the code needs: Google Identity Services (popup token flow), Sheets read-only API,
 * same-origin assets and service worker. Recharts/React set inline style attributes, hence
 * style-src 'unsafe-inline'; scripts never allow 'unsafe-inline' or 'unsafe-eval'.
 * Source: https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid
 */
export const CSP_DIRECTIVES: Record<string, string[]> = {
  "default-src": ["'self'"],
  "script-src": ["'self'", "https://accounts.google.com/gsi/client"],
  "connect-src": [
    "'self'",
    "https://accounts.google.com/gsi/",
    "https://sheets.googleapis.com",
    "https://oauth2.googleapis.com",
    "https://openidconnect.googleapis.com/v1/userinfo",
  ],
  "frame-src": ["https://accounts.google.com/gsi/"],
  "style-src": [
    "'self'",
    "'unsafe-inline'",
    "https://accounts.google.com/gsi/style",
  ],
  "img-src": ["'self'", "data:"],
  "font-src": ["'self'"],
  "worker-src": ["'self'"],
  "manifest-src": ["'self'"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
};

export const CSP = Object.entries(CSP_DIRECTIVES)
  .map(([name, sources]) => `${name} ${sources.join(" ")}`)
  .join("; ");

/** Build-only (dev server needs inline HMR scripts). Injected first in <head>, before any resource. */
export function cspPlugin(): Plugin {
  return {
    name: "finance-sheets-csp",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: CSP },
        injectTo: "head-prepend",
      },
    ],
  };
}
