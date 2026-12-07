# Acceptance and release checklist

This checklist is not evidence of execution. Record sanitized links and results before releasing a version.

- [ ] Confirm issues #4 through #11 are integrated and their pull requests reviewed.
- [ ] Run `pnpm run ci` on the release candidate and record the results.
- [ ] Validate critical flows with E2E and synthetic data only, including routes and page refresh.
- [ ] Validate denied access, expiration, sign-out and removal of displayed data with mocked services.
- [ ] Verify private data and tokens are neither persisted nor stored in the offline cache.
- [ ] Reconcile amounts, reference months, reversals and event balances using synthetic fixtures.
- [ ] Simulate copy failure, retention and selective recovery with synthetic copies.
- [ ] Review bilingual OAuth, Sheets, backup, Pages and PWA guides and record limitations.
- [ ] Inspect artifacts and evidence for secrets, private IDs and personal data.
- [ ] Record version, commit, risks and rollback procedure.

Final integration depends on ongoing work. No real Google Drive or Sheets test was performed; Google authentication and file permissions are the platform's and owner's responsibilities.
