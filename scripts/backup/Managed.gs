/* Finance Sheets backup: managed-copy markers, listing and rotation. Same Apps Script project as Code.gs. */
var PERIOD_FORMAT = {
  recent: /^\d{4}-\d{2}-\d{2}-\d{2}$/,
  daily: /^\d{4}-\d{2}-\d{2}$/,
  weekly: /^\d{4}-W\d{2}$/,
  monthly: /^\d{4}-\d{2}$/,
  critical: /^\d+$/,
};

/** Markers are labels, not signatures: validation rules out malformed ones, never proves authenticity. */
function validMeta_(meta, sourceId) {
  return (
    !!meta &&
    meta.version === 1 &&
    meta.sourceId === sourceId &&
    Object.prototype.hasOwnProperty.call(PERIOD_FORMAT, meta.tier) &&
    typeof meta.period === "string" &&
    PERIOD_FORMAT[meta.tier].test(meta.period) &&
    typeof meta.revision === "string" &&
    /^\d+$/.test(meta.revision) &&
    typeof meta.createdAt === "number" &&
    isFinite(meta.createdAt) &&
    meta.createdAt > 0
  );
}

/** Managed copies of this source and environment. Legacy markers (no/unknown env) are never listed. */
function listManaged_(folder, sourceId, env) {
  var iterator = folder.getFiles();
  var found = [];
  var otherEnv = false;
  while (iterator.hasNext()) {
    var file = iterator.next();
    if (file.getId() === sourceId) continue;
    if (file.isTrashed && file.isTrashed()) continue;
    if (file.getMimeType() !== MimeType.GOOGLE_SHEETS) continue;
    var description = file.getDescription() || "";
    if (description.indexOf(BACKUP_MARKER) !== 0) continue;
    try {
      var meta = JSON.parse(description.slice(BACKUP_MARKER.length));
      if (!validMeta_(meta, sourceId)) continue;
      if (meta.env === env) found.push({ file: file, meta: meta });
      else if (meta.env === "test" || meta.env === "production")
        otherEnv = true;
    } catch (error) {
      /* Invalid marker is never eligible for rotation. */
    }
  }
  if (otherEnv) throw fail_("Backup folder mixes environments for this source");
  return found;
}

function rotateManaged_(folder, sourceId, env) {
  var existing = listManaged_(folder, sourceId, env);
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
      .slice(BACKUP_LIMITS[tier]) // newest valid copies are always kept
      .forEach(function (item) {
        item.file.setTrashed(true);
        trashedCount++;
      });
  });
  return trashedCount;
}
