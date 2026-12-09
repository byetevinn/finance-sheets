import { useT } from "../i18n/locale-context";
import { usePersonalPrivacy, usePrivacy } from "../privacy/privacy-context";
import { ariaKeyShortcuts } from "../shortcuts/registry";
import { Eye, UserRound } from "./icons";
import { Switch } from "./Switch";

/**
 * Two independent switches with FIXED labels ("Hide values", "Hide identification"): the state is
 * aria-checked plus visible text. The keyboard shortcuts stay functional and are exposed through
 * aria-keyshortcuts and the shortcuts page, never as badges.
 */
export function PrivacyRows() {
  const t = useT();
  const values = usePrivacy();
  const personal = usePersonalPrivacy();
  return (
    <div role="group" aria-label={t("account.privacy")} className="grid gap-1">
      <Switch
        checked={values.hidden}
        onChange={values.toggle}
        label={t("privacy.hide")}
        icon={<Eye size={18} aria-hidden="true" />}
        shortcut={ariaKeyShortcuts("privacy.values")}
      />
      <Switch
        checked={personal.hidden}
        onChange={personal.toggle}
        label={t("personal.hide")}
        icon={<UserRound size={18} aria-hidden="true" />}
        shortcut={ariaKeyShortcuts("privacy.personal")}
      />
    </div>
  );
}
