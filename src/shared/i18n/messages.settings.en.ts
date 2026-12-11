/** Settings hub (#93): sections, real states and on-demand explanations. */
export const settingsEn = {
  "cfg.tabs": "Settings sections",
  "cfg.tab.account": "Account and session",
  "cfg.tab.appearance": "Appearance and language",
  "cfg.tab.privacy": "Privacy",
  "cfg.tab.integration": "Integration and data",
  "cfg.tab.install": "Installation",
  "cfg.tab.about": "About",
  "cfg.authVsPref.title": "A preference is not an authorization",
  "cfg.authVsPref.body":
    "Theme, language and privacy are preferences stored on this device and grant no data access. Access to the spreadsheet is the Google authorization: it lives only in this tab's memory and ends when you sign out, switch account or close the tab.",
  "cfg.account.technical": "Session details",
  "cfg.account.mode": "Mode",
  "cfg.account.mode.private": "Own spreadsheet (read-only)",
  "cfg.account.mode.demo": "Demo with fictitious data",
  "cfg.account.mode.none": "No active session",
  "cfg.appearance.note":
    "These choices apply to this device and browser only; nothing is sent to a server.",
  "cfg.privacy.body":
    "Hiding values replaces amounts with marks; hiding identification replaces names and free text with pseudonyms. The two modes are independent and apply to lists, search, copy and charts.",
  "cfg.privacy.shortcuts": "Keyboard shortcuts to toggle privacy",
  "cfg.integration.status": "Connection",
  "cfg.integration.state.private": "Connected to the spreadsheet, read-only",
  "cfg.integration.state.demo": "Demo (no spreadsheet connected)",
  "cfg.integration.state.none": "Not connected",
  "cfg.integration.updated": "Last update",
  "cfg.integration.updatedNever": "No successful read yet",
  "cfg.integration.refresh": "Refresh now",
  "cfg.integration.auto": "Automatic sign-in",
  "cfg.integration.auto.on":
    "On for this device: the remembered account resumes when the app opens.",
  "cfg.integration.auto.off":
    "Off: sign-in is manual and no account is remembered.",
  "cfg.integration.technical": "Technical details",
  "cfg.integration.technicalBody":
    "Reading uses view-only permission and the spreadsheet published by the owner. The app never writes to the spreadsheet, keeps no backups and does not monitor it in the background: data changes only when you refresh.",
  "cfg.integration.config.published": "Configuration published with the app",
  "cfg.integration.config.manual": "Configuration entered manually",
  "cfg.about.readOnly": "Read-only application",
  "cfg.about.privacy":
    "No token, private ID or financial data is included in the published version.",
} as const;
