import { useMemo } from "react";
import { useLocale } from "../i18n/locale-context";
import { translate, type MessageKey } from "../i18n/messages";
import { usePersonalPrivacy, usePrivacy } from "../privacy/privacy-context";
import { redactSnapshotAmounts } from "../privacy/redact-amounts";
import {
  anonymizeSnapshot,
  padAlias,
  type AliasKind,
} from "../privacy/anonymize-snapshot";
import type { SnapshotView } from "../lib/snapshot-view";
import { useSession } from "./session-context";

/**
 * The only snapshot the UI may render or search: the in-memory snapshot after the privacy
 * projections (identification and/or values hidden). Pseudonyms live in memory for this render,
 * never in storage.
 */
export function useProjectedSnapshot(): SnapshotView | null {
  const locale = useLocale();
  const session = useSession();
  const { hidden: personalHidden } = usePersonalPrivacy();
  const { hidden: valuesHidden } = usePrivacy();
  return useMemo(() => {
    const alias = (kind: AliasKind, n: number) =>
      `${translate(locale, `alias.${kind}` as MessageKey)} ${padAlias(n)}`;
    let snapshot = session.snapshot;
    if (snapshot && personalHidden)
      snapshot = anonymizeSnapshot(snapshot, alias);
    return snapshot && valuesHidden
      ? redactSnapshotAmounts(snapshot, alias)
      : snapshot;
  }, [session.snapshot, personalHidden, valuesHidden, locale]);
}
