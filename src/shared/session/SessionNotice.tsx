import { useT } from "../i18n/locale-context";
import { useSession } from "./session-context";

/** Non-blocking explanation next to the data (the account could not be identified, so it is not remembered). */
export function SessionNotice() {
  const t = useT();
  const { notice, mode } = useSession();
  if (mode !== "private" || notice !== "identityUnavailable") return null;
  return (
    <p
      role="note"
      className="mb-4 rounded-lg border border-[var(--color-warning)] bg-[var(--tint-warning)] p-3 text-sm text-[var(--color-warning)]"
    >
      {t("notice.identityUnavailable")}
    </p>
  );
}
