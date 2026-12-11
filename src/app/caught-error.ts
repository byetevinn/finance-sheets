/**
 * React 19 registra por padrão o erro capturado (mensagem e pilha) no console.
 * Mensagens podem embutir valores da planilha; aqui só o tipo do erro é
 * registrado. A exceção não é mascarada para o fluxo: o ErrorBoundary continua
 * exibindo o fallback e permitindo nova tentativa.
 */
export function describeCaughtError(error: unknown): string {
  const name =
    error instanceof Error && /^[A-Za-z][\w$]{0,40}$/.test(error.name)
      ? error.name
      : "Error";
  return `[finance-sheets] Falha de renderização (${name}); detalhes omitidos por privacidade.`;
}

export function reportCaughtError(
  error: unknown,
  write: (message: string) => void = (m) => console.error(m),
): void {
  write(describeCaughtError(error));
}

export const rootErrorHandlers = {
  onCaughtError: (error: unknown) => reportCaughtError(error),
  onUncaughtError: (error: unknown) => reportCaughtError(error),
  onRecoverableError: (error: unknown) => reportCaughtError(error),
};
