---
name: testing
description: Validar alterações com testes e CI do Finance Sheets.
---

# testing

## Regras

- Teste comportamento relevante com fixtures sintéticas e falhas representativas.
- Execute pnpm run ci antes do PR; execute E2E para fluxos críticos quando aplicável.
- Não manipule testes ou métricas para passar verificações.
- **Controles interativos e popovers (regra permanente, #155):** todo seletor, menu, popover, tooltip ou painel novo ou modificado exige regressão comportamental real em navegador (abrir, selecionar/interagir, fechar por Escape e clique externo, reabrir) com captura de `pageerror`; renderToString/SSR sozinho não prova interação nem efeitos. Callbacks passados a hooks/efeitos podem ser inline ou instáveis: a camada compartilhada (ex.: `use-floating`) deve ser idempotente (callback lido por ref, estado só muda se a geometria mudou) e isso é verificado ali, não consumidor a consumidor. Aplicar proporcionalmente nas jornadas E2E existentes (helpers em `tests/e2e/helpers`); sem E2E redundante por Select. Não mascarar erro com retry, catch global ou timeout inflado.

## Checklist

- [ ] Os testes cobrem resultados e falhas importantes?
- [ ] Controle interativo/popover alterado: há regressão real de abertura, interação, fechamento e ausência de crash?
- [ ] Os comandos executados e limitações estão registrados?
