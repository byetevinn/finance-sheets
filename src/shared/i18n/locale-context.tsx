import { createContext, useContext } from "react";
import { translate, type Locale, type MessageKey } from "./messages";

export const LocaleContext = createContext<Locale>("pt-BR");

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

export function useT(): (key: MessageKey) => string {
  const locale = useLocale();
  return (key) => translate(locale, key);
}
