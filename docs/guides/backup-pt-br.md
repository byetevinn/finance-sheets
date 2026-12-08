# Backup e recuperação (Google Apps Script)

Script oficial: `scripts/backup/Code.gs` + `scripts/backup/Managed.gs` (mesmo projeto Apps Script; V8, _standalone_, sem deployment web e sem execução pelo GitHub Actions). IDs reais ficam **exclusivamente** nas Propriedades do script no Apps Script, nunca no repositório ou no Git.

## 1. Dois ambientes separados (teste fictício antes da produção)

Nunca misture pasta, planilha ou gatilho de teste com produção. Use **dois projetos Apps Script separados** e **duas pastas privadas dedicadas**:

1. **Ambiente de teste**: pasta privada de teste no Drive + cópia fictícia representativa das 17 abas + projeto Apps Script `Finance Sheets Backup (Teste)` (`BACKUP_ENV=test`).
2. **Ambiente de produção** (somente após validar o teste): pasta privada dedicada de produção + planilha real privada + novo projeto Apps Script `Finance Sheets Backup` (`BACKUP_ENV=production`).

> O `DriveApp` não garante privacidade por si só: antes de ativar qualquer gatilho, confirme manualmente no Google Drive que a planilha e a pasta de backup estão restritas à sua conta (sem compartilhamento herdado indesejado). Se não for possível confirmar a privacidade da pasta, não ative o backup.

## 2. Instalação no Apps Script (padrão manual ou `clasp` local opcional)

- **Caminho padrão (menor atrito)**: abra `script.google.com` com a conta proprietária, crie um projeto _standalone_, copie integralmente `scripts/backup/Code.gs` para `Code.gs` e crie um segundo arquivo de script `Managed.gs` com o conteúdo de `scripts/backup/Managed.gs` (os dois são obrigatórios), e ajuste o fuso horário do projeto para `America/Sao_Paulo` (o script também aplica `America/Sao_Paulo` nos cortes).
- **Alternativa opcional (`clasp` local)**: apenas se preferir linha de comando local (`npx @google/clasp`), sem instalação global e sem Actions. Nunca versione `.clasprc.json` nem `.clasp.json` com IDs reais no Git e não crie web app deployment.

Em **Configurações do projeto → Propriedades do script**, cadastre:

- `SOURCE_FILE_ID`: ID da planilha de origem (fictícia no teste; real na produção).
- `BACKUP_FOLDER_ID`: ID da pasta privada de destino daquele ambiente.
- `BACKUP_ENV` (**obrigatório**): exatamente `test` no ambiente de teste ou `production` na produção. Ausente, `default` ou qualquer outro valor interrompe a execução e o gatilho não é instalado. É só um rótulo que separa as cópias gerenciadas: **não prova** que os dados são fictícios. Marcadores antigos (sem `env` ou com `default`) são tratados como legado: não são listados, contados nem rotacionados automaticamente (limpe-os manualmente se quiser). Se a pasta tiver cópias válidas da mesma origem com o outro ambiente (`test` × `production`), a execução falha antes de criar ou apagar qualquer coisa.

## 3. Autorização, testes controlados e gatilho único

1. Selecione `backupHourly` e clique em **Executar**. Na tela de consentimento Google, confira a conta e revise os escopos amplos solicitados (Drive e Spreadsheets). Aprove somente se concordar com o acesso à conta.
2. **Primeira execução em pasta vazia**: gera até `4` cópias (`recent`, `daily`, `weekly`, `monthly`; a semana é ISO-8601 calculada pelo script a partir da data local em `America/Sao_Paulo`, independente do locale do projeto), marcadas com `finance-sheets-backup-v1:` e protegidas com aviso (`setWarningOnly(true)`).
3. **Idempotência**: execute `backupHourly` novamente sem editar a planilha — `created` deve ser `0` (`recent` só cria nova cópia em outra hora se a revisão mudar). Para testar nova `recent`, edite a planilha fictícia após a mudança de hora (não prometer nova `recent` dentro da mesma hora).
4. **Snapshot crítico e recuperação**: execute `createCriticalSnapshot` (sem rotação automática). Para recuperar, crie uma **nova cópia** a partir do backup desejado, confira as 17 abas, fórmulas e valores, e nunca sobrescreva a origem diretamente sem snapshot prévio.
5. **Gatilho horário**: execute `installHourlyTrigger` uma vez (`installed: true, total: 1`). O script valida antes a configuração e o `BACKUP_ENV`. Se já existir mais de um gatilho para `backupHourly`, ou um gatilho desse handler que não seja baseado em tempo, falha explicitamente sem apagar nada, para correção manual em **Gatilhos**. A API não expõe o intervalo: confirme manualmente que o gatilho é de hora em hora.
6. **Transição teste → produção**: após observar a primeira execução automática de teste em **Execuções**, **remova/desative o gatilho do projeto de teste** antes de instalar o gatilho no projeto de produção.

