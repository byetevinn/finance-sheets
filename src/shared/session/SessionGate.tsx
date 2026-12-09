import { moduleAvailable, type ModuleKey } from "../../domain/availability";
import { IntegrationDiagnostics } from "../ui/IntegrationDiagnostics";
import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useLocale, useT } from "../i18n/locale-context";
import { translate, type MessageKey } from "../i18n/messages";
import { usePersonalPrivacy, usePrivacy } from "../privacy/privacy-context";
import { redactSnapshotAmounts } from "../privacy/redact-amounts";
import {
  anonymizeSnapshot,
  padAlias,
  type AliasKind,
} from "../privacy/anonymize-snapshot";
import type { SnapshotView } from "../lib/snapshot-view";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { ErrorState } from "../ui/ErrorState";
import { LoadingState } from "../ui/LoadingState";
import { LoginPanel } from "./LoginPanel";
import { SessionNotice } from "./SessionNotice";
import { SyncNotice } from "./SyncControl";
import { useSession, useSessionController } from "./session-context";

/** Private views render only from a ready snapshot; every other phase fails closed. */
export function SessionGate({
  children,
  module,
}: {
  module: ModuleKey;
  children: (snapshot: SnapshotView) => ReactNode;
}) {
  const t = useT();
  const controller = useSessionController();
  const session = useSession();
  const locale = useLocale();
  const { hidden: personalHidden } = usePersonalPrivacy();
  const { hidden: valuesHidden } = usePrivacy();
  // Presentation projection only: pseudonyms live in memory for this render, never in storage.
  const view = useMemo(() => {
    const alias = (kind: AliasKind, n: number) =>
      `${translate(locale, `alias.${kind}` as MessageKey)} ${padAlias(n)}`;
    let snapshot = session.snapshot;
    if (snapshot && personalHidden)
      snapshot = anonymizeSnapshot(snapshot, alias);
    return snapshot && valuesHidden
      ? redactSnapshotAmounts(snapshot, alias)
      : snapshot;
  }, [session.snapshot, personalHidden, valuesHidden, locale]);

  switch (session.phase) {
    case "ready":
      return (
        <>
          {session.mode === "demo" && (
            <p
              role="note"
              className="mb-4 rounded-lg border border-[var(--color-warning)] bg-[var(--tint-warning)] p-3 text-sm text-[var(--color-warning)]"
            >
              {t("session.demoBanner")}
            </p>
          )}
          <SessionNotice />
          <SyncNotice />
          {view && !moduleAvailable(view, module) ? (
            <IntegrationDiagnostics availability={view.availability} blocked />
          ) : view ? (
            <>
              <IntegrationDiagnostics availability={view.availability} />
              {children(view)}
            </>
          ) : null}
        </>
      );
    case "authorizing":
    case "loading":
      return (
        <LoadingState
          label={t(
            session.recovery === "trying"
              ? "login.recovering"
              : "state.loading",
          )}
        />
      );
    case "forbidden":
      return (
        <ErrorState
          title={t("session.forbiddenTitle")}
          description={t("session.forbiddenBody")}
          retryLabel={t("account.switch")}
          onRetry={() => void controller.switchAccount()}
        />
      );
    case "error":
      return (
        <ErrorState
          title={t("state.errorTitle")}
          description={t(
            session.error?.includes("scope not granted")
              ? "session.scopeDenied"
              : "state.errorBody",
          )}
          retryLabel={t("state.retry")}
          onRetry={() => void controller.connect()}
        />
      );
    case "signed-out":
      if (controller.hasPublishedConfig) return <LoginPanel signedOut />;
      return (
        <EmptyState
          title={t("session.signedOutTitle")}
          description={t("session.signedOutBody")}
          action={
            <Link
              to="/settings"
              className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-border-subtle)] px-4 text-sm font-semibold"
            >
              {t("session.goSettings")}
            </Link>
          }
        />
      );
    default:
      if (controller.hasPublishedConfig) return <LoginPanel />;
      return (
        <EmptyState
          title={t("session.idleTitle")}
          description={t(
            controller.publicConfig.status === "invalid"
              ? "config.invalid"
              : controller.privateAvailable
                ? "session.idleBody"
                : "session.idleBodyDemo",
          )}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => controller.startDemo()}>
                {t("session.demo")}
              </Button>
              {controller.privateAvailable && (
                <Link
                  to="/settings"
                  className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-border-subtle)] px-4 text-sm font-semibold"
                >
                  {t("session.goSettings")}
                </Link>
              )}
            </div>
          }
        />
      );
  }
}
