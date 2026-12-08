# Roteiro de homologação real do proprietário — MVP v1.0

Este roteiro consolida apenas as verificações que dependem exclusivamente do proprietário em ambiente real. **Não repita** o login real no desktop nem a instalação física do PWA no celular já aprovados em `5b4a573`, exceto o reteste de layout mobile e offline após a correção de interface. Nunca registre IDs reais, tokens ou valores financeiros no GitHub.

## 1. Sessão, autorização e privacidade (#4, #36)

1. **Logout e relogin**: no aplicativo publicado, acione `Sair e limpar dados`, confirme limpeza da tela, recarregue a página e faça login novamente sem digitar IDs.
2. **Conta sem permissão**: tente abrir em janela anônima com outra conta Google sua **sem** acesso à planilha; confirme falha fechada (`Acesso negado`) e ausência de dados na memória/tela.
3. **Quatro modos de privacidade**: alterne os dois botões independentes (`Ocultar valores` e `Ocultar identificação`), percorra `Início`, `Recebíveis`, `A pagar` e `Eventos`, recarregue a aba e abra uma segunda aba confirmando persistência booleana e ausência de valores/nomes/categorias livres quando ocultos.

## 2. Conciliação financeira centavo a centavo (#7, #8, #9)

Compare os totais exibidos com a planilha real (somente leitura), sem somar grupos com dívidas individuais:

- **A receber (`Dashboard`)**: soma de `Dívidas!K (Saldo aberto)` das linhas com ID.
- **A pagar (`Dashboard`)**: soma de `Contas a pagar!L (Saldo)`.
- **Saldo líquido**: `A receber - A pagar` (não inclui provisórios de eventos).
- **Em atraso / Sem prazo / Programado**: comparar com `Dívidas!N`, `Dívidas!M` e `Dívidas!L`.
- **Recebido no mês (`Resultado do mês`)**: soma de `Recebimentos!F` cuja competência (`Recebimentos!E` data efetiva primeiro; se vazia, vencimento da parcela `Parcelas!F`) cai no mês selecionado; recebimentos sem nenhuma data entram apenas no total histórico.
- **Parcelas e Acordos (`Recebíveis`)**: conferir `Parcelas!S (Previsto histórico)` vs `Parcelas!J (Saldo ativo)` e vínculo de acordos ativos (`Grupos de dívidas!N` e `Acordos!E`).
- **Eventos (`Eventos`)**: conferir `Eventos!O (Total despesas)`, `Eventos!S/T` (provisórios separados dos totais principais), `Participantes!J (Saldo líquido = adiantou - quota + transferiu - recebeu)` com soma zero, `Rateios!G` somando o gasto, estornos negativos (`Despesas!Q`) e `Acertos financeiros` (transferências filhas com `P` não duplicadas).

## 3. Mobile e PWA offline após correção (#10)

1. Após a integração e publicação da correção mobile: abra em celular real (`320–430px`), verifique ausência de corte/rolagem horizontal, barra inferior, área segura (_safe-area_), tema escuro, calendário e tooltips por toque.
2. Ative modo avião/offline no dispositivo e recarregue a página: confirme abertura do shell público sem dados financeiros nem requisições externas cacheadas.

## 4. Backups rotativos no Apps Script (#6)

1. Siga [backup-pt-br.md](../guides/backup-pt-br.md) em uma **planilha fictícia primeiro**: cole `scripts/backup/Code.gs` em projeto _standalone_ no `script.google.com`, configure `SOURCE_FILE_ID` e `BACKUP_FOLDER_ID` nas propriedades do script, revise as permissões e execute `backupHourly`.
2. Após validar idempotência, proteção de aviso e rotação `4/3/2/1` + `createCriticalSnapshot`, execute `installHourlyTrigger` uma vez e confira que existe apenas 1 gatilho para `backupHourly`.
3. Teste a recuperação criando uma **nova cópia** a partir do backup (nunca sobrescreva a origem diretamente; rollback consiste em restaurar a cópia validada sobre um snapshot crítico prévio).

## 5. Proteção mínima da branch `main` (#12)

Em **Settings → Branches → Add branch protection rule** (`main`):

- Marcar **Require a pull request before merging** (`1` aprovação quando aplicável).
- Marcar **Require status checks to pass before merging** e selecionar `verify` (`CI`) e `gitleaks` (`Security`).
- Marcar **Do not allow bypassing the above settings** e manter _force push_ e exclusão desabilitados.
