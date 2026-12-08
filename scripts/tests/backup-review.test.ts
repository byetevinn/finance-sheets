import { describe, expect, it, vi } from "vitest";
import { harness, marker, type HarnessOpts } from "./helpers/backup-harness";

const SENSITIVE = "SEGREDO-ID-123 Maria Souza R$ 500,00";
const nativeError = () => new Error(SENSITIVE);
const folderOf = (h: ReturnType<typeof harness>) => ({
  getFiles: () => {
    let i = 0;
    return { hasNext: () => i < h.files.length, next: () => h.files[i++] };
  },
});
const valid = {
  version: 1,
  sourceId: "synthetic-source",
  env: "test",
  tier: "recent",
  period: "2024-01-01-10",
  revision: "1",
  createdAt: 1,
};
const addManaged = (
  h: ReturnType<typeof harness>,
  id: string,
  meta: Record<string, unknown>,
) => {
  h.files.push(
    Object.assign(h.files[0] && { ...h.files[0] }, {
      getId: () => id,
      trashed: false,
      isTrashed: () => false,
      getDescription: () => marker(meta),
      setTrashed: vi.fn(function (this: { trashed: boolean }, v: boolean) {
        this.trashed = v;
      }),
    }),
  );
  return h.files[h.files.length - 1];
};

function thrown(fn: () => unknown): Error {
  try {
    fn();
  } catch (error) {
    return error as Error;
  }
  throw new Error("expected throw");
}
const leaks = (h: ReturnType<typeof harness>, e: Error) =>
  [
    e.message,
    e.stack ?? "",
    String((e as { cause?: unknown }).cause ?? ""),
    ...h.logs,
  ].join("\n");

describe("sanitização de erros", () => {
  const sources: [string, (h: ReturnType<typeof harness>) => void][] = [
    [
      "Drive.getFileById",
      (h) =>
        (h.context.DriveApp.getFileById = () => {
          throw nativeError();
        }),
    ],
    [
      "makeCopy",
      (h) =>
        (h.source.makeCopy = vi.fn(() => {
          throw nativeError();
        })),
    ],
    [
      "Properties",
      (h) =>
        (h.context.PropertiesService.getScriptProperties = () => {
          throw nativeError();
        }),
    ],
    [
      "setTrashed da rotação",
      (h) =>
        h.files.slice(0, 5).forEach(
          (f) =>
            (f.setTrashed = vi.fn(() => {
              throw nativeError();
            })),
        ),
    ],
  ];
  it.each(sources)(
    "erro nativo em %s não vaza mensagem, stack, causa nem log",
    (_n, inject) => {
      const h = harness();
      inject(h);
      const e = thrown(() => h.context.backupHourly());
      expect(leaks(h, e)).not.toContain("SEGREDO");
      expect(leaks(h, e)).not.toContain("Maria");
      expect(e.message).toBe("Unexpected backup error");
      expect(JSON.parse(h.logs.at(-1)!)).toMatchObject({ status: "error" });
      expect(h.lock.releaseLock).toHaveBeenCalled();
    },
  );

  it("falha nativa de proteção ainda lixeira a cópia e a falha de limpeza segue sanitizada", () => {
    const h = harness();
    h.context.SpreadsheetApp.openById = () => ({
      getSheets: () => [
        {
          getName: () => "sheet",
          protect: () => {
            throw nativeError();
          },
          getDataRange: () => ({
            getValues: () => h.source.content,
            getFormulas: () => [
              ["", ""],
              ["", ""],
            ],
          }),
        },
      ],
    });
    const e = thrown(() => h.context.backupHourly());
    expect(h.files.find((f) => f.getId().startsWith("copy-"))?.trashed).toBe(
      true,
    );
    expect(leaks(h, e)).not.toContain("SEGREDO");

    const h2 = harness();
    h2.context.SpreadsheetApp.openById = h.context.SpreadsheetApp.openById;
    const orig = h2.source.makeCopy;
    h2.source.makeCopy = vi.fn(() => {
      const c = orig();
      c.setTrashed = vi.fn(() => {
        throw nativeError();
      });
      return c;
    });
    const e2 = thrown(() => h2.context.backupHourly());
    expect(e2.message).toBe(
      "Unexpected backup error (cleanup failed; remove unverified copy manually)",
    );
    expect(leaks(h2, e2)).not.toContain("SEGREDO");
  });

  it("mensagens próprias continuam legíveis e a falha de marcador também limpa a cópia", () => {
    const h = harness();
    const orig = h.source.makeCopy;
    h.source.makeCopy = vi.fn(() => {
      const c = orig();
      c.setDescription = () => {};
      return c;
    });
    expect(thrown(() => h.context.backupHourly()).message).toBe(
      "Backup marker validation failed",
    );
    expect(h.files.find((f) => f.getId().startsWith("copy-"))?.trashed).toBe(
      true,
    );
  });
});

