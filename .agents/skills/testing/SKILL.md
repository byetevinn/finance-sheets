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
- **Contrato e dados do adaptador Sheets (#161–#164):** regressões de leitura/validação passam pelos pontos de entrada reais (`assembleSnapshot`, `snapshotFromTables`), nunca por sequência montada à mão. Cenários vêm do gerador determinístico (`src/data/lab`), com seed registrada, oráculo independente em centavos e golden de caracterização só regenerado com `GEN_CONTRACT_GOLDEN=1` e revisão do diff. Faltas intencionais isoladas, privacidade (diagnósticos sem valores de célula) e recuperação seguem `docs/data/laboratorio-sheets.md`. Reset do laboratório: só colunas de entrada (protegidas por fórmula, auxiliar e limite canônico, não só pelo sufixo `(auto)`), falhas tipadas/sanitizadas em todas as fases (`ResetFailure`), concessão vinculada ao ID e ao plano, writer sintético em memória (`createMemorySandbox`); comparação estrutural trata desconhecido como não verificado e cópia como não independente; captura da API só prova regras sobre a grade inteira delimitada (amostragem = desconhecido). Conciliação via `reconcile` (seletores reais × oráculo, centavos exatos). Comandos em `pnpm lab` (docs/data/laboratorio-sheets.md). Sem Google, credenciais ou E2E extra na CI.

## Checklist

- [ ] Os testes cobrem resultados e falhas importantes?
- [ ] Controle interativo/popover alterado: há regressão real de abertura, interação, fechamento e ausência de crash?
- [ ] Os comandos executados e limitações estão registrados?
