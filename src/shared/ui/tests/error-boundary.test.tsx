import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext } from "../../i18n/locale-context";
import { ErrorBoundary } from "../ErrorBoundary";

describe("ErrorBoundary (#165)", () => {
  it("renderiza os filhos quando não há falha", () => {
    const html = renderToString(
      <LocaleContext.Provider value="pt-BR">
        <ErrorBoundary>
          <p>conteúdo independente</p>
        </ErrorBoundary>
      </LocaleContext.Provider>,
    );
    expect(html).toContain("conteúdo independente");
    expect(html).not.toContain('role="alert"');
  });
  it("entra em falha e só volta quando a chave de reinício muda (nova leitura)", () => {
    expect(ErrorBoundary.getDerivedStateFromError()).toEqual({ failed: true });
    const boundary = new ErrorBoundary({ children: null, resetKey: 1 });
    const updates: unknown[] = [];
    boundary.setState = ((s: unknown) => updates.push(s)) as never;
    boundary.state = { failed: true };
    (boundary as { props: unknown }).props = { children: null, resetKey: 1 };
    boundary.componentDidUpdate({ children: null, resetKey: 1 });
    expect(updates).toEqual([]); // mesmo snapshot: continua isolada
    boundary.componentDidUpdate({ children: null, resetKey: 0 });
    expect(updates).toEqual([{ failed: false }]); // snapshot novo: tenta de novo
  });
});
