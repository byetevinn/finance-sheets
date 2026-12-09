import { Fragment, useState, type RefObject } from "react";
import { useT } from "../../../shared/i18n/locale-context";
import type { SummaryFormat } from "./debt-summary-format";

/** WhatsApp renders *text* as bold: the formatted preview shows it that way, without asterisks. */
function whatsappLine(line: string) {
  return line
    .split(/(\*[^*\n]+\*)/g)
    .map((part, i) =>
      /^\*[^*\n]+\*$/.test(part) ? (
        <strong key={i}>{part.slice(1, -1)}</strong>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    );
}

const BOX =
  "m-0 w-full min-w-0 overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3 text-sm";

/**
 * Preview of exactly the text that will be copied. WhatsApp: formatted view (no visible
 * asterisks) with a toggle to the original text; plain text: original only. Blocked/partial text
 * is for conference only and is not selectable or copyable.
 */
export function CopyPreview({
  text,
  format,
  copyable,
  area,
}: {
  text: string;
  format: SummaryFormat;
  copyable: boolean;
  area: RefObject<HTMLTextAreaElement | null>;
}) {
  const t = useT();
  const [raw, setRaw] = useState(false);
  const formatted = format === "whatsapp" && !raw;
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id="copy-preview-label" className="text-sm font-semibold">
          {t(formatted ? "copy.preview.formatted" : "copy.preview")}
        </span>
        {format === "whatsapp" && (
          <button
            type="button"
            aria-pressed={raw}
            onClick={() => setRaw((v) => !v)}
            className="fs-hover min-h-11 rounded-lg px-3 text-sm font-semibold text-[var(--color-primary)]"
          >
            {t(raw ? "copy.preview.showFormatted" : "copy.preview.showRaw")}
          </button>
        )}
      </div>
      {formatted ? (
        <div
          id="copy-preview"
          role="region"
          aria-labelledby="copy-preview-label"
          onCopy={copyable ? undefined : (e) => e.preventDefault()}
          className={`${BOX} max-h-80 ${copyable ? "" : "select-none"}`}
        >
          {text.split("\n").map((line, i) => (
            <div key={i} className="min-h-[1.25em]">
              {whatsappLine(line)}
            </div>
          ))}
        </div>
      ) : copyable ? (
        <textarea
          id="copy-preview"
          ref={area}
          readOnly
          rows={10}
          value={text}
          aria-labelledby="copy-preview-label"
          className={`${BOX} resize-y font-mono`}
        />
      ) : (
        <pre
          id="copy-preview"
          aria-labelledby="copy-preview-label"
          onCopy={(e) => e.preventDefault()}
          onCut={(e) => e.preventDefault()}
          className={`${BOX} max-h-80 select-none font-mono`}
        >
          {text}
        </pre>
      )}
      <p className="m-0 text-xs text-[var(--color-muted)]">
        {text.length} {t("copy.chars")}
        {copyable && ` · ${t("copy.clipboardNote")}`}
      </p>
    </div>
  );
}
