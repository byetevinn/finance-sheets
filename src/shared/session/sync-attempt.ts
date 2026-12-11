import type { SnapshotAvailability } from "../../domain/availability";
import type { SnapshotView } from "../lib/snapshot-view";
import type { SyncAttempt } from "./ports";

/** Leitura integral: nenhuma aba indisponível e nenhum registro isolado. */
export function isComplete(snapshot: SnapshotView): boolean {
  const a = snapshot?.availability; // fontes de teste podem resolver sem dados
  return !a || (!a.unavailable.length && !a.incomplete?.length);
}

/** Campos de sincronização de uma leitura aceita; o horário integral só avança em leitura integral. */
export function acceptedSync(
  snapshot: SnapshotView,
  now: number,
  previousFull: number | null,
) {
  const complete = isComplete(snapshot);
  return {
    lastSyncedAt: now,
    lastFullSyncAt: complete ? now : previousFull,
    attempt: {
      at: now,
      outcome: complete ? "ok" : "partial",
      rejected: null,
    } satisfies SyncAttempt,
  };
}

/** Abas que ficariam indisponíveis só por esta leitura (regressão em relação à apresentada). */
export function lostSheets(
  next: SnapshotView,
  current: SnapshotView | null,
): number {
  const before = new Set(current?.availability?.unavailable ?? []);
  return (next?.availability?.unavailable ?? []).filter((k) => !before.has(k))
    .length;
}

/** Copia só campos estruturais permitidos (sem valores, IDs ou texto livre). */
export function sanitizeAvailability(
  a: SnapshotAvailability | undefined,
): SnapshotAvailability {
  return {
    unavailable: [...(a?.unavailable ?? [])],
    ...(a?.incomplete ? { incomplete: [...a.incomplete] } : {}),
    diagnostics: (a?.diagnostics ?? []).map((d) => ({
      sheet: d.sheet,
      field: d.field,
      category: d.category,
      severity: d.severity,
      action: d.action,
      ...(d.scope ? { scope: d.scope } : {}),
      ...(d.key ? { key: d.key } : {}),
      ...(d.count !== undefined ? { count: d.count } : {}),
      ...(d.locations
        ? {
            locations: d.locations.map((l) => ({
              row: l.row,
              column: l.column,
            })),
          }
        : {}),
    })),
  };
}
