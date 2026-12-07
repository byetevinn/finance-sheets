import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useT } from "../i18n/locale-context";
import type { SnapshotView } from "../lib/snapshot-view";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { ErrorState } from "../ui/ErrorState";
import { LoadingState } from "../ui/LoadingState";
import { useSession, useSessionController } from "./session-context";

/** Private views render only from a ready snapshot; every other phase fails closed. */
export function SessionGate({
  children,
}: {
  children: (snapshot: SnapshotView) => ReactNode;
}) {
  const t = useT();
  const controller = useSessionController();
  const session = useSession();

  switch (session.phase) {
    case "ready":
      return (
        <>
          {session.mode === "demo" && (
            <p
              role="note"
              className="mb-4 rounded-lg border border-[var(--color-warning)] p-3 text-sm text-[var(--color-warning)]"
            >
              {t("session.demoBanner")}
            </p>
          )}
          {session.snapshot ? children(session.snapshot) : null}
        </>
      );
    case "authorizing":
    case "loading":
      return <LoadingState label={t("state.loading")} />;
    case "forbidden":
      return (
        <ErrorState
          title={t("session.forbiddenTitle")}
          description={t("session.forbiddenBody")}
        />
      );
    case "error":
      return (
        <ErrorState
          title={t("state.errorTitle")}
          description={t("state.errorBody")}
          retryLabel={t("state.retry")}
          onRetry={() => void controller.connect()}
        />
      );
    case "signed-out":
      return (
        <EmptyState
          title={t("session.signedOutTitle")}
          description={t("session.signedOutBody")}
          action={
            <Link
              to="/settings"
              className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-border)] px-4 text-sm font-semibold"
            >
              {t("session.goSettings")}
            </Link>
          }
        />
      );
    default:
      return (
        <EmptyState
          title={t("session.idleTitle")}
          description={t(
            controller.privateAvailable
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
                  className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-border)] px-4 text-sm font-semibold"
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
