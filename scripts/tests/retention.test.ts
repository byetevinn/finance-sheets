import { expect, it } from "vitest";
import {
  backupsToRotate,
  type BackupTier,
  type ManagedBackup,
} from "../backup/retention";

it("retains four recent, three daily, two weekly, one monthly and critical snapshots", () => {
  const counts: Array<[BackupTier, number]> = [
    ["recent", 5],
    ["daily", 4],
    ["weekly", 3],
    ["monthly", 2],
    ["critical", 2],
  ];
  const backups: ManagedBackup[] = counts.flatMap(([tier, count]) =>
    Array.from({ length: count }, (_, index) => ({
      id: `${tier}-${index}`,
      tier,
      createdAt: index,
    })),
  );
  expect(backupsToRotate(backups, true).sort()).toEqual([
    "daily-0",
    "monthly-0",
    "recent-0",
    "weekly-0",
  ]);
  expect(backupsToRotate(backups, false)).toEqual([]);
  expect(backups).toHaveLength(16);
});

it("rejects invalid or duplicate managed metadata", () => {
  expect(() =>
    backupsToRotate(
      [
        { id: "x", tier: "recent", createdAt: 1 },
        { id: "x", tier: "daily", createdAt: 2 },
      ],
      true,
    ),
  ).toThrow();
  expect(() =>
    backupsToRotate([{ id: "", tier: "recent", createdAt: 1 }], true),
  ).toThrow();
});
