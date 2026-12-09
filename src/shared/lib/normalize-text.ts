/** Case- and accent-insensitive form used by every local text filter/search. */
export const normalizeText = (s: string): string =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
