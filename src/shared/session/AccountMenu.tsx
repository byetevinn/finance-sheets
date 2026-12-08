import { useEffect, useId, useRef, useState } from "react";
import { useT } from "../i18n/locale-context";
import { Tooltip } from "../ui/Tooltip";
import { AccountActions } from "./AccountActions";
import { useSession } from "./session-context";

/** Desktop/tablet header account menu (replaces the decorative avatar). Escape and outside click close it. */
export function AccountMenu() {
  const t = useT();
  const s = useSession();
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    const onPointer = (e: PointerEvent) =>
      !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);
  if (s.phase === "idle" && !s.account) return null;
  return (
    <div ref={root} className="relative">
      <Tooltip text={t("account.menu")}>
        <button
          ref={trigger}
          type="button"
          aria-label={t("account.menu")}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="grid size-10 place-items-center rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)]"
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="currentColor"
            aria-hidden="true"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" />
          </svg>
        </button>
      </Tooltip>
      {open && (
        <div
          id={id}
          role="group"
          aria-label={t("account.menu")}
          className="absolute right-0 top-full z-20 mt-2 grid w-80 max-w-[calc(100vw-2rem)] gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-lg"
        >
          <AccountActions onDone={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