describe("ambiente BACKUP_ENV", () => {
  const props = (env?: string): HarnessOpts => ({
    props: {
      SOURCE_FILE_ID: "synthetic-source",
      BACKUP_FOLDER_ID: "synthetic-folder",
      ...(env ? { BACKUP_ENV: env } : {}),
    },
  });
  it.each([undefined, "", "default", "prod", "TEST"])(
    "exige test ou production explicitamente (%s)",
    (env) => {
      expect(() => harness(props(env)).context.backupHourly()).toThrow(
        "BACKUP_ENV must be test or production",
      );
    },
  );
  it("aceita production e grava env no marcador", () => {
    const h = harness({ ...props("production") });
    h.files.splice(0, 5); // fixtures legadas de env test não pertencem a este ambiente
    h.context.backupHourly();
    const copies = h.files.filter((f) => f.getId().startsWith("copy-"));
    expect(copies.length).toBe(4);
    expect(
      copies.every(
        (f) => JSON.parse(f.getDescription().slice(25)).env === "production",
      ),
    ).toBe(true);
  });
  it("rejeita mistura de ambientes da mesma origem antes de criar ou rotacionar", () => {
    const h = harness({ ...props("production") }); // há marcadores env=test da mesma origem
    expect(thrown(() => h.context.backupHourly()).message).toBe(
      "Backup folder mixes environments for this source",
    );
    expect(h.source.makeCopy).not.toHaveBeenCalled();
  });
  it("marcadores legados (sem env ou env desconhecido) e de outra origem nunca são rotacionados", () => {
    const h = harness();
    h.files.splice(0, 5);
    const legacy = [1, 2, 3, 4, 5, 6].map((i) =>
      addManaged(h, `legacy-${i}`, {
        ...valid,
        env: undefined,
        period: `2024-01-0${i}-10`,
        createdAt: i,
      }),
    );
    const unknownEnv = addManaged(h, "unk", {
      ...valid,
      env: "default",
      createdAt: 9,
    });
    const other = addManaged(h, "other", {
      ...valid,
      sourceId: "another-source",
      createdAt: 10,
    });
    h.context.backupHourly();
    for (const f of [...legacy, unknownEnv, other])
      expect(f.trashed).toBe(false);
    expect(
      h.context.listManaged_(folderOf(h), "synthetic-source", "test"),
    ).toHaveLength(4);
  });
});

