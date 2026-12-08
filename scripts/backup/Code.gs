/* Finance Sheets: standalone Apps Script (V8). Configuration is supplied by the owner. */
var BACKUP_MARKER = "finance-sheets-backup-v1:";
var BACKUP_TIMEZONE = "America/Sao_Paulo";
var BACKUP_LIMITS = { recent: 4, daily: 3, weekly: 2, monthly: 1 };

function backupHourly() {
  return executeWithSummary_("hourly", function () {
    return withBackupLock_(function () {
      return runBackups_(false);
    });
  });
}

function createCriticalSnapshot() {
  return executeWithSummary_("critical", function () {
    return withBackupLock_(function () {
      return runBackups_(true);
    });
  });
}

/* Only errors created by fail_ carry a message that is safe to log or rethrow. Native exceptions
   (Drive/Sheets/Properties) may embed IDs, names or values, so they are replaced by a generic error. */
function fail_(message) {
  var error = new Error(message); /* the only direct Error construction */
  error.backupSafe = true;
  return error;
}

function safeMessage_(error) {
  return error && error.backupSafe === true
    ? String(error.message)
    : "Unexpected backup error";
}

function executeWithSummary_(actionName, fn) {
  var startedAt = Date.now();
  try {
    var result = fn();
    Logger.log(
      JSON.stringify({
        action: actionName,
        status: "ok",
        created: result.created,
        trashed: result.trashed,
        tiers: result.tiers,
        durationMs: Date.now() - startedAt,
      }),
    );
    return result;
  } catch (error) {
    var message = safeMessage_(error);
    Logger.log(
      JSON.stringify({
        action: actionName,
        status: "error",
        message: message,
        durationMs: Date.now() - startedAt,
      }),
    );
    // Rethrown without cause: no native message or stack frames leave this function.
    throw fail_(message);
  }
}

function withBackupLock_(action) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw fail_("Backup lock unavailable");
  try {
    return action();
  } finally {
    lock.releaseLock();
  }
}

function readConfig_() {
  var properties = PropertiesService.getScriptProperties();
  var sourceId = (properties.getProperty("SOURCE_FILE_ID") || "").trim();
  var folderId = (properties.getProperty("BACKUP_FOLDER_ID") || "").trim();
  var env = (properties.getProperty("BACKUP_ENV") || "").trim();
  if (!sourceId || !folderId) throw fail_("Backup configuration missing");
  if (sourceId === folderId)
    throw fail_("Source and backup folder IDs must differ");
  // Explicit label only: it separates managed copies but does not prove the data is fictitious.
  if (env !== "test" && env !== "production")
    throw fail_("BACKUP_ENV must be test or production");
  return { sourceId: sourceId, folderId: folderId, env: env };
}

