# GitHub Pages

In a public fork, enable GitHub Pages with GitHub Actions as its source if it is available free of charge. The workflow is started manually and deploys only `main` after its CI. The application uses a relative base and hash routes. Do not include private spreadsheets, tokens or client secrets in the build; demos must use synthetic data.

For OAuth, register the fork's HTTPS origin in the Google client, without paths or fragments. See the Google authorization guide. To roll back a deployment, revert the commit on `main` and run the approved deployment workflow; do not force push. Availability and deployment still need verification in the destination repository.

## One-time sign-in configuration (public identifiers via Secrets for log masking)

The publication build reads two **repository Secrets** (Settings → Secrets and variables → Actions → **Secrets**) solely as masked log transport:

| Secret                     | Content                                             | Becomes in the build    |
| -------------------------- | --------------------------------------------------- | ----------------------- |
| `FINANCE_GOOGLE_CLIENT_ID` | Web OAuth client ID (`…apps.googleusercontent.com`) | `VITE_GOOGLE_CLIENT_ID` |
| `FINANCE_SPREADSHEET_ID`   | The spreadsheet ID only (no URL)                    | `VITE_SPREADSHEET_ID`   |

- Both are **public identifiers**: they ship in the bundle and anyone can read them. **They are not real secrets.** GitHub Secrets are used exclusively so the runner masks (`***`) workflow logs; historical logs are not rewritten, and legacy `vars` may remain temporarily for rollback. Never publish a client secret, API key, refresh token, service token or data.
- With both secrets valid, the app offers **Sign in with Google** directly, on any device, with nothing to type. With both unset, only the fictitious demo is published; a partial pair fails the build without printing values.
- The scope is `spreadsheets.readonly` (it can read other spreadsheets the account can access; the app queries only the configured ID). Google sign-in does not guarantee MFA on every session. Routes share the `https://byetevinn.github.io` origin; there is no per-route isolation.
- Gate: set the secrets only after CI/security/E2E are green; trigger the publication once, on the approved SHA.
