import type { ReactNode } from "react";
import { useT } from "../i18n/locale-context";
import { ArrowLeftRight, Eraser, LogOut } from "../ui/icons";
import { RememberedAccount } from "./RememberedAccount";
import { useSession, useSessionController } from "./session-context";

const ROW =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold";

function Action(p: {
  icon: ReactNode;
  label: string;
  help: string;
  onClick: () => void;
}) {
  return (
    <div className="grid gap-0.5">
      <button type="button" className={ROW} onClick={p.onClick}>
        {p.icon}
        {p.label}
      </button>
      <p className="m-0 px-3 pl-11 text-xs text-[var(--color-muted)]">
        {p.help}
      </p>
    </div>
  );
}

/** Switch / forget / sign out, always with the difference explained. Demo mode never touches the preference. */
export type AccountAction = "switch" | "forget" | "signOut";

export function AccountActions({
  onDone,
  withIdentity = true,
  actions = ["switch", "forget", "signOut"],
}: {
  /** Which actions this surface offers: Settings > Account has switch/forget, the menu has sign out. */
  actions?: AccountAction[];
  onDone?: () => void;
  /** The account menu already shows the identity; other callers keep the remembered line. */
  withIdentity?: boolean;
}) {
  const t = useT();
  const c = useSessionController();
  const s = useSession();
  const run = (fn: () => unknown) => () => {
    onDone?.();
    void fn();
  };
  return (
    <div className="grid gap-2">
      {withIdentity && s.mode !== "demo" && (
        <RememberedAccount className="px-3" />
      )}
      {actions.includes("switch") && s.mode === "private" && (
        <Action
          icon={<ArrowLeftRight size={20} aria-hidden="true" />}
          label={t("account.switch")}
          help={t("account.switchHelp")}
          onClick={run(() => c.switchAccount())}
        />
      )}
      {actions.includes("forget") && s.mode !== "demo" && s.account && (
        <Action
          icon={<Eraser size={20} aria-hidden="true" />}
          label={t("account.forget")}
          help={t("account.forgetHelp")}
          onClick={run(() => c.forgetAccount())}
        />
      )}
      {actions.includes("signOut") && s.phase !== "idle" && (
        <Action
          icon={<LogOut size={20} aria-hidden="true" />}
          label={t("session.signOut")}
          help={t("account.signOutHelp")}
          onClick={run(() => c.signOut())}
        />
      )}
    </div>
  );
}