/** ISO-8601 week of a yyyy-MM-dd date already formatted in BACKUP_TIMEZONE (locale independent). */
function isoWeek_(ymd) {
  var p = ymd.split("-").map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  var day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  var year = d.getUTCFullYear();
  var week = Math.ceil(((d - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return year + "-W" + (week < 10 ? "0" : "") + week;
}

function runBackups_(critical) {
  var cfg = readConfig_();
  var source = DriveApp.getFileById(cfg.sourceId);
  if (source.isTrashed && source.isTrashed())
    throw fail_("Source spreadsheet is trashed");
  if (source.getMimeType() !== MimeType.GOOGLE_SHEETS)
    throw fail_("Source must be a Google spreadsheet");
  var folder = DriveApp.getFolderById(cfg.folderId);
  if (folder.isTrashed && folder.isTrashed())
    throw fail_("Backup folder is trashed");
  var now = new Date();
  var revision = String(source.getLastUpdated().getTime());
  var periods = {
    recent: Utilities.formatDate(now, BACKUP_TIMEZONE, "yyyy-MM-dd-HH"),
    daily: Utilities.formatDate(now, BACKUP_TIMEZONE, "yyyy-MM-dd"),
    weekly: isoWeek_(Utilities.formatDate(now, BACKUP_TIMEZONE, "yyyy-MM-dd")),
    monthly: Utilities.formatDate(now, BACKUP_TIMEZONE, "yyyy-MM"),
  };
  var existing = listManaged_(folder, cfg.sourceId, cfg.env);
  var latestRecent = existing
    .filter(function (item) {
      return item.meta.tier === "recent";
    })
    .sort(function (a, b) {
      return b.meta.createdAt - a.meta.createdAt;
    })[0];
  var tiers = critical
    ? ["critical"]
    : ["recent", "daily", "weekly", "monthly"];
  var createdTiers = [];
  tiers.forEach(function (tier) {
    var period = tier === "critical" ? String(now.getTime()) : periods[tier];
    if (
      tier === "recent" &&
      latestRecent &&
      latestRecent.meta.revision === revision
    )
      return;
    if (
      existing.some(function (item) {
        return item.meta.tier === tier && item.meta.period === period;
      })
    )
      return;
    var meta = {
      version: 1,
      sourceId: cfg.sourceId,
      env: cfg.env,
      tier: tier,
      period: period,
      revision: revision,
      createdAt: now.getTime(),
    };
    createVerifiedCopy_(source, folder, cfg.sourceId, meta);
    createdTiers.push(tier);
  });
  // Rotation also runs when nothing was created, so a retry finishes a partly failed rotation.
  // A failed creation throws above and never reaches this point.
  var trashed = critical ? 0 : rotateManaged_(folder, cfg.sourceId, cfg.env);
  return {
    created: createdTiers.length,
    trashed: trashed,
    tiers: createdTiers,
  };
}

function createVerifiedCopy_(source, folder, sourceId, meta) {
  var copy = source.makeCopy(
    "Finance Sheets backup " + meta.tier + " " + meta.period,
    folder,
  );
  try {
    validateCopy_(source, copy);
    if (String(source.getLastUpdated().getTime()) !== meta.revision)
      throw fail_("Source changed during backup");
    protectCopy_(copy);
    var marker = BACKUP_MARKER + JSON.stringify(meta);
    copy.setDescription(marker);
    if (copy.getDescription() !== marker)
      throw fail_("Backup marker validation failed");
  } catch (primaryError) {
    if (copy && copy.getId && copy.getId() !== sourceId) {
      try {
        copy.setTrashed(true);
      } catch (cleanupError) {
        throw fail_(
          safeMessage_(primaryError) +
            " (cleanup failed; remove unverified copy manually)",
        );
      }
    }
    throw primaryError;
  }
}

function validateCopy_(source, copy) {
  if (
    copy.getId() === source.getId() ||
    copy.getMimeType() !== MimeType.GOOGLE_SHEETS
  )
    throw fail_("Invalid backup copy");
  var originalSheets = SpreadsheetApp.openById(source.getId()).getSheets();
  var backupSheets = SpreadsheetApp.openById(copy.getId()).getSheets();
  if (!originalSheets.length || originalSheets.length !== backupSheets.length)
    throw fail_("Backup structure validation failed");
  originalSheets.forEach(function (original, index) {
    var backup = backupSheets[index];
    if (original.getName() !== backup.getName())
      throw fail_("Backup structure validation failed");
    var sourceRange = original.getDataRange();
    var backupRange = backup.getDataRange();
    var sourceValues = sourceRange.getValues();
    var backupValues = backupRange.getValues();
    var sourceFormulas = sourceRange.getFormulas();
    var backupFormulas = backupRange.getFormulas();
    if (JSON.stringify(sourceFormulas) !== JSON.stringify(backupFormulas))
      throw fail_("Backup formula validation failed");
    if (sourceValues.length !== backupValues.length)
      throw fail_("Backup value validation failed");
    sourceValues.forEach(function (row, rowIndex) {
      if (
        !backupValues[rowIndex] ||
        row.length !== backupValues[rowIndex].length
      )
        throw fail_("Backup value validation failed");
      row.forEach(function (value, columnIndex) {
        if (
          !sourceFormulas[rowIndex][columnIndex] &&
          JSON.stringify(value) !==
            JSON.stringify(backupValues[rowIndex][columnIndex])
        )
          throw fail_("Backup value validation failed");
      });
    });
  });
}

function protectCopy_(copy) {
  SpreadsheetApp.openById(copy.getId())
    .getSheets()
    .forEach(function (sheet) {
      var protection = sheet.protect();
      protection.setDescription(
        "Finance Sheets backup: proteção contra edição acidental",
      );
      protection.setWarningOnly(true);
    });
}

function installHourlyTrigger() {
  readConfig_(); // never schedule an unusable configuration
  var triggers = ScriptApp.getProjectTriggers().filter(function (trigger) {
    return trigger.getHandlerFunction() === "backupHourly";
  });
  var wrongType = triggers.filter(function (trigger) {
    return trigger.getEventType() !== ScriptApp.EventType.CLOCK;
  });
  // Never deletes triggers. The API does not expose the interval: confirm "every hour" manually.
  if (wrongType.length)
    throw fail_("backupHourly trigger has a non-time type; fix it manually");
  if (triggers.length > 1)
    throw fail_(
      "Duplicate backupHourly triggers detected (" +
        triggers.length +
        "); remove extras manually in Apps Script Triggers",
    );
  if (triggers.length === 1) return { installed: false, total: 1 };
  ScriptApp.newTrigger("backupHourly").timeBased().everyHours(1).create();
  return { installed: true, total: 1 };
}
