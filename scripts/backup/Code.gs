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
    var msg = error instanceof Error ? error.message : String(error);
    Logger.log(
      JSON.stringify({
        action: actionName,
        status: "error",
        message: msg,
        durationMs: Date.now() - startedAt,
      }),
    );
    throw error;
  }
}

function withBackupLock_(action) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("Backup lock unavailable");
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
  var env = (properties.getProperty("BACKUP_ENV") || "default").trim();
  if (!sourceId || !folderId) throw new Error("Backup configuration missing");
  if (sourceId === folderId)
    throw new Error("Source and backup folder IDs must differ");
  return { sourceId: sourceId, folderId: folderId, env: env };
}

function runBackups_(critical) {
  var cfg = readConfig_();
  var source = DriveApp.getFileById(cfg.sourceId);
  if (source.isTrashed && source.isTrashed())
    throw new Error("Source spreadsheet is trashed");
  if (source.getMimeType() !== MimeType.GOOGLE_SHEETS)
    throw new Error("Source must be a Google spreadsheet");
  var folder = DriveApp.getFolderById(cfg.folderId);
  if (folder.isTrashed && folder.isTrashed())
    throw new Error("Backup folder is trashed");
  var now = new Date();
  var revision = String(source.getLastUpdated().getTime());
  var periods = {
    recent: Utilities.formatDate(now, BACKUP_TIMEZONE, "yyyy-MM-dd-HH"),
    daily: Utilities.formatDate(now, BACKUP_TIMEZONE, "yyyy-MM-dd"),
    weekly: Utilities.formatDate(now, BACKUP_TIMEZONE, "YYYY-'W'ww"),
    monthly: Utilities.formatDate(now, BACKUP_TIMEZONE, "yyyy-MM"),
  };
  var existing = listManaged_(folder, cfg.sourceId);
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
  var trashed =
    !critical && createdTiers.length ? rotateManaged_(folder, cfg.sourceId) : 0;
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
      throw new Error("Source changed during backup");
    protectCopy_(copy);
    var marker = BACKUP_MARKER + JSON.stringify(meta);
    copy.setDescription(marker);
    if (copy.getDescription() !== marker)
      throw new Error("Backup marker validation failed");
  } catch (primaryError) {
    if (copy && copy.getId && copy.getId() !== sourceId) {
      try {
        copy.setTrashed(true);
      } catch (cleanupError) {
        var msg =
          primaryError instanceof Error
            ? primaryError.message
            : String(primaryError);
        throw new Error(
          msg + " (cleanup failed; remove unverified copy manually)",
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
    throw new Error("Invalid backup copy");
  var originalSheets = SpreadsheetApp.openById(source.getId()).getSheets();
  var backupSheets = SpreadsheetApp.openById(copy.getId()).getSheets();
  if (!originalSheets.length || originalSheets.length !== backupSheets.length)
    throw new Error("Backup structure validation failed");
  originalSheets.forEach(function (original, index) {
    var backup = backupSheets[index];
    if (original.getName() !== backup.getName())
      throw new Error("Backup structure validation failed");
    var sourceRange = original.getDataRange();
    var backupRange = backup.getDataRange();
    var sourceValues = sourceRange.getValues();
    var backupValues = backupRange.getValues();
    var sourceFormulas = sourceRange.getFormulas();
    var backupFormulas = backupRange.getFormulas();
    if (JSON.stringify(sourceFormulas) !== JSON.stringify(backupFormulas))
      throw new Error("Backup formula validation failed");
    if (sourceValues.length !== backupValues.length)
      throw new Error("Backup value validation failed");
    sourceValues.forEach(function (row, rowIndex) {
      if (
        !backupValues[rowIndex] ||
        row.length !== backupValues[rowIndex].length
      )
        throw new Error("Backup value validation failed");
      row.forEach(function (value, columnIndex) {
        if (
          !sourceFormulas[rowIndex][columnIndex] &&
          JSON.stringify(value) !==
            JSON.stringify(backupValues[rowIndex][columnIndex])
        )
          throw new Error("Backup value validation failed");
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

function listManaged_(folder, sourceId) {
  var iterator = folder.getFiles();
  var found = [];
  while (iterator.hasNext()) {
    var file = iterator.next();
    if (file.getId() === sourceId) continue;
    if (file.isTrashed && file.isTrashed()) continue;
    if (file.getMimeType() !== MimeType.GOOGLE_SHEETS) continue;
    var description = file.getDescription() || "";
    if (description.indexOf(BACKUP_MARKER) !== 0) continue;
    try {
      var meta = JSON.parse(description.slice(BACKUP_MARKER.length));
      if (
        meta.version === 1 &&
        meta.sourceId === sourceId &&
        typeof meta.createdAt === "number" &&
        typeof meta.period === "string" &&
        (meta.tier === "critical" ||
          Object.prototype.hasOwnProperty.call(BACKUP_LIMITS, meta.tier))
      )
        found.push({ file: file, meta: meta });
    } catch (error) {
      /* Invalid marker is never eligible for rotation. */
    }
  }
  return found;
}

function rotateManaged_(folder, sourceId) {
  var existing = listManaged_(folder, sourceId);
  var trashedCount = 0;
  Object.keys(BACKUP_LIMITS).forEach(function (tier) {
    existing
      .filter(function (item) {
        return item.meta.tier === tier;
      })
      .sort(function (a, b) {
        return (
          b.meta.createdAt - a.meta.createdAt ||
          a.file.getId().localeCompare(b.file.getId())
        );
      })
      .slice(BACKUP_LIMITS[tier])
      .forEach(function (item) {
        item.file.setTrashed(true);
        trashedCount++;
      });
  });
  return trashedCount;
}

function installHourlyTrigger() {
  var triggers = ScriptApp.getProjectTriggers().filter(function (trigger) {
    return trigger.getHandlerFunction() === "backupHourly";
  });
  if (triggers.length > 1) {
    throw new Error(
      "Duplicate backupHourly triggers detected (" +
        triggers.length +
        "); remove extras manually in Apps Script Triggers",
    );
  }
  if (triggers.length === 1) return { installed: false, total: 1 };
  ScriptApp.newTrigger("backupHourly").timeBased().everyHours(1).create();
  return { installed: true, total: 1 };
}
