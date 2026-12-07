import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

type FakeFile = {
  content: string[][];
  getId: () => string;
  getMimeType: () => string;
  getDescription: () => string;
  setDescription: (s: string) => void;
  setTrashed: (value: boolean) => void;
};

function harness(failValidation = false, corruptCopy = false) {
  const files: FakeFile[] = [];
  const trash = vi.fn();
  const protect = vi.fn(() => ({
    setDescription: vi.fn(),
    setWarningOnly: vi.fn(),
  }));
  function file(id: string, initial = "", content: string[][] = []): FakeFile {
    let description = initial;
    return {
      content: structuredClone(content),
      getId: () => id,
      getMimeType: () => "sheet",
      getDescription: () => description,
      setDescription: (s) => {
        description = s;
      },
      setTrashed: trash,
    };
  }
  for (let i = 0; i < 5; i++)
    files.push(
      file(
        `old-${i}`,
        "finance-sheets-backup-v1:" +
          JSON.stringify({
            version: 1,
            sourceId: "synthetic-source",
            tier: "recent",
            period: `old-${i}`,
            revision: "older",
            createdAt: i,
          }),
      ),
    );
  files.push(file("unmanaged", "unrelated"));
  const folder = {
    getFiles: () => {
      let index = 0;
      return {
        hasNext: () => index < files.length,
        next: () => files[index++],
      };
    },
  };
  const source = {
    ...file("synthetic-source", "", [
      ["ID", "Valor"],
      ["ficticio", "10"],
    ]),
    getLastUpdated: () => new Date("2024-01-02T00:00:00Z"),
    makeCopy: vi.fn(() => {
      const copy = file(`copy-${files.length}`, "", source.content);
      if (corruptCopy) copy.content[1][1] = "changed";
      files.push(copy);
      return copy;
    }),
  };
  const hSourceValues = () => source.content;
  const lock = { tryLock: () => true, releaseLock: vi.fn() };
  const context = createContext({
    LockService: { getScriptLock: () => lock },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key: string) =>
          ({
            SOURCE_FILE_ID: "synthetic-source",
            BACKUP_FOLDER_ID: "synthetic-folder",
          })[key],
      }),
    },
    DriveApp: { getFileById: () => source, getFolderById: () => folder },
    SpreadsheetApp: {
      openById: (id: string) => ({
        getSheets: () => [
          {
            getName: () =>
              failValidation && id !== "synthetic-source" ? "wrong" : "sheet",
            protect,
            getDataRange: () => ({
              getValues: () =>
                id === "synthetic-source"
                  ? hSourceValues()
                  : files.find((entry) => entry.getId() === id)?.content,
              getFormulas: () => [
                ["", ""],
                ["", ""],
              ],
            }),
          },
        ],
      }),
    },
    MimeType: { GOOGLE_SHEETS: "sheet" },
    Session: { getScriptTimeZone: () => "UTC" },
    Utilities: {
      formatDate: (_date: Date, _zone: string, pattern: string) => pattern,
    },
  });
  runInContext(readFileSync("scripts/backup/Code.gs", "utf8"), context);
  return { context, source, files, trash, protect, lock };
}

describe("Apps Script backup simulation", () => {
  it("copies, validates and protects before rotating only managed copies", () => {
    const h = harness();
    expect(h.context.backupHourly().created).toBe(4);
    expect(h.protect).toHaveBeenCalledTimes(4);
    expect(h.trash).toHaveBeenCalledTimes(2);
    expect(h.context.backupHourly().created).toBe(0);
    expect(h.lock.releaseLock).toHaveBeenCalledTimes(2);
    expect(
      h.files.find((f) => f.getId() === "unmanaged")?.getDescription(),
    ).toBe("unrelated");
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
      const description =
        marker +
        JSON.stringify({
          version: 1,
          sourceId: "synthetic-source",
          tier,
          period: `${tier}-${index}`,
          revision: "old",
          createdAt: index,
        });
      return {
        content: [],
        getId: () => `${tier}-${index}`,
        getMimeType: () => "sheet",
        getDescription: () => description,
        setDescription() {},
        setTrashed: h.trash,
      };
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
    h.context.rotateManaged_(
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
    );
    expect(h.trash).toHaveBeenCalledTimes(4);
  });
  it("never rotates the source even if it has a managed-looking marker", () => {
    const h = harness();
    h.source.setDescription(
      "finance-sheets-backup-v1:" +
        JSON.stringify({
          version: 1,
          sourceId: "synthetic-source",
          tier: "recent",
          period: "old-source",
          revision: "old",
          createdAt: 0,
        }),
    );
    h.source.setTrashed = vi.fn();
    h.files.push(h.source);
    h.context.backupHourly();
    expect(h.source.setTrashed).not.toHaveBeenCalled();
  });
  it("does not rotate when the source changes while copying", () => {
    const h = harness();
    vi.spyOn(h.source, "getLastUpdated")
      .mockReturnValueOnce(new Date("2024-01-02T00:00:00Z"))
      .mockReturnValue(new Date("2024-01-03T00:00:00Z"));
    expect(() => h.context.backupHourly()).toThrow("Source changed");
    expect(h.trash).not.toHaveBeenCalled();
  });
  it("never rotates when copied values differ", () => {
    const h = harness(false, true);
    expect(() => h.context.backupHourly()).toThrow("value validation");
    expect(h.trash).not.toHaveBeenCalled();
  });
  it("never rotates when the copy operation fails", () => {
    const h = harness();
    h.source.makeCopy.mockImplementationOnce(() => {
      throw new Error("copy failed");
    });
    expect(() => h.context.backupHourly()).toThrow("copy failed");
    expect(h.trash).not.toHaveBeenCalled();
  });
  it("never rotates when a copy fails validation", () => {
    const h = harness(true);
    expect(() => h.context.backupHourly()).toThrow("structure");
    expect(h.trash).not.toHaveBeenCalled();
    expect(h.lock.releaseLock).toHaveBeenCalledOnce();
  });
});
