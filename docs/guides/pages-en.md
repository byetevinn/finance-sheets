# GitHub Pages

In a public fork, enable GitHub Pages with GitHub Actions as its source if it is available free of charge. The workflow is started manually and deploys only `main` after its CI. The application uses a relative base and hash routes. Do not include private spreadsheets, tokens or client secrets in the build; demos must use synthetic data.

For OAuth, register the fork's HTTPS origin in the Google client, without paths or fragments. See the Google authorization guide. To roll back a deployment, revert the commit on `main` and run the approved deployment workflow; do not force push. Availability and deployment still need verification in the destination repository.

## One-time sign-in configuration (public variables)

The publication build reads two **repository variables** (Settings → Secrets and variables → Actions → **Variables**, not Secrets):

| Variable                   | Content                                             | Becomes in the build    |
| -------------------------- | --------------------------------------------------- | ----------------------- |
| `FINANCE_GOOGLE_CLIENT_ID` | Web OAuth client ID (`…apps.googleusercontent.com`) | `VITE_GOOGLE_CLIENT_ID` |
| `FINANCE_SPREADSHEET_ID`   | The spreadsheet ID only (no URL)                    | `VITE_SPREADSHEET_ID`   |

- Both are **public identifiers**: they ship in the bundle and anyone can read them. **They are not secrets.** Never publish a client secret, API key, refresh token, service token or data. Do not use GitHub Secrets to fake secrecy.
- With both variables valid, the app offers **Sign in with Google** directly, on any device, with nothing to type. With no variables (or an invalid/partial value) only the fictitious demo is published.
- The scope is `spreadsheets.readonly` (it can read other spreadsheets the account can access; the app queries only the configured ID). Google sign-in does not guarantee MFA on every session. Routes share the `https://byetevinn.github.io` origin; there is no per-route isolation.
- GitHub may print variable values in the build step log; they are public, so this is accepted.
- Gate: set the variables only after CI/security/E2E are green; trigger the publication once, on the approved SHA.
