import type { SnapshotAvailability } from "../../domain/availability";
import { useLocale } from "../i18n/locale-context";

const categories: Record<string, [string, string]> = {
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

export function IntegrationDiagnostics({
  availability,
  blocked = false,
}: {
  availability?: SnapshotAvailability;
  blocked?: boolean;
}) {
  const locale = useLocale();
  if (!availability?.diagnostics.length) return null;
  const pt = locale === "pt-BR";
  return (
    <section
      role={blocked ? "alert" : "status"}
      className="grid gap-2 rounded-xl border border-[var(--color-warning)] p-4 text-sm"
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
        {availability.diagnostics.map((d, index) => (
          <li key={`${d.sheet}-${index}`}>
            {d.sheet}
            {d.field ? ` · ${d.field}` : ""} — {pt ? "erro" : "error"}:{" "}
            {categories[d.category]?.[pt ? 0 : 1] ??
              (pt
                ? "estrutura ou dados inválidos"
                : "invalid structure or data")}
          </li>
        ))}
      </ul>
    </section>
  );
}
