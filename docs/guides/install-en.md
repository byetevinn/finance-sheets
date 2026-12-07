# Local installation and updates

The MVP is under development. The demo uses synthetic data; the private connection still requires integration and acceptance testing. Do not use real financial data for development or tests.

With Node.js 24 and pnpm 11.24, run in the repository clone:

```sh
pnpm install --frozen-lockfile
pnpm run ci
pnpm dev
```

Open the local address printed by Vite. `pnpm run ci` runs formatting, lint, type checking, tests and build. To update a fork, review and incorporate the desired changes, reinstall with the frozen lockfile and rerun CI. Do not store private IDs, tokens or credentials in the repository.

The 17-sheet contract and synthetic fixture are described in [schema-google-sheets.md](../data/schema-google-sheets.md) and [template-sintetico.md](../data/template-sintetico.md). See the [Google authorization](../google-auth-en.md), [Pages](pages-en.md) and [PWA](pwa.md) guides. The backup guide is being prepared in PR #24. Pages publishing remains disabled. Google manages account 2SV; a new second factor for each session is not promised.
