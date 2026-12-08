import { useT } from "../i18n/locale-context";
import { usePersonalPrivacy } from "../privacy/privacy-context";
import { useSession } from "./session-context";

/** Remembered account line. The e-mail is masked, and fully hidden in personal-privacy mode. */
export function RememberedAccount({ className = "" }: { className?: string }) {
  const t = useT();
  const { account } = useSession();
  const { hidden } = usePersonalPrivacy();
  if (!account) return null;
  const text =
    account.label && !hidden
      ? `${t("login.remembered")}: ${account.label}`
      : t("login.rememberedHidden");
  return (
    <p className={`m-0 text-sm ${className}`} data-testid="remembered-account">
      {text}
    </p>
  );
}
