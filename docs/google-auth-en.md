# Google authorization

Configure your own Google Cloud project, enable the Google Sheets API and register the required JavaScript origins on your web OAuth client. Never publish a client secret. The app requests exactly `openid`, `https://www.googleapis.com/auth/userinfo.email` and `https://www.googleapis.com/auth/spreadsheets.readonly`. Access also depends on spreadsheet permissions.

The access token stays in memory. After authorization, the app calls UserInfo with the same token and checks `sub`, email and `email_verified`. It remembers a verified identity only after successfully reading the spreadsheet; this optional minimal preference is not proof of authorization. An unverified legacy hint is migrated only after comparison. A mismatch blocks the read and requires an explicit choice. If identity is unavailable, an interactive sign-in can proceed after a successful read without remembering an unverified identity; a remembered account is never loaded without verification, even after a user gesture; choose another account or forget the preference.

One automatic recovery attempt may run on reopening; if it fails, use **Continue with Google** or **Use another account**. Silent recovery is not guaranteed. **Forget** removes the preference; **Sign out** clears data, revokes authorization and prevents automatic re-entry. Google controls the account session, passkeys and two-step verification. Tokens and financial data are not stored offline.

Real Google behavior requires owner validation; no real result is recorded in this delivery. See the [owner's checklist](quality/homologacao-v2-1-0.md).
