export type BackupTier = "recent" | "daily" | "weekly" | "monthly" | "critical";
export interface ManagedBackup {
  id: string;
  tier: BackupTier;
  createdAt: number;
}

const limits: Record<Exclude<BackupTier, "critical">, number> = {
  recent: 4,
  daily: 3,
  weekly: 2,
  monthly: 1,
};

/** Call only after the replacement copy has been validated. */
export function backupsToRotate(
  backups: readonly ManagedBackup[],
  copyValidated: boolean,
): string[] {
  if (!copyValidated) return [];
  const ids = new Set<string>();
  for (const backup of backups) {
    if (!backup.id || ids.has(backup.id) || !Number.isFinite(backup.createdAt))
      throw new Error("Invalid backup metadata");
    ids.add(backup.id);
  }
  return (
    Object.keys(limits) as Array<Exclude<BackupTier, "critical">>
  ).flatMap((tier) =>
    backups
      .filter((backup) => backup.tier === tier)
      .sort(
        (a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id, "en"),
      )
      .slice(limits[tier])
      .map((backup) => backup.id),
  );
}
