# Google authorization

Configure your own Google Cloud project, enable the Google Sheets API and configure the OAuth consent screen. Create a web OAuth client and register the authorized JavaScript origins for development or GitHub Pages. Provide the client ID at runtime; never publish a client secret. The only requested scope is `spreadsheets.readonly`; access also depends on Google file permissions.

The app must load Google Identity Services before using the adapter. The token stays in memory only; expiration, sign-out, and 401/403 responses must also clear the snapshot shown by the UI. There is no private offline storage. UI integration is still needed to enforce snapshot clearing.

Two-step verification (2SV) and passkeys belong to the Google account. Google may reuse an existing authenticated session; a new second factor on each access is not promised. Consent, quota and test-user limits depend on the Google project configuration. No real account or file was accessed during implementation.

## Remembering the account and resuming the session (#60)

With no backend, the app **never stores tokens or data**. It may remember, in this browser only, a minimal preference (`localStorage`, key `finance-sheets:account:v1`): that the account should be remembered and, if you provide it, an e-mail used as a hint (`login_hint`). The e-mail is **not verified** (the Google token model does not identify the account); access is decided by Google and the spreadsheet permission. The preference is stored only after a successful authorization and spreadsheet read, never for an account without access.

On reload with a remembered account the app makes **one** attempt without UI (`prompt: 'none'`). If Google or the browser needs interaction (blocked popup, no session, consent), **Continue with Google** (one click) and **Use another account** appear. Silent recovery and a seven-day session are not promised: the token is short-lived and controlled by Google; only the preference lasts.

- **Switch account:** clears data and the old preference and opens Google's chooser without revoking the previous account.
- **Forget account:** removes only this browser's preference; it does not end the current session or revoke access.
- **Sign out and clear data:** revokes the app's authorization in this browser, clears data, removes the hint and prevents automatic re-entry (also in other open tabs). It does not sign you out of Google.
- **Shared device:** use Sign out or Forget.

Full decision, limits and the pending verified-identity decision: [sessao-longa-decisao.md](security/sessao-longa-decisao.md).
