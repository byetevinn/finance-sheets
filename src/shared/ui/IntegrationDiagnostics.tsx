import type {
  IntegrationDiagnostic,
  SnapshotAvailability,
} from "../../domain/availability";
import { Link } from "react-router-dom";
import { useLocale } from "../i18n/locale-context";
import { locationRef } from "../lib/diagnostic-format";

export const categories: Record<string, [string, string]> = {
  missing_or_duplicate_sheet: [
    "aba ausente ou duplicada",
    "missing or duplicate sheet",
  ],
  invalid_grid: ["grade inválida", "invalid grid"],
  grid_limit_exceeded: ["limite da grade excedido", "grid limit exceeded"],
  cell_limit_exceeded: ["limite de células excedido", "cell limit exceeded"],
  invalid_range: ["intervalo inválido", "invalid range"],
  invalid_values: ["valores inválidos", "invalid values"],
  read_failure: ["falha de leitura", "read failure"],
  missing_header: ["cabeçalho ausente", "missing header"],
  missing_field: ["campo obrigatório ausente", "missing required field"],
  duplicate_field: ["campo duplicado", "duplicate field"],
  ambiguous_table: ["tabela ambígua", "ambiguous table"],
  formula_error: ["erro de fórmula", "formula error"],
  missing_id: ["identificador ausente", "missing identifier"],
  duplicate_id: ["identificador duplicado", "duplicate identifier"],
  invalid_row: ["linha inválida", "invalid row"],
  dependency_unavailable: [
    "dependência indisponível",
    "dependency unavailable",
  ],
  invalid_reference: ["referência inválida", "invalid reference"],
  relationship_mismatch: [
    "relações inconsistentes",
    "inconsistent relationship",
  ],
  total_mismatch: ["totais inconsistentes", "inconsistent totals"],
  balance_mismatch: ["saldo inconsistente", "inconsistent balance"],
  invalid_value: ["campo inválido", "invalid field"],
};

/** Categoria sanitizada (allowlist); códigos desconhecidos viram texto genérico, nunca o valor bruto. */
export function categoryLabel(category: string, pt: boolean): string {
  return (
    categories[category]?.[pt ? 0 : 1] ??
    (pt ? "estrutura ou dados inválidos" : "invalid structure or data")
  );
}

/** Texto curto de uma ocorrência: contagem e referências A1 comprovadas (nunca valores). */
export function diagnosticSummary(d: IntegrationDiagnostic, pt: boolean) {
  const refs = (d.locations ?? [])
    .map(locationRef)
    .filter((ref): ref is string => !!ref);
  const total = d.count ?? 0;
  return [
    total > 1 ? `${total} ${pt ? "ocorrências" : "occurrences"}` : null,
    refs.length ? refs.join(", ") + (total > refs.length ? "…" : "") : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function IntegrationDiagnostics({
  availability,
  blocked = false,
  detailsLink = false,
}: {
  availability?: SnapshotAvailability;
  blocked?: boolean;
  /** Aviso contextual: aponta para a central em Configurações (sem duplicá-la). */
  detailsLink?: boolean;
}) {
  const locale = useLocale();
  if (!availability?.diagnostics.length) return null;
  const pt = locale === "pt-BR";
  return (
    <section
      role={blocked ? "alert" : "status"}
      className="grid gap-2 rounded-xl border border-[var(--color-warning)] bg-[var(--tint-warning)] p-4 text-sm"
    >
      <strong>
        {blocked
          ? pt
            ? "Módulo indisponível"
            : "Module unavailable"
          : pt
            ? "Dados parcialmente indisponíveis"
            : "Some data is unavailable"}
      </strong>
      <p>
        {pt
          ? "Revise a estrutura e as referências das abas indicadas e atualize os dados."
          : "Check the structure and references of the listed sheets, then refresh the data."}
      </p>
      <ul>
        {availability.diagnostics
          .slice(0, detailsLink ? 5 : undefined)
          .map((d, index) => {
            const where = diagnosticSummary(d, pt);
            return (
              <li key={`${d.sheet}-${index}`}>
                {d.sheet}
                {d.field ? ` · ${d.field}` : ""} —{" "}
                {d.severity === "warning"
                  ? pt
                    ? "aviso"
                    : "warning"
                  : pt
                    ? "erro"
                    : "error"}
                : {categoryLabel(d.category, pt)}
                {where ? ` (${where})` : ""}
              </li>
            );
          })}
      </ul>
      {detailsLink && availability.diagnostics.length > 5 && (
        <p className="m-0">
          {pt
            ? `e outros ${availability.diagnostics.length - 5} problemas`
            : `and ${availability.diagnostics.length - 5} more problems`}
        </p>
      )}
      {detailsLink && (
        <Link
          to="/settings"
          state={{ focus: "health" }}
          className="inline-flex min-h-11 items-center font-semibold underline"
        >
          {pt ? "Ver saúde da integração" : "View integration health"}
        </Link>
      )}
    </section>
  );
}
