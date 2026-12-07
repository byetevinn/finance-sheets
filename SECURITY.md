# Security policy

The repository is public; user data must remain private in the user's Google account. Do not post secrets, personal data or exploitable vulnerability details in public issues. Use GitHub private vulnerability reporting if enabled, or contact the maintainer privately.

MVP: Google Identity Services, read-only Sheets access, least privilege, tokens held in memory, no private data in static assets or service-worker caches. Google account two-step verification is recommended and documented; the application does not enforce a fresh second factor on each login. A separate app-level MFA or backend is outside the MVP.

Backups remain in private Drive folders. Same-owner protections and agent instructions are safeguards against mistakes, not an immutable access boundary. Test restoration on a copy before touching production.
