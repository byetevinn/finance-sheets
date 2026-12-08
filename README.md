# Finance Sheets

![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-blue) ![Source-available](https://img.shields.io/badge/source--available-not%20OSI-lightgrey)

Source-available, self-hosted personal finance and shared expense management powered by Google Sheets.

**Status:** MVP in planning. No production deployment or authentication is available yet.

## Goals

- Personal receivables, payables, installments and payment history.
- Shared expenses, trips, events, flexible splits and settlements.
- Private data in each user's own Google Sheets/Drive, not in GitHub.
- Responsive, accessible, installable PWA; English and Brazilian Portuguese.
- Zero additional monthly cost within applicable free quotas.
- Google OAuth with Google-account two-step verification recommended; no custom password database.
- Read-only web MVP; data entry via the owner's authorized tools and spreadsheet.
- Rotating native Google Drive backups through Apps Script.

## Architecture

React + TypeScript + Vite, Tailwind CSS and shadcn/ui; charts with Recharts; Google Identity Services and Sheets API; GitHub Pages; Apps Script for scheduled backups. No dedicated backend, custom MCP or paid infrastructure in the MVP.

Public code is not private hosting. Authentication and Google file permissions protect the data. Never embed real records, spreadsheet IDs, account allowlists, tokens or credentials in public builds or commits. The demo uses synthetic data only.

## Roadmap

See [issues](https://github.com/byetevinn/finance-sheets/issues) and [engineering rules](AGENTS.md). Installation and configuration guides will be published with the working MVP.

## License

Source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE) (`PolyForm-Noncommercial-1.0.0`) for version 2.0.0 and later; not an OSI open-source license. Noncommercial use and modification are permitted under the official terms; commercial use by third parties requires authorization. Version v1.0.0 was released under MIT and remains under MIT ([preserved text](docs/legal/licenca-mit-v1.0.0.md)). Details: [licensing](docs/legal/licenciamento.md) · [contributing](CONTRIBUTING.md).

[Português (Brasil)](docs/readme-pt-br.md)
