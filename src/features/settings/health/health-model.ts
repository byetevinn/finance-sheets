import {
  indicatorCoverage,
  moduleCoverage,
  moduleDependencies,
  moduleKeys,
  modulesAffectedBy,
  type Coverage,
  type IntegrationDiagnostic,
  type ModuleKey,
  type SheetKey,
  type SnapshotAvailability,
} from "../../../domain/availability";
import type { SessionState, SyncAttempt } from "../../../shared/session/ports";

export type HealthState = "healthy" | "partial" | "failure";
/** Atualidade é um eixo próprio: independe da qualidade dos dados lidos. */
export type Freshness = "current" | "stale" | "syncing";

export interface AreaHealth {
  module: ModuleKey;
  /** Qualidade das listas da tela. */
  lists: Coverage;
  /** Qualidade dos totais calculados pelo app (indeterminado quando uma fonte é incompleta). */
  totals: Coverage;
}

export interface Problem {
  diagnostic: IntegrationDiagnostic;
  /** Telas afetadas (rótulos vêm do i18n pela chave). */
  lists: ModuleKey[];
  totals: ModuleKey[];
}

export interface HealthModel {
  state: HealthState;
  freshness: Freshness;
  areas: AreaHealth[];
  problems: Problem[];
  /** Registros isolados (inclui os de identidade desconhecida). */
  excluded: number;
  lastValidAt: number | null;
  attempt: SyncAttempt | null;
  /** Diagnóstico da tentativa rejeitada: separado dos dados apresentados. */
  rejected: SnapshotAvailability | null;
}

const rank = (d: IntegrationDiagnostic) =>
  (d.severity === "error" ? 0 : 10) + (d.scope === "sheet" || !d.scope ? 0 : 1);

function problemsOf(a: SnapshotAvailability): Problem[] {
  return a.diagnostics
    .map((diagnostic) => ({
      diagnostic,
      ...(diagnostic.key
        ? modulesAffectedBy(diagnostic.key as SheetKey)
        : { lists: [], totals: [] }),
    }))
    .sort((x, y) => rank(x.diagnostic) - rank(y.diagnostic));
}

/** Saúde derivada só do estado da sessão (memória): nenhuma leitura nem valor novo é criado aqui. */
export function buildHealth(session: SessionState): HealthModel | null {
  const snapshot = session.snapshot;
  if (session.mode !== "private" || session.phase !== "ready" || !snapshot)
    return null;
  const a = snapshot.availability ?? { unavailable: [], diagnostics: [] };
  const areas = moduleKeys.map<AreaHealth>((module) => ({
    module,
    lists: moduleCoverage(snapshot, module),
    totals: indicatorCoverage(snapshot, ...moduleDependencies[module]),
  }));
  const clean =
    !a.unavailable.length && !a.incomplete?.length && !a.diagnostics.length;
  const failure = areas.every((x) => x.lists === "unavailable");
  return {
    state: clean ? "healthy" : failure ? "failure" : "partial",
    freshness:
      session.syncStatus === "syncing"
        ? "syncing"
        : session.syncStatus === "error"
          ? "stale"
          : "current",
    areas,
    problems: problemsOf(a),
    excluded: Object.values(a.excluded ?? {}).reduce((x, y) => x + y, 0),
    lastValidAt: session.lastSyncedAt,
    attempt: session.attempt,
    rejected: session.attempt?.rejected ?? null,
  };
}

export { problemsOf };
