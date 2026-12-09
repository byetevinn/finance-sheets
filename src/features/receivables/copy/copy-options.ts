import type { SummaryFormat } from "./debt-summary-format";
import type { SummaryPeriod } from "./debt-summary-types";

export type CopyDetail = "concise" | "detailed";
export type CopyGroup = "debt" | "month" | "status";

/** Presentation only. Never holds a name, id, amount or any financial text. */
export interface CopyOptions {
  detail: CopyDetail;
  group: CopyGroup;
  format: SummaryFormat;
  showDue: boolean;
  /** Paid amount and installment progress, shown only where the plan is proven. */
  showProgress: boolean;
  /** Discreet emojis, WhatsApp format only. */
  emojis: boolean;
}

export type PresetId = "month" | "all" | "next" | "specific" | "custom";

export interface Preset {
  id: PresetId;
  /** Fixed period; `specific` and `custom` let the user choose. */
  period: SummaryPeriod["kind"] | null;
  includeOthers: boolean;
  options: CopyOptions;
}

const WHATSAPP_COMPACT: CopyOptions = {
  detail: "concise",
  group: "debt",
  format: "whatsapp",
  showDue: false,
  showProgress: false,
  emojis: true,
};

/**
 * Quick presets are invariant: they always start from their own definition and are never changed
 * by the last custom choice. "Pendências deste mês" is the fixed monthly shortcut: current
 * competence, concise WhatsApp, grouped by debt, other pending items out, emojis on.
 */
export const PRESETS: Record<PresetId, Preset> = {
  month: {
    id: "month",
    period: "thisMonth",
    includeOthers: false,
    options: WHATSAPP_COMPACT,
  },
  all: {
    id: "all",
    period: "all",
    includeOthers: true,
    options: { ...WHATSAPP_COMPACT, showDue: true },
  },
  next: {
    id: "next",
    period: "next",
    includeOthers: false,
    options: { ...WHATSAPP_COMPACT, showDue: true },
  },
  specific: {
    id: "specific",
    period: "month",
    includeOthers: false,
    options: WHATSAPP_COMPACT,
  },
  custom: {
    id: "custom",
    period: null,
    includeOthers: false,
    options: WHATSAPP_COMPACT,
  },
};

export const PRESET_ORDER: PresetId[] = [
  "month",
  "all",
  "next",
  "specific",
  "custom",
];

/** Plain text never carries emojis or WhatsApp markers. */
export const normalizeOptions = (o: CopyOptions): CopyOptions =>
  o.format === "plain" ? { ...o, emojis: false } : o;

/** True when the options reproduce the original (detailed, by month) layout exactly. */
export const isLegacyLayout = (o: CopyOptions): boolean =>
  o.detail === "detailed" &&
  o.group === "month" &&
  o.showDue &&
  !o.showProgress &&
  !o.emojis;

// ---- Opt-in persistence of the custom options (UI preference only). ----

export const COPY_PREFS_KEY = "fs.copyPrefs";

interface Store {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

const DETAILS = ["concise", "detailed"];
const GROUPS = ["debt", "month", "status"];
const FORMATS = ["plain", "whatsapp"];

/** Reads only well-formed presentation fields; anything else is ignored. */
export function loadCustomOptions(store: Store | null): CopyOptions | null {
  try {
    const raw = store?.getItem(COPY_PREFS_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (
      !DETAILS.includes(v.detail as string) ||
      !GROUPS.includes(v.group as string) ||
      !FORMATS.includes(v.format as string) ||
      typeof v.showDue !== "boolean" ||
      typeof v.showProgress !== "boolean" ||
      typeof v.emojis !== "boolean"
    )
      return null;
    return normalizeOptions({
      detail: v.detail as CopyDetail,
      group: v.group as CopyGroup,
      format: v.format as SummaryFormat,
      showDue: v.showDue,
      showProgress: v.showProgress,
      emojis: v.emojis,
    });
  } catch {
    return null;
  }
}

/** Serializes exactly the six presentation fields, nothing else. */
export function saveCustomOptions(store: Store | null, o: CopyOptions): void {
  try {
    store?.setItem(
      COPY_PREFS_KEY,
      JSON.stringify({
        detail: o.detail,
        group: o.group,
        format: o.format,
        showDue: o.showDue,
        showProgress: o.showProgress,
        emojis: o.emojis,
      }),
    );
  } catch {
    /* storage blocked: the choice lives in memory only */
  }
}

export const clearCustomOptions = (store: Store | null): void => {
  try {
    store?.removeItem(COPY_PREFS_KEY);
  } catch {
    /* nothing to clear */
  }
};
