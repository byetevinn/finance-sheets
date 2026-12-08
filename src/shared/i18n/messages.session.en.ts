/** Remembered account, recovery, data refresh and version (#60). */
export const sessionEn = {
  "login.remember": "Remember this account on this device",
  "login.rememberHelp":
    "Stores only a preference in this browser (an account identifier verified by Google; no password, token or spreadsheet data). You can forget it any time.",
  "notice.accountMismatch":
    "The account that authorized is not the remembered one, so no data was shown. Use “Use another account” to switch, or try again with the remembered account.",
  "notice.identityRequired":
    "The remembered account could not be verified. No data was loaded. Try again, use another account, or forget the account on this device.",
  "notice.identityUnavailable":
    "Access was granted, but the account could not be identified (partial consent or a temporary failure). It will not be remembered on this device.",
  "session.scopeDenied":
    "The spreadsheet read permission was not granted. Authorize again and keep the spreadsheets permission ticked.",
  "login.continue": "Continue with Google",
  "login.otherAccount": "Use another account",
  "login.remembered": "Remembered account",
  "login.rememberedHidden": "An account is remembered on this device.",
  "login.recovering": "Resuming your session with Google…",
  "login.recoveryFailed":
    "Automatic resume was not possible. Continue with Google to authorize again.",
  "login.expired":
    "The authorization expired and the data was removed from the screen. Continue with Google to authorize again.",
  "account.menu": "Account",
  "account.switch": "Switch account",
  "account.switchHelp":
    "Clears the data on screen and opens the Google account chooser, without using the previous account.",
  "account.forget": "Forget account on this device",
  "account.forgetHelp":
    "Removes the memory from this browser. It does not end the current session or revoke access at Google.",
  "account.signOutHelp":
    "Revokes the app's authorization in this browser, clears the data and prevents automatic re-entry. It does not sign out of your Google account.",
  "account.remembered": "Remembered account",
  "account.none": "No account remembered on this device.",
  "sync.refresh": "Refresh data",
  "sync.refreshing": "Refreshing…",
  "sync.lastUpdated": "Last updated",
  "sync.never": "Not refreshed yet",
  "sync.failed":
    "Could not refresh. The data shown is from the last successful update:",
  "sync.offline":
    "You are offline. The data shown may be outdated; last update:",
  "sync.retry": "Try again",
  "version.label": "Version",
  "version.candidate": "candidate",
} as const;
