import { useT } from "../../../shared/i18n/locale-context";
import { Button } from "../../../shared/ui/Button";
import { Copy } from "../../../shared/ui/icons";
import type { CopyFlow } from "./use-copy-flow";

/** Result messages (live region + failure alert). */
export function CopyStatus({ status }: { status: CopyFlow["status"] }) {
  const t = useT();
  return (
    <>
      <div
        aria-live="polite"
        role="status"
        className="text-sm font-medium text-[var(--color-income)]"
      >
        {status === "copied" && t("copy.copied")}
      </div>
      {(status === "denied" || status === "unavailable") && (
        <p
          role="alert"
          className="text-sm font-medium text-[var(--color-expense)]"
        >
          {t(status === "denied" ? "copy.failed" : "copy.unavailable")}
        </p>
      )}
    </>
  );
}

/** Sticky explicit-copy bar; rendered only when the text is proven and visible. */
export function CopyFooter({
  flow,
  onClose,
}: {
  flow: CopyFlow;
  onClose?: () => void;
}) {
  const t = useT();
  return (
    <div className="sticky bottom-0 -mx-4 -mb-4 grid gap-1 border-t border-[var(--color-border-subtle)] bg-[var(--color-bg)] px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {onClose && (
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={flow.closeAfter}
            onChange={(e) => flow.setCloseAfter(e.target.checked)}
          />
          {t("copy.closeAfter")}
        </label>
      )}
      <Button onClick={flow.copy} className="w-full">
        <Copy size={16} aria-hidden="true" />
        {t("copy.copy")}
      </Button>
    </div>
  );
}
