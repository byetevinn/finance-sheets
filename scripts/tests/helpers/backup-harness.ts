import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { vi } from "vitest";

export type FakeFile = {
  content: string[][];
  trashed: boolean;
  getId: () => string;
  getMimeType: () => string;
  isTrashed: () => boolean;
  getDescription: () => string;
  setDescription: (s: string) => void;
  setTrashed: (value: boolean) => void;
};

export type HarnessOpts = {
  failValidation?: boolean;
  corruptCopy?: boolean;
  props?: Record<string, string>;
  sourceTrashed?: boolean;
  folderTrashed?: boolean;
  existingTriggers?: string[];
  wrongTypeTriggers?: string[];
  /** Fixed clock (ms). Defaults to 2024-06-15T15:00:00Z. */
  now?: number;
};

const FIXED_NOW = Date.UTC(2024, 5, 15, 15, 0, 0);

/** Mirrors Utilities.formatDate for the three patterns the script uses, in the given time zone. */
function formatDate(date: Date, zone: string, pattern: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const map: Record<string, string> = {
    "yyyy-MM-dd-HH": `${parts.year}-${parts.month}-${parts.day}-${parts.hour}`,
    "yyyy-MM-dd": `${parts.year}-${parts.month}-${parts.day}`,
    "yyyy-MM": `${parts.year}-${parts.month}`,
  };
  if (!(pattern in map)) throw new Error("unexpected pattern " + pattern);
  return map[pattern];
}

export function marker(meta: Record<string, unknown>): string {
  return "finance-sheets-backup-v1:" + JSON.stringify(meta);
}

export function harness(opts: HarnessOpts = {}) {
  const now = opts.now ?? FIXED_NOW;
  class FakeDate extends Date {
    constructor(...args: unknown[]) {
      super(...((args.length ? args : [now]) as [number]));
    }
    static now() {
      return now;
    }
  }
  const files: FakeFile[] = [];
  const logs: string[] = [];
  const triggers = [...(opts.existingTriggers ?? [])];
  const protect = vi.fn(() => ({
    setDescription: vi.fn(),
    setWarningOnly: vi.fn(),
  }));

  function file(id: string, initial = "", content: string[][] = []): FakeFile {
    let description = initial;
    const item: FakeFile = {
      content: structuredClone(content),
      trashed: false,
      getId: () => id,
      getMimeType: () => "sheet",
      isTrashed: () => item.trashed,
      getDescription: () => description,
      setDescription: (s) => {
        description = s;
      },
      setTrashed: vi.fn((value: boolean) => {
        item.trashed = value;
      }),
    };
    return item;
  }

  for (let i = 0; i < 5; i++)
    files.push(
      file(
        `old-${i}`,
        "finance-sheets-backup-v1:" +
          JSON.stringify({
            version: 1,
            sourceId: "synthetic-source",
            env: "test",
            tier: "recent",
            period: `2024-01-0${i + 1}-10`,
            revision: "1",
            createdAt: i + 1,
          }),
      ),
    );
  files.push(file("unmanaged", "unrelated"));

  const folder = {
    isTrashed: () => !!opts.folderTrashed,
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
    isTrashed: () => !!opts.sourceTrashed,
    getLastUpdated: () => new Date("2024-01-02T00:00:00Z"),
    makeCopy: vi.fn(() => {
      const copy = file(`copy-${files.length}`, "", source.content);
      if (opts.corruptCopy) copy.content[1][1] = "changed";
      files.push(copy);
      return copy;
    }),
  };

  const props = opts.props ?? {
    SOURCE_FILE_ID: "synthetic-source",
    BACKUP_FOLDER_ID: "synthetic-folder",
    BACKUP_ENV: "test",
  };
  const lock = { tryLock: () => true, releaseLock: vi.fn() };
  const context = createContext({
    Logger: { log: (entry: string) => logs.push(entry) },
    LockService: { getScriptLock: () => lock },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key: string) => props[key] ?? null,
      }),
    },
    DriveApp: { getFileById: () => source, getFolderById: () => folder },
    SpreadsheetApp: {
      openById: (id: string) => ({
        getSheets: () => [
          {
            getName: () =>
              opts.failValidation && id !== "synthetic-source"
                ? "wrong"
                : "sheet",
            protect,
            getDataRange: () => ({
              getValues: () =>
                id === "synthetic-source"
                  ? source.content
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
    Date: FakeDate,
    Utilities: { formatDate },
    ScriptApp: {
      EventType: { CLOCK: "CLOCK", ON_OPEN: "ON_OPEN" },
      getProjectTriggers: () =>
        triggers.map((fn) => ({
          getHandlerFunction: () => fn,
          getEventType: () =>
            opts.wrongTypeTriggers?.includes(fn) ? "ON_OPEN" : "CLOCK",
        })),
      newTrigger: (fn: string) => ({
        timeBased: () => ({
          everyHours: () => ({ create: () => triggers.push(fn) }),
        }),
      }),
    },
  });
  for (const name of ["Code.gs", "Managed.gs"])
    runInContext(readFileSync(`scripts/backup/${name}`, "utf8"), context);
  return { context, source, files, logs, protect, lock, triggers };
}
