import { useT } from "../i18n/locale-context";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";

/** Three distinct empty states: nothing registered, nothing left after a cut, everything settled elsewhere. */
export function ListEmptyState({
  filtered,
  allCount,
  onClear,
}: {
  filtered: boolean;
  allCount: number;
  onClear: () => void;
}) {
  const t = useT();
  return (
    <EmptyState
      title={t(
        filtered
          ? "filter.emptyFiltered"
          : allCount === 0
            ? "list.empty.none"
            : "state.emptyTitle",
      )}
      description={
        filtered
          ? undefined
          : t(allCount === 0 ? "list.empty.noneBody" : "state.emptyBody")
      }
      action={
        filtered ? (
          <Button variant="secondary" onClick={onClear}>
            {t("filter.clear")}
          </Button>
        ) : undefined
      }
    />
  );
}
