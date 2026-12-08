# Homologação do proprietário — v2.0.1 (candidata)

**Gate obrigatório antes de publicar.** O agente só usou fixtures sintéticas; nenhuma conta, planilha ou dado real foi acessado, e nada foi publicado. Deploy, tag, release, fechamento da #116 e da milestone v2.0.1 só ocorrem após a sua aprovação explícita. Você só precisa informar **aprovado** ou **reprovado**, com descrição **sem nomes, valores, IDs ou prints reais**.

## 1. Subir a versão candidata (somente no seu computador)

Use o commit exato informado no relatório do PR. Na raiz do repositório:

```bash
git fetch origin && git checkout <SHA-INFORMADO>
pnpm install --frozen-lockfile
pnpm homolog:preview            # http://127.0.0.1:4173 (somente esta máquina)
```

- O comando faz uma build **somente demonstração** (ignora quaisquer `VITE_*` do seu shell e dos arquivos `.env*`, verificado com IDs de teste) e serve em `127.0.0.1:4173` com porta estrita: se a porta estiver ocupada, falha em vez de usar outra. Não expõe à internet nem à rede local.
- Abra a URL e use **Ver demonstração** (dados fictícios: Ana Exemplo tem parcela do mês, atraso anterior, sem prazo e renegociação; Bruno Teste tem só item sem prazo).
- **Parar:** `Ctrl+C` no terminal. Confira: `ss -ltn | grep 4173` não deve listar nada.
- Celular: o comando acima não atende a rede. Para testar no celular, rode manualmente `pnpm build && pnpm preview --host` (rede local; encerre com `Ctrl+C`) — decisão sua.

## 2. Conferência com a planilha real (só você; o agente não acessa)

A build real precisa dos IDs públicos (`VITE_GOOGLE_CLIENT_ID`, `VITE_SPREADSHEET_ID`) e o login Google só funciona em uma **origem JavaScript autorizada** no seu cliente OAuth. O que **você** precisa verificar (Google Cloud → APIs e serviços → Credenciais → seu cliente OAuth Web → "Origens JavaScript autorizadas"): se consta `http://localhost:4173`. O guia atual documenta apenas a origem HTTPS do Pages.

- **Se constar:** em um terminal seu, exporte as variáveis (não as cole em chats nem commits) e rode `pnpm build && pnpm preview --host 127.0.0.1 --port 4173 --strictPort`; confira com a planilha real e encerre com `Ctrl+C`.
- **Se não constar:** não há como conferir com conta real antes de publicar sem alterar o OAuth (o agente não faz isso). Alternativas, a decidir por você: (1) autorizar a origem por sua conta; (2) aprovar pela prévia sintética e conferir em produção logo após publicar, com reversão para a v2.0.0 (`9910e67`); (3) adiar.

## 3. Roteiro curto (Recebíveis → Copiar resumo)

Com uma pessoa que tenha parcela do mês atual, atraso anterior, item sem prazo, dívida renegociada e parcelas futuras:

1. **Este mês** (padrão): só a competência atual; "Total confirmado do período" = soma dessas parcelas; "Incluir outras pendências" desmarcada.
2. Marque **Incluir outras pendências**: atraso, sem prazo e aproximadas antigas em seção própria com subtotal; "Total combinado" = confirmado + outras.
3. **Próximos meses** e **mês específico**: só competências posteriores/escolhida; o mês atual ainda não vencido não entra em "Próximos meses".
4. **Todos em aberto**: soma de tudo, sem duplicar, igual ao saldo atual devido.
5. **Renegociação:** só o plano ativo aparece.
6. **Avisos:** obrigação "isolada" ou "Saldo indeterminado" deve ter motivo claro e a cópia bloqueada (informe só o **tipo** do aviso: valor desconhecido, estado do plano desconhecido, precisão da data ou natureza da previsão desconhecida/contraditória, parcelas não conferem, saldo sem detalhe).
7. **Copiar texto** e **WhatsApp**: cole num bloco de notas; deve ser idêntico à prévia, com o período e sem saudação.
8. **Privacidade:** com valores e/ou identificação ocultos, prévia e botão ficam bloqueados.
9. **Eventos:** pagamento único sem "1× R$0,00"; parcelamento "N× valor"; ausência como "—"/"Parcela não informada", nunca zero; Todos/Meus e estornos corretos.
10. **Celular e PWA:** repita 1, 2 e 7.

## 4. Rótulos das colunas H, N e P de Parcelas (sem tocar na planilha de produção)

> **Atualização #120 (v2.0.2):** os rótulos reais observados (Vencimento confirmado/Exata, Previsão aproximada/Aproximada, Mínimo mensal flexível/Somente mês) passaram a ser aceitos; ver [copy-summary.md](../guides/copy-summary.md).

Até a v2.0.1, o resumo só aceitava estes valores (comparação exata, sem maiúsculas/acentos):

| Campo                  | Aceitos                                                                                       | Tratamento                            |
| ---------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------- |
| H Estado do plano      | `active`, `ativo`, `ativa`                                                                    | plano ativo                           |
|                        | `superseded`, `substituído`, `substituída`, `cancelled`, `canceled`, `cancelado`, `cancelada` | inativo (ignorado)                    |
|                        | qualquer outro, vazio                                                                         | **desconhecido: isola a obrigação**   |
| P Precisão da data     | `exact`                                                                                       | confirmada                            |
|                        | `approximate`                                                                                 | estimada (seção separada)             |
|                        | `flexible`, `none` (ou vazio sem data)                                                        | sem prazo                             |
|                        | outro, ou vazio/`none` **com data**                                                           | **desconhecido: isola**               |
| N Natureza da previsão | `confirmed`, `flexible`, vazio                                                                | combinada com P (contradições isolam) |
|                        | outro                                                                                         | **desconhecido: isola**               |

Se a planilha usa outros rótulos (por exemplo em português), as obrigações afetadas ficarão isoladas e a cópia bloqueada: isso é seguro, mas inútil até mapear. Para listar os rótulos **sem usar IMPORTRANGE nem alterar a produção**: copie as colunas H, N e P de Parcelas (somente esses rótulos) e cole em uma **planilha nova e vazia**, em seguida use `=UNIQUE(A2:A)` em cada coluna colada. Informe **apenas os rótulos distintos** e o significado de cada um que não conste acima (ativo, inativo, confirmada, aproximada, sem prazo, outro). Apague a planilha temporária. Não envie IDs, nomes nem valores.

## 5. O que depende de você e o que é automatizado

| Depende de você                                | Feito/automatizável localmente (sintético)                                                                                  |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Verificar a origem `localhost:4173` no OAuth   | Preview de demonstração sob demanda (`pnpm homolog:preview`)                                                                |
| Conferência com a planilha real, celular e PWA | Testes unitários, de UI e E2E; verificação em Chromium (privacidade, clipboard, trocas de pessoa, larguras, temas, idiomas) |
| Confirmar rótulos H/N/P                        | Regras e bloqueios conforme tabela acima                                                                                    |
| Aprovar/reprovar; só então publicação          | Build, CI, deploy, tag e release (após sua aprovação)                                                                       |
