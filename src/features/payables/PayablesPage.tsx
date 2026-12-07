import { useT } from "../../shared/i18n/locale-context";
import { EmptyState } from "../../shared/ui/EmptyState";
import { SectionHeader } from "../../shared/ui/SectionHeader";

/** Placeholder until the data-backed view lands; no data is read here. */
export function PayablesPage() {
  const t = useT();
  return (
    <section>
      <SectionHeader title={t("nav.payables")} />
      <EmptyState
        title={t("state.emptyTitle")}
        description={t("state.emptyBody")}
      />
    </section>
  );
}
