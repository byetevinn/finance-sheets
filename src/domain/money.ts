import type { MoneyCents } from "./financial-snapshot";

export function isMoneyCents(value: number): value is MoneyCents {
  return Number.isSafeInteger(value);
}
