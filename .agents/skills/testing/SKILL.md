---
name: testing
description: Validar alterações com testes e CI do Finance Sheets.
---

# testing

## Regras

- Teste comportamento relevante com fixtures sintéticas e falhas representativas.
- Execute pnpm run ci antes do PR; execute E2E para fluxos críticos quando aplicável.
- Não manipule testes ou métricas para passar verificações.

## Checklist

- [ ] Os testes cobrem resultados e falhas importantes?
- [ ] Os comandos executados e limitações estão registrados?
