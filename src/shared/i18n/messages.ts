export type Locale = "pt-BR" | "en";
export const DEFAULT_LOCALE: Locale = "pt-BR";

const ptBR = {
  appName: "Finance Sheets",
  "nav.primary": "Navegação principal",
  "nav.skip": "Ir para o conteúdo",
  "nav.dashboard": "Início",
  "nav.receivables": "Recebíveis",
  "nav.payables": "A pagar",
  "nav.events": "Eventos",
  "nav.settings": "Configurações",
  "theme.label": "Tema",
  "theme.light": "Claro",
  "theme.dark": "Escuro",
  "theme.system": "Sistema",
  "locale.label": "Idioma",
  "user.generic": "Usuário",
  "state.loading": "Carregando…",
  "state.emptyTitle": "Nada por aqui ainda",
  "state.emptyBody": "Nenhum registro nesta visão.",
  "state.errorTitle": "Não foi possível carregar",
  "state.errorBody": "Verifique a conexão e tente novamente.",
  "state.retry": "Tentar novamente",
  "status.paid": "Pago",
  "status.pending": "Pendente",
  "status.overdue": "Em atraso",
  "status.undated": "Sem data",
  "status.provisional": "Provisório",
  "preview.notice": "Prévia estática com valores fictícios.",
  "preview.receivable": "A receber",
  "preview.payable": "A pagar",
  "preview.net": "Saldo líquido",
  "preview.months": "Meses",
  "preview.events": "Eventos",
  "settings.privacy":
    "Seus dados ficam na sua planilha Google privada; tokens só em memória.",
  "settings.readOnly": "Esta versão é somente leitura.",
} as const;

export type MessageKey = keyof typeof ptBR;

const en: Record<MessageKey, string> = {
  appName: "Finance Sheets",
  "nav.primary": "Primary navigation",
  "nav.skip": "Skip to content",
  "nav.dashboard": "Home",
  "nav.receivables": "Receivables",
  "nav.payables": "Payables",
  "nav.events": "Events",
  "nav.settings": "Settings",
  "theme.label": "Theme",
  "theme.light": "Light",
  "theme.dark": "Dark",
  "theme.system": "System",
  "locale.label": "Language",
  "user.generic": "User",
  "state.loading": "Loading…",
  "state.emptyTitle": "Nothing here yet",
  "state.emptyBody": "No records match this view.",
  "state.errorTitle": "Could not load data",
  "state.errorBody": "Check your connection and try again.",
  "state.retry": "Try again",
  "status.paid": "Paid",
  "status.pending": "Pending",
  "status.overdue": "Overdue",
  "status.undated": "No date",
  "status.provisional": "Provisional",
  "preview.notice": "Static preview with fictional values.",
  "preview.receivable": "To receive",
  "preview.payable": "To pay",
  "preview.net": "Net balance",
  "preview.months": "Months",
  "preview.events": "Events",
  "settings.privacy":
    "Your data stays in your private Google Sheet; tokens live in memory only.",
  "settings.readOnly": "This version is read-only.",
};

export const messages: Record<Locale, Record<MessageKey, string>> = {
  "pt-BR": ptBR,
  en,
};

export function translate(locale: Locale, key: MessageKey): string {
  return messages[locale][key];
}
