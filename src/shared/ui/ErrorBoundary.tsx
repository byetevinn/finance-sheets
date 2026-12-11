import { Component, type ReactNode } from "react";
import { useT } from "../i18n/locale-context";
import { Button } from "./Button";
import { CircleAlert } from "./icons";

/** Fallback localizado e acessível; nunca exibe a mensagem bruta do erro (pode conter dados). */
function BoundaryFallback({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <div
      role="alert"
      className="grid gap-2 rounded-xl border border-[var(--color-expense)] bg-[var(--tint-expense)] p-4 text-sm"
    >
      <p className="m-0 flex items-center gap-2 font-semibold text-[var(--color-expense)]">
        <CircleAlert size={18} aria-hidden="true" />
        {t("boundary.title")}
      </p>
      <p className="m-0">{t("boundary.body")}</p>
      <div>
        <Button variant="secondary" onClick={onRetry}>
          {t("boundary.retry")}
        </Button>
      </div>
    </div>
  );
}

interface Props {
  children: ReactNode;
  /** Quando muda (novo snapshot após atualização/correção), a área tenta renderizar de novo. */
  resetKey?: unknown;
}

/**
 * Isola uma área de renderização (#165): a falha de um componente não derruba os independentes.
 * Não registra nem exibe o erro (sem vazamento de dados); recupera por `resetKey` ou pelo botão.
 */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidUpdate(previous: Props): void {
    if (this.state.failed && previous.resetKey !== this.props.resetKey)
      this.setState({ failed: false });
  }

  render(): ReactNode {
    return this.state.failed ? (
      <BoundaryFallback onRetry={() => this.setState({ failed: false })} />
    ) : (
      this.props.children
    );
  }
}
