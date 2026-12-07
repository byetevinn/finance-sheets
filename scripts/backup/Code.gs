/* Finance Sheets: standalone Apps Script. Configuration is supplied by the owner. */
var BACKUP_MARKER = "finance-sheets-backup-v1:";
var BACKUP_LIMITS = { recent: 4, daily: 3, weekly: 2, monthly: 1 };

function backupHourly() {
  return withBackupLock_(function () {
    return runBackups_(false);
  });
}

function createCriticalSnapshot() {
  return withBackupLock_(function () {
    return runBackups_(true);
  });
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

function runBackups_(critical) {
  var properties = PropertiesService.getScriptProperties();
  var sourceId = properties.getProperty("SOURCE_FILE_ID");
  var folderId = properties.getProperty("BACKUP_FOLDER_ID");
  if (!sourceId || !folderId) throw new Error("Backup configuration missing");
  var source = DriveApp.getFileById(sourceId);
  if (source.getMimeType() !== MimeType.GOOGLE_SHEETS)
    throw new Error("Source must be a Google spreadsheet");
  var folder = DriveApp.getFolderById(folderId);
  var timezone = Session.getScriptTimeZone();
  var now = new Date();
  var revision = String(source.getLastUpdated().getTime());
  var periods = {
    recent: Utilities.formatDate(now, timezone, "yyyy-MM-dd-HH"),
    daily: Utilities.formatDate(now, timezone, "yyyy-MM-dd"),
    weekly: Utilities.formatDate(now, timezone, "YYYY-'W'ww"),
    monthly: Utilities.formatDate(now, timezone, "yyyy-MM"),
  };
  var existing = listManaged_(folder, sourceId);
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
  var created = [];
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
      sourceId: sourceId,
      tier: tier,
      period: period,
      revision: revision,
      createdAt: now.getTime(),
    };
    var copy = source.makeCopy(
      "Finance Sheets backup " + tier + " " + period,
      folder,
    );
    validateCopy_(source, copy);
    if (String(source.getLastUpdated().getTime()) !== revision)
      throw new Error("Source changed during backup");
    protectCopy_(copy);
    copy.setDescription(BACKUP_MARKER + JSON.stringify(meta));
    if (copy.getDescription() !== BACKUP_MARKER + JSON.stringify(meta))
      throw new Error("Backup marker validation failed");
    created.push(copy.getId());
  });
  if (!critical && created.length) rotateManaged_(folder, sourceId);
  return { created: created.length };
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
      });
  });
}

function installHourlyTrigger() {
  var exists = ScriptApp.getProjectTriggers().some(function (trigger) {
    return trigger.getHandlerFunction() === "backupHourly";
  });
  if (!exists)
    ScriptApp.newTrigger("backupHourly").timeBased().everyHours(1).create();
}
