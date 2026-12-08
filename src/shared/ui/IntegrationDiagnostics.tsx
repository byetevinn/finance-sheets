import type { SnapshotAvailability } from "../../domain/availability";
import { useLocale } from "../i18n/locale-context";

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
            {d.field ? ` · ${d.field}` : ""} — {pt ? "erro" : "error"}
          </li>
        ))}
      </ul>
    </section>
  );
}
