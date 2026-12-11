import { useEffect, useRef, useState } from "react";
import { copyText, type CopyResult } from "./copy-clipboard";

/** Cheap non-cryptographic digest: ties the success message to the exact text without keeping it. */
const checksum = (s: string) =>
  [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, s.length);
const CLOSE_DELAY_MS = 700;

/**
 * Explicit-copy flow shared by every copy dialog (debts, bilateral position, individual history).
 * The text is never stored: the success message is tied to `scope` + a digest of the exact text,
 * and hiding values/identification (`blocked`) discards it so it cannot reappear when re-shown.
 */
export function useCopyFlow({
  text,
  copyable,
  blocked,
  scope,
  onClose,
}: {
  text: string;
  copyable: boolean;
  blocked: boolean;
  scope: string;
  onClose?: () => void;
}) {
  const [closeAfter, setCloseAfter] = useState(false);
  const [done, setDone] = useState<{ key: string; result: CopyResult } | null>(
    null,
  );
  const area = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const key = `${scope}|${checksum(text)}`;
  if (blocked && done) setDone(null);
  const status = !blocked && done?.key === key ? done.result : null;

  async function copy() {
    if (!copyable || blocked) return;
    const result = await copyText(text);
    setDone({ key, result });
    // Select for manual copy only if the preview still shows exactly the text that was attempted.
    if (result !== "copied" && area.current?.value === text) {
      area.current.focus();
      area.current.select();
    }
    if (result === "copied" && closeAfter && onClose)
      timer.current = setTimeout(onClose, CLOSE_DELAY_MS);
  }
  return { area, status, copy, closeAfter, setCloseAfter };
}

export type CopyFlow = ReturnType<typeof useCopyFlow>;
