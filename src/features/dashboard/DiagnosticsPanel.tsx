import type { SnapshotDiagnostic } from "../../domain/financial-snapshot";
import { useT } from "../../shared/i18n/locale-context";
import { ptBR } from "../../shared/i18n/messages.pt-br";
import type { MessageKey } from "../../shared/i18n/messages";
import { AlertTriangle } from "../../shared/ui/icons";

/** Groups by code; uncatalogued codes share one generic label. Record IDs are never rendered. */
export function summarizeDiagnostics(
  diagnostics: readonly SnapshotDiagnostic[] | undefined,
): { key: MessageKey; count: number }[] {
  const counts = new Map<MessageKey, number>();
  for (const d of diagnostics ?? []) {
    const candidate = `diag.code.${d.code}`;
    const key = (candidate in ptBR ? candidate : "diag.unknown") as MessageKey;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].map(([key, count]) => ({ key, count }));
}

export function DiagnosticsPanel({
  diagnostics,
}: {
  diagnostics: readonly SnapshotDiagnostic[] | undefined;
}) {
  const t = useT();
  const items = summarizeDiagnostics(diagnostics);
  if (items.length === 0) return null;
  return (
    <section
      aria-labelledby="diag-title"
      className="grid gap-2 rounded-xl border border-[var(--color-warning)] bg-[var(--tint-warning)] p-4 text-sm"
    >
      <h3 id="diag-title" className="flex items-center gap-2 font-semibold">
        <AlertTriangle size={16} />
        {t("diag.title")}
      </h3>
      <p className="m-0 text-[var(--color-muted)]">{t("diag.intro")}</p>
      <ul className="m-0 grid list-none gap-1 p-0">
        {items.map(({ key, count }) => (
          <li key={key}>
            {t(key)}: {count} {t("diag.count")}
          </li>
        ))}
      </ul>
    </section>
  );
}
