import { useT } from "../../shared/i18n/locale-context";
import { EmptyState } from "../../shared/ui/EmptyState";
import { SectionHeader } from "../../shared/ui/SectionHeader";

/** Placeholder until the data-backed view lands; no data is read here. */
export function EventsPage() {
  const t = useT();
  return (
    <section>
      <SectionHeader title={t("nav.events")} />
      <EmptyState
        title={t("state.emptyTitle")}
        description={t("state.emptyBody")}
      />
    </section>
  );
}