## 4. Observabilidade, cotas, parada segura e limites

- **Observabilidade**: cada execução registra em `Logger.log` apenas resumo JSON sanitizado (`action`, `status`, `created`, `trashed`, `tiers`, `durationMs`), sem IDs, nomes ou valores. Falhas continuam sendo relançadas (notificações nativas do gatilho preservadas), mas **sanitizadas**: só mensagens próprias do script (allowlist) saem no log e na exceção; exceções nativas do Google, que podem conter IDs, nomes ou valores, viram `Unexpected backup error`, sem causa nem stack original (inclusive na falha de limpeza da cópia).
- **Monitoramento**: confira periodicamente **Execuções** e **Gatilhos** no painel do Apps Script e habilite notificações diárias/imediatas de erro no gatilho.
- **Parada e rollback**: para interromper imediatamente, abra **Gatilhos** e exclua o gatilho de `backupHourly`. Para reverter dados, restaure a partir de uma cópia validada sobre um `createCriticalSnapshot` prévio.
- **Cotas e limites**: monitore cotas gratuitas do Apps Script e espaço do Drive (a duração real só pode ser medida na execução Google). `setWarningOnly(true)` não impede edição/exclusão pelo proprietário; backups na mesma conta Google não protegem contra comprometimento da conta; a rotação roda a cada execução, também sem novas cópias, para concluir uma rotação interrompida; mantém sempre as mais recentes válidas e só considera marcadores válidos (versão, origem, ambiente, tier, período compatível, `revision` numérica e `createdAt` finito), que são rótulos e não assinatura criptográfica (quem edita a descrição de um arquivo pode forjá-los); formatação visual, permissões e fórmulas voláteis não são comparados na validação.

## 5. Divisão de responsabilidades

- **Proprietário**: criar pastas privadas, configurar propriedades no Apps Script, revisar permissões Google, executar testes na planilha fictícia, remover gatilho de teste, ativar gatilho único em produção e testar recuperação real.
- **Orquestrador / agente**: manter `scripts/backup/Code.gs` e `Managed.gs`, testes sintéticos (`scripts/tests/backup-script.test.ts` e `backup-review.test.ts`) e documentação sem acesso a dados ou contas reais.

## 6. Evidência de homologação (08/12/2026) e pendências

Evidência sanitizada, sem IDs, nomes ou valores reais.

**Amostra fictícia (teste):** primeira execução manual criou 4 tiers; repetição sem mudanças criou `0`; snapshot crítico `1`; recuperação em cópia separada com 17 abas e 34 fórmulas conferidas sem erros (272 células comparadas, 6 cópias privadas); acionador duplicado evitado; duas execuções automáticas temporárias de 1 min concluídas (~1,5 s); alteração fictícia detectada automaticamente (~36 s), novo `recent` criado e versão anterior preservada. Testes automatizados de backup: **46** aprovados (verificados localmente).

**Produção:** primeira execução manual em 08/12/2026 concluída em 263968 ms (`created=4 trashed=0`, 4 tiers); o Drive confirmou 4 arquivos privados, 17 abas e dimensões equivalentes à origem, locale `pt_BR` e fuso `America/Sao_Paulo`. **Não houve leitura célula a célula da produção.** Acionador instalado: exatamente 1, `backupHourly`, baseado no tempo, a cada 1 h, com notificação diária.

**Pendentes (não declarados aprovados):** primeira execução automática em produção; confirmação de que o acionador temporário de teste foi removido; restauração de produção em cópia separada. **Adiados pelo proprietário para pós-MVP:** rotação por excesso, falhas controladas e proteção contra edição em ambiente real — o comportamento está coberto só por testes sintéticos.

## 7. Manutenção, recuperação e riscos

- **Rotina:** confira **Execuções** e as notificações de falha; confirme que há exatamente 1 gatilho `backupHourly`. Não edite as descrições (marcadores) dos arquivos de backup: elas definem a rotação e não são assinadas.
- **Recuperação:** faça uma **nova cópia** do backup desejado, confira abas, fórmulas e valores e só então use a cópia; antes de qualquer substituição, crie `createCriticalSnapshot`.
- **Cotas:** a primeira execução em produção levou 4 min 24 s (263968 ms), perto do limite de execução do Apps Script; planilhas maiores podem estourá-lo. Monitore as cotas gratuitas e o espaço do Drive; execuções seguintes sem mudança são bem mais curtas.
- **Mesma conta:** os backups ficam na mesma conta Google da planilha e **não** protegem contra comprometimento da conta nem contra exclusão pelo proprietário; `setWarningOnly(true)` só avisa. Considere exportar periodicamente uma cópia para fora da conta (manual, fora do escopo do MVP).
- **Rotação por excesso:** só foi testada em simulação; até a validação real, acompanhe o número de cópias na pasta.
