# Roteiro de homologação real do proprietário — MVP v1.0

Este roteiro consolida apenas as verificações que dependem do proprietário em ambiente real após a publicação. **Não repita** o login real no desktop nem a instalação física do PWA no celular já aprovados em `5b4a573`, exceto o reteste de layout mobile e offline após a correção de interface. Nunca registre IDs reais, tokens ou valores financeiros no GitHub.

## 1. Sessão, autorização e privacidade (#4, #36)

1. **Logout e relogin**: no aplicativo publicado, acione `Sair e limpar dados`, confirme limpeza visual da tela e recarregue a página para verificar que nenhum dado permanece exibido (a limpeza interna de tokens/memória é garantida pelos testes automatizados); em seguida, faça login novamente sem digitar IDs.
2. **Conta sem permissão**: em janela anônima, tente entrar com outra conta Google sua **sem** acesso à planilha; confirme falha fechada (`Acesso negado`) e ausência de dados exibidos.
3. **Quatro modos de privacidade**: alterne os dois botões independentes (`Ocultar valores` e `Ocultar identificação`), percorra `Início`, `Recebíveis`, `A pagar` e `Eventos`, use o seletor de mês (`Mês`) e a seleção de pessoa, recarregue a aba e abra uma segunda aba confirmando persistência apenas booleana e ausência de valores/nomes/categorias livres/referências quando ocultos.

## 2. Conciliação financeira centavo a centavo (#7, #8, #9)

Compare os totais exibidos com a planilha real (somente leitura), sem somar `Grupos de dívidas` com `Dívidas` individuais:

- **A receber (`Dashboard`)**: soma de `Dívidas!K` (`Saldo aberto (auto)`) das linhas com ID.
- **A pagar (`Dashboard`)**: soma de `Contas a pagar!L` (`Saldo (auto)`).
- **Saldo líquido**: `A receber - A pagar` (provisórios de eventos ficam separados).
- **Em atraso / Sem prazo / Programado**: comparar com `Dívidas!N` (`Atrasado (auto)`), `Dívidas!M` (`Sem prazo (auto)`) e `Dívidas!L` (`Saldo programado (auto)`).
- **Recebido no mês (`Resultado do mês`)**: soma de `Recebimentos!F` (`Valor recebido`) cuja competência (`Recebimentos!E` data efetiva primeiro; se vazia, vencimento da parcela vinculada `Parcelas!F`) cai no mês selecionado; recebimentos sem nenhuma data entram apenas no total histórico (`Recebido no histórico`).
- **Parcelas e Acordos (`Recebíveis`)**: conferir `Parcelas!S` (`Previsto histórico (auto)`) vs `Parcelas!J` (`Saldo ativo (auto)`), e vínculo de acordos ativos (`Grupos de dívidas!N` e `Acordos!E`).
- **Eventos (`Eventos`)**: comparar com a aba literal **`Eventos e viagens`** — `O` (`Total despesas (auto)`), `Q` (`Saldo titular (auto)`) e `S`/`T` (`Receber provisório (auto)` / `Pagar provisório (auto)` separados dos totais principais); `Participantes!J` (`Saldo líquido (auto) = F - G + H - I`) somando zero; `Rateios!G` (`Parte BRL (auto)`) somando o gasto; estornos negativos em `Despesas compartilhadas!J` (`Valor líquido BRL (auto)`, com vínculo de estorno em `Despesas compartilhadas!Q` `ID despesa estornada`); e `Acertos financeiros` (`F`, `G`, `J`, `K`, transferências filhas com `P` não duplicadas).

## 3. Roteiro curto pós-publicação: mobile e offline (#10)

1. Após a publicação final: abra no celular (`320–430px`), confira ausência de corte/rolagem horizontal, barra inferior com menu `Mais`, área segura, tema escuro, seletor de mês e tooltips por toque.
2. Ative modo avião/offline e recarregue a página: confirme abertura do shell público sem dados financeiros nem requisições externas cacheadas.

## 4. Backups rotativos no Apps Script — somente após publicação (#6)

1. Siga [backup-pt-br.md](../guides/backup-pt-br.md) em uma **planilha fictícia primeiro**: cole `scripts/backup/Code.gs` e `scripts/backup/Managed.gs` (os dois são obrigatórios) em projeto _standalone_ no `script.google.com`, configure `SOURCE_FILE_ID`, `BACKUP_FOLDER_ID` e `BACKUP_ENV` (`test`/`production`, obrigatório) nas propriedades do script, revise as permissões e execute `backupHourly`.
2. Após validar idempotência, proteção de aviso e rotação `4/3/2/1` + `createCriticalSnapshot`, execute `installHourlyTrigger` uma vez e confira que existe apenas 1 gatilho para `backupHourly`.
3. Teste a recuperação criando uma **nova cópia** a partir do backup (nunca sobrescreva a origem diretamente; rollback consiste em restaurar a cópia validada sobre um snapshot crítico prévio).

4. **Status em 08/12/2026:** instalação, autorização, idempotência, snapshot crítico, recuperação fictícia, execução automática fictícia e detecção de alteração comprovadas; primeira execução manual de produção concluída (`created=4`) e gatilho horário único instalado. Acompanhamento pós-MVP (#77), não bloqueante por decisão do proprietário: primeira execução automática em produção ainda não observada; confirmação da remoção do acionador temporário de teste; restauração de produção em cópia separada; rotação por excesso, falhas controladas e proteção de aviso reais. Nenhuma dessas verificações foi declarada aprovada.

## 5. Proteção mínima da branch `main` (#12)

Status: **efetiva** (ruleset `29024731`). Referência do que foi configurado:

Em **Settings → Rules → Rulesets** (ruleset ativo aplicado à `main`):

- Marcar **Require status checks to pass before merging** e selecionar `verify` (`CI`) e `gitleaks` (`Security`).
- Exigir Pull Request, bloquear _force push_ e exclusão, manter a lista de bypass vazia e exigir zero aprovações.
