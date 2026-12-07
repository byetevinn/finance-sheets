# Google authorization

Configure your own Google Cloud project, enable the Google Sheets API and configure the OAuth consent screen. Create a web OAuth client and register the authorized JavaScript origins for development or GitHub Pages. Provide the client ID at runtime; never publish a client secret. The only requested scope is `spreadsheets.readonly`; access also depends on Google file permissions.

The app must load Google Identity Services before using the adapter. The token stays in memory only; expiration, sign-out, and 401/403 responses must also clear the snapshot shown by the UI. There is no private offline storage. UI integration is still needed to enforce snapshot clearing.

Two-step verification (2SV) and passkeys belong to the Google account. Google may reuse an existing authenticated session; a new second factor on each access is not promised. Consent, quota and test-user limits depend on the Google project configuration. No real account or file was accessed during implementation.