describe("rotação idempotente e marcadores", () => {
  it("retry sem novas cópias conclui a rotação parcial sem descartar o mais recente", () => {
    const h = harness();
    h.context.backupHourly(); // cria 4 tiers; rotaciona old-0/1
    const trashedAfterFirst = h.files.filter(
      (f) => f.getId().startsWith("old-") && f.trashed,
    ).length;
    expect(trashedAfterFirst).toBe(2);
    // simula rotação parcial anterior: ressuscita uma cópia em excesso e falha uma vez
    const stale = h.files.find((f) => f.getId() === "old-0")!;
    stale.trashed = false;
    let once = true;
    const real = stale.setTrashed;
    stale.setTrashed = vi.fn((v: boolean) => {
      if (once) {
        once = false;
        throw nativeError();
      }
      real(v);
    });
    expect(() => h.context.backupHourly()).toThrow("Unexpected backup error");
    const retry = h.context.backupHourly();
    expect(retry.created).toBe(0);
    expect(retry.trashed).toBe(1);
    expect(stale.trashed).toBe(true);
    const newest = h.files.find((f) => f.getId() === "old-4")!;
    expect(newest.trashed).toBe(false);
  });

  it("criação que falhou não rotaciona", () => {
    const h = harness();
    h.source.makeCopy = vi.fn(() => {
      throw nativeError();
    });
    expect(() => h.context.backupHourly()).toThrow();
    expect(h.files.some((f) => f.trashed)).toBe(false);
  });

  const bad: [string, Record<string, unknown>][] = [
    ["revision ausente", { revision: undefined }],
    ["revision não numérica", { revision: "older" }],
    ["revision numérica como número", { revision: 5 }],
    ["createdAt NaN/null", { createdAt: null }],
    ["createdAt Infinity (string)", { createdAt: "Infinity" }],
    ["createdAt zero", { createdAt: 0 }],
    [
      "período incompatível com o tier",
      { tier: "daily", period: "2024-01-01-10" },
    ],
    ["período semanal malformado", { tier: "weekly", period: "2024-01" }],
    ["env inválido", { env: "staging" }],
    ["tier desconhecido", { tier: "hourly" }],
    ["versão 2", { version: 2 }],
  ];
  it.each(bad)("marcador com %s nunca é elegível à rotação", (_n, patch) => {
    const h = harness();
    h.files.splice(0, 5);
    const files = [1, 2, 3, 4, 5, 6].map((i) =>
      addManaged(h, `bad-${i}`, {
        ...valid,
        createdAt: i,
        period: `2024-01-0${i}-10`,
        ...patch,
      }),
    );
    expect(
      h.context.listManaged_(folderOf(h), "synthetic-source", "test"),
    ).toHaveLength(0);
    h.context.rotateManaged_(folderOf(h), "synthetic-source", "test");
    expect(files.every((f) => !f.trashed)).toBe(true);
  });
});

describe("gatilho horário", () => {
  it("valida configuração e ambiente antes de criar o gatilho", () => {
    const h = harness({
      props: { SOURCE_FILE_ID: "s", BACKUP_FOLDER_ID: "f" },
    });
    expect(() => h.context.installHourlyTrigger()).toThrow(
      "BACKUP_ENV must be test or production",
    );
    expect(h.triggers).toHaveLength(0);
  });
  it("recusa gatilho do handler com tipo errado sem excluir nada", () => {
    const h = harness({
      existingTriggers: ["backupHourly", "other"],
      wrongTypeTriggers: ["backupHourly"],
    });
    expect(() => h.context.installHourlyTrigger()).toThrow("non-time type");
    expect(h.triggers).toEqual(["backupHourly", "other"]);
  });
});

describe("períodos (fuso America/Sao_Paulo, semana ISO)", () => {
  const periods = (iso: string) => {
    const h = harness({ now: Date.parse(iso) });
    h.files.splice(0, 5);
    h.context.backupHourly();
    return Object.fromEntries(
      h.files
        .filter((f) => f.getId().startsWith("copy-"))
        .map((f) => {
          const m = JSON.parse(f.getDescription().slice(25));
          return [m.tier, m.period];
        }),
    );
  };
  it("usa o dia local, não o UTC", () => {
    expect(periods("2024-06-16T01:00:00Z")).toMatchObject({
      recent: "2024-06-15-22",
      daily: "2024-06-15",
      monthly: "2024-06",
    });
    expect(periods("2024-07-01T02:00:00Z")).toMatchObject({
      daily: "2024-06-30",
      monthly: "2024-06",
    });
  });
  it.each([
    ["2024-12-30T15:00:00Z", "2025-W01"], // segunda: semana ISO do ano seguinte
    ["2023-01-01T15:00:00Z", "2022-W52"], // domingo ainda na semana ISO anterior
    ["2021-01-03T15:00:00Z", "2020-W53"],
    ["2024-06-15T15:00:00Z", "2024-W24"],
    ["2024-01-01T02:00:00Z", "2023-W52"], // 31/12 local, ainda domingo
  ])("virada semanal %s → %s", (iso, week) => {
    expect(periods(iso).weekly).toBe(week);
  });
});
