import { describe, expect, it, vi } from "vitest";
import { harness } from "./helpers/backup-harness";

const periodFor = (tier: string, index: number) =>
  ({
    daily: `2023-01-0${index + 1}`,
    weekly: `2023-W0${index + 1}`,
    monthly: `2023-0${index + 1}`,
    critical: String(1000 + index),
  })[tier] as string;

describe("Apps Script backup simulation", () => {
  it("copies, validates and protects before rotating only managed copies and logs sanitized summary", () => {
    const h = harness();
    expect(h.context.backupHourly().created).toBe(4);
    expect(h.protect).toHaveBeenCalledTimes(4);
    const trashedOld = h.files.filter(
      (f) => f.getId().startsWith("old-") && f.trashed,
    );
    expect(trashedOld).toHaveLength(2);
    expect(h.context.backupHourly().created).toBe(0);
    expect(h.lock.releaseLock).toHaveBeenCalledTimes(2);
    expect(
      h.files.find((f) => f.getId() === "unmanaged")?.getDescription(),
    ).toBe("unrelated");
    expect(h.logs).toHaveLength(2);
    expect(h.logs[0]).not.toContain("synthetic-source");
    expect(h.logs[0]).not.toContain("synthetic-folder");
    expect(JSON.parse(h.logs[0])).toMatchObject({
      action: "hourly",
      status: "ok",
      created: 4,
      trashed: 2,
    });
  });

  it("restores synthetic contents by copying a simulated backup", () => {
    const h = harness();
    h.context.backupHourly();
    const backup = h.files.find((entry) => entry.getId().startsWith("copy-"));
    expect(backup).toBeDefined();
    const restored = structuredClone(backup!.content);
    h.source.content[1][1] = "99";
    expect(restored).toEqual([
      ["ID", "Valor"],
      ["ficticio", "10"],
    ]);
    expect(backup!.content[1][1]).toBe("10");
  });

  it("rotates excess managed copies in every tier and keeps critical snapshots", () => {
    const h = harness();
    const marker = "finance-sheets-backup-v1:";
    const make = (tier: string, index: number) => {
      const f = {
        content: [],
        trashed: false,
        getId: () => `${tier}-${index}`,
        getMimeType: () => "sheet",
        isTrashed: () => f.trashed,
        getDescription: () =>
          marker +
          JSON.stringify({
            version: 1,
            sourceId: "synthetic-source",
            env: "test",
            tier,
            period: periodFor(tier, index),
            revision: "1",
            createdAt: index + 1,
          }),
        setDescription() {},
        setTrashed: vi.fn((v: boolean) => {
          f.trashed = v;
        }),
      };
      return f;
    };
    for (const [tier, count] of [
      ["daily", 4],
      ["weekly", 3],
      ["monthly", 2],
      ["critical", 2],
    ] as const) {
      for (let index = 0; index < count; index++)
        h.files.push(make(tier, index));
    }
    const trashed = h.context.rotateManaged_(
      {
        getFiles: () => {
          let index = 0;
          return {
            hasNext: () => index < h.files.length,
            next: () => h.files[index++],
          };
        },
      },
      "synthetic-source",
      "test",
    );
    expect(trashed).toBe(4);
    expect(
      h.files.filter((f) => f.getId().startsWith("critical-") && f.trashed),
    ).toHaveLength(0);
  });

  it("ignores trashed managed files when listing", () => {
    const h = harness();
    h.files[0].trashed = true;
    const listed = h.context.listManaged_(
      {
        getFiles: () => {
          let index = 0;
          return {
            hasNext: () => index < h.files.length,
            next: () => h.files[index++],
          };
        },
      },
      "synthetic-source",
      "test",
    );
    expect(listed).toHaveLength(4);
  });

  it("never rotates the source even if it has a managed-looking marker", () => {
    const h = harness();
    h.source.setDescription(
      "finance-sheets-backup-v1:" +
        JSON.stringify({
          version: 1,
          sourceId: "synthetic-source",
          env: "test",
          tier: "recent",
          period: "2024-01-01-01",
          revision: "1",
          createdAt: 1,
        }),
    );
    h.files.push(h.source);
    h.context.backupHourly();
    expect(h.source.setTrashed).not.toHaveBeenCalled();
  });

  it("trashes the newly created failed copy without touching old backups or masking primary error", () => {
    const h = harness({ failValidation: true });
    expect(() => h.context.backupHourly()).toThrow("structure");
    const createdCopy = h.files.find((f) => f.getId().startsWith("copy-"));
    expect(createdCopy?.trashed).toBe(true);
    expect(
      h.files.filter((f) => f.getId().startsWith("old-") && f.trashed),
    ).toHaveLength(0);
    expect(h.lock.releaseLock).toHaveBeenCalledOnce();
    expect(JSON.parse(h.logs[0])).toMatchObject({
      action: "hourly",
      status: "error",
    });
  });

  it("reports cleanup failure without masking primary validation error", () => {
    const h = harness({ corruptCopy: true });
    const origCopy = h.source.makeCopy;
    h.source.makeCopy = vi.fn(() => {
      const c = origCopy();
      c.setTrashed = () => {
        throw new Error("trash denied");
      };
      return c;
    });
    expect(() => h.context.backupHourly()).toThrow(
      /value validation.*cleanup failed/,
    );
  });

  it("does not rotate when the source changes while copying or copy fails", () => {
    const h = harness();
    vi.spyOn(h.source, "getLastUpdated")
      .mockReturnValueOnce(new Date("2024-01-02T00:00:00Z"))
      .mockReturnValue(new Date("2024-01-03T00:00:00Z"));
    expect(() => h.context.backupHourly()).toThrow("Source changed");
    expect(
      h.files.filter((f) => f.getId().startsWith("old-") && f.trashed),
    ).toHaveLength(0);

    const h2 = harness();
    h2.source.makeCopy.mockImplementationOnce(() => {
      throw new Error("copy failed");
    });
    expect(() => h2.context.backupHourly()).toThrow("Unexpected backup error");
    expect(
      h2.files.filter((f) => f.getId().startsWith("old-") && f.trashed),
    ).toHaveLength(0);
  });

  it("preserves prior backups on partial tier failure and rotates on retry", () => {
    const h = harness();
    let calls = 0;
    const origCopy = h.source.makeCopy;
    h.source.makeCopy = vi.fn(() => {
      calls++;
      if (calls === 2) throw new Error("quota transient");
      return origCopy();
    });
    expect(() => h.context.backupHourly()).toThrow("Unexpected backup error");
    expect(
      h.files.filter((f) => f.getId().startsWith("old-") && f.trashed),
    ).toHaveLength(0);
    h.source.makeCopy = origCopy;
    const retry = h.context.backupHourly();
    expect(retry.created).toBe(3);
    expect(
      h.files.filter((f) => f.getId().startsWith("old-") && f.trashed),
    ).toHaveLength(2);
  });

  it("rejects invalid configuration and trashed source/folder", () => {
    expect(() =>
      harness({
        props: { SOURCE_FILE_ID: " ", BACKUP_FOLDER_ID: "f" },
      }).context.backupHourly(),
    ).toThrow("configuration missing");
    expect(() =>
      harness({
        props: { SOURCE_FILE_ID: "same", BACKUP_FOLDER_ID: "same" },
      }).context.backupHourly(),
    ).toThrow("must differ");
    expect(() =>
      harness({ sourceTrashed: true }).context.backupHourly(),
    ).toThrow("Source spreadsheet is trashed");
    expect(() =>
      harness({ folderTrashed: true }).context.backupHourly(),
    ).toThrow("Backup folder is trashed");
  });

  it("installs hourly trigger idempotently and rejects duplicates without deleting triggers", () => {
    const h1 = harness({ existingTriggers: [] });
    expect(h1.context.installHourlyTrigger()).toEqual({
      installed: true,
      total: 1,
    });
    expect(h1.context.installHourlyTrigger()).toEqual({
      installed: false,
      total: 1,
    });
    expect(h1.triggers).toEqual(["backupHourly"]);

    const h2 = harness({
      existingTriggers: ["backupHourly", "backupHourly", "otherFn"],
    });
    expect(() => h2.context.installHourlyTrigger()).toThrow(
      "Duplicate backupHourly triggers detected (2)",
    );
    expect(h2.triggers).toHaveLength(3);
  });
});
