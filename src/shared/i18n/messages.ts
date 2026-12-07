import { ptBR } from "./messages.pt-br";
import { en } from "./messages.en";

export type Locale = "pt-BR" | "en";
export const DEFAULT_LOCALE: Locale = "pt-BR";

export type MessageKey = keyof typeof ptBR;

export const messages: Record<Locale, Record<MessageKey, string>> = {
  "pt-BR": ptBR,
  en,
};

export function translate(locale: Locale, key: MessageKey): string {
  return messages[locale][key];
}
