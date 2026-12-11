import { useT } from "../../shared/i18n/locale-context";
import { SectionTabs } from "../../shared/ui/SectionTabs";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import type { PersonRow } from "./lib/people-model";
import { PersonCopyAction } from "./copy/PersonCopyAction";
import { PersonHistory } from "./PersonHistory";
import { PersonPayables } from "./PersonPayables";
import { PersonReceivables } from "./PersonReceivables";
import { PersonSummary, type PersonLink } from "./PersonSummary";

export type PersonTab = "summary" | "receivables" | "payables" | "history";
export const PERSON_TABS: readonly PersonTab[] = [
  "summary",
  "receivables",
  "payables",
  "history",
];
export const isPersonTab = (value: unknown): value is PersonTab =>
  PERSON_TABS.includes(value as PersonTab);

/** Context line + the four sections (Summary, Receivables, Payables, History) of one person. */
export function PersonDetail({
  snapshot,
  row,
  tab,
  onTab,
  today,
  stale,
  openCopy = false,
  onNavigate,
}: {
  snapshot: SnapshotView;
  row: PersonRow;
  tab: PersonTab;
  onTab: (tab: PersonTab) => void;
  today: string;
  stale: boolean;
  /** Opens the share dialog on arrival (hand-off from Receivables/Payables). */
  openCopy?: boolean;
  onNavigate: (link: PersonLink) => void;
}) {
  const t = useT();
  return (
    <div className="grid gap-4">
      {(row.person.nickname || row.duplicateName) && (
        <p className="m-0 text-sm text-[var(--color-muted)]">
          {row.person.nickname}
          {row.person.nickname && row.duplicateName && " · "}
          {row.duplicateName && t("people.duplicateName")}
        </p>
      )}
      <div>
        <PersonCopyAction
          snapshot={snapshot}
          personId={row.person.id}
          today={today}
          stale={stale}
          initialOpen={openCopy}
        />
      </div>
      <SectionTabs
        label={t("people.tabs")}
        tabs={PERSON_TABS.map((id) => ({ id, label: t(`people.tab.${id}`) }))}
        active={tab}
        onChange={onTab}
      >
        {tab === "summary" && (
          <PersonSummary
            snapshot={snapshot}
            row={row}
            today={today}
            onNavigate={onNavigate}
          />
        )}
        {tab === "receivables" && (
          <PersonReceivables snapshot={snapshot} row={row} stale={stale} />
        )}
        {tab === "payables" && <PersonPayables row={row} />}
        {tab === "history" && <PersonHistory snapshot={snapshot} row={row} />}
      </SectionTabs>
    </div>
  );
}
