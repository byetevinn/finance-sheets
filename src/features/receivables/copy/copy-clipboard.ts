export type CopyResult = "copied" | "denied" | "unavailable";

interface ClipboardLike {
  clipboard?: { writeText?: (text: string) => Promise<void> };
}

/**
 * Writes text to the system clipboard. Must be called from an explicit user gesture.
 * Success is reported only when the browser confirms the write; nothing is stored or logged.
 */
export async function copyText(
  text: string,
  nav: ClipboardLike | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator,
): Promise<CopyResult> {
  const write = nav?.clipboard?.writeText;
  if (!write || !nav?.clipboard) return "unavailable";
  try {
    await write.call(nav.clipboard, text);
    return "copied";
  } catch {
    return "denied";
  }
}
