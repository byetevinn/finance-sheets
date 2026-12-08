/** 401/403 status from an error object or from adapter messages like "Sheets request failed (403)". */
export function forbiddenStatus(error: unknown): 401 | 403 | null {
  const e = error as { status?: number; message?: string } | null;
  if (e?.status === 401 || e?.status === 403) return e.status;
  const m = /\b(401|403)\b/.exec(e?.message ?? "");
  return m ? (Number(m[1]) as 401 | 403) : null;
}

export const isForbidden = (error: unknown): boolean =>
  forbiddenStatus(error) !== null;
