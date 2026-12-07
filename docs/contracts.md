# Foundation contracts

`src/app` owns bootstrap and routing. Features compose presentation and consume domain types and data interfaces. `src/domain` holds types and pure rules; `src/data` defines adapters. Shared UI, utilities, localization, and styles belong in their respective `src/shared` and `src/styles` directories. UI components may be added to `src/shared/ui` using the project's shadcn/ui structure when needed.

`DataSource.getSnapshot()` returns the collections in `FinancialSnapshot`. IDs are strings, money is integer cents, and dates are ISO `yyyy-mm-dd` or null. The fixture adapter returns empty collections; record fields beyond IDs will be defined with their feature contracts.

Use pnpm, then run `pnpm ci` before a PR. Each feature has its own branch and linked issue; include a checklist, validation evidence and maintainer assignee. Run E2E for critical flows when applicable.

## Skills de projeto

As instruções específicas para agentes estão em `.agents/skills/`: `architecture`, `ui-ux`, `react-engineering`, `financial-domain`, `security`, `testing` e `documentation`. Consulte a skill pertinente antes da tarefa e aplique-a dentro do escopo autorizado. Elas não substituem `AGENTS.md` nem o contrato do MVP.
