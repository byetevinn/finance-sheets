# Backup e recuperação

O script em `scripts/backup/Code.gs` é independente e ainda exige validação de ponta a ponta pelo proprietário em ambiente sintético antes do uso com dados reais. IDs ficam somente nas propriedades do projeto Apps Script, nunca no repositório.

## 1. Instalação no Apps Script (planilha sintética primeiro)

1. Crie uma pasta privada no Google Drive para armazenar apenas cópias de backup e copie seu ID.
2. Crie ou abra uma planilha **fictícia de teste** (ex.: gerada a partir do template sintético) e copie seu ID.
3. Acesse o Google Apps Script (`script.google.com`) com a conta proprietária e crie um projeto independente (_standalone_).
4. Substitua o conteúdo de `Code.gs` pelo código de `scripts/backup/Code.gs`.
5. Em **Configurações do projeto**:
   - Confira o fuso horário (`America/Sao_Paulo`, ou o fuso desejado para os cortes diário/semanal/mensal).
   - Em **Propriedades do script**, adicione:
     - `SOURCE_FILE_ID`: ID da planilha **fictícia** de teste.
     - `BACKUP_FOLDER_ID`: ID da pasta privada de backups.

## 2. Autorização inicial e execução de teste

1. Selecione a função `backupHourly` no editor e clique em **Executar** pela primeira vez.
2. Na tela de autorização do Google:
   - Confira a conta selecionada e revise as permissões solicitadas (acesso ao Google Drive e ao Google Sheets para ler a origem, criar cópias na pasta configurada, aplicar proteção de aviso e mover excessos gerenciados para a lixeira).
   - Confirme a autorização somente se os escopos corresponderem ao esperado.
3. Verifique se as cópias criadas na pasta contêm a marca `finance-sheets-backup-v1:` na descrição e proteção de aviso nas abas.
4. Execute `backupHourly` novamente sem alterar a planilha de teste e confirme a idempotência (nenhuma nova cópia `recent` criada quando a revisão não mudou).
5. Somente após validar com a planilha fictícia, execute `installHourlyTrigger` uma vez para criar o gatilho horário (a função evita duplicar gatilhos para `backupHourly`).
6. Para testar snapshots críticos manuais antes de mudanças estruturais, execute `createCriticalSnapshot` (cria cópia isolada sem rotação automática).

## 3. Política de retenção e limites

- **Retenção gerenciada**: até `4` cópias recentes (por hora, somente se houve alteração), `3` diárias, `2` semanais e `1` mensal (total máximo de 10 cópias normais), além de snapshots `critical` sem rotação automática.
- **Ordem segura**: uma cópia é validada (tipo Google Sheets, quantidade e nomes de abas, fórmulas e valores não calculados, e verificação de que a origem não mudou durante a cópia), protegida por aviso e marcada antes de qualquer rotação. Arquivos sem o marcador `finance-sheets-backup-v1:` ou com `sourceId` diferente são ignorados.
- **Limitação de imutabilidade**: a proteção aplicada (`setWarningOnly(true)`) reduz edições acidentais, mas **não é imutável** — o proprietário pode editar ou excluir qualquer backup.
- **Cotas e custos**: avalie cotas do Apps Script e armazenamento disponível do Google Drive antes de ativar o gatilho; interrompa imediatamente diante de erro ou custo inesperado. Permissões, formatação visual e resultados voláteis não são comparados na validação.

## 4. Recuperação controlada em cópia de teste

1. Localize na pasta de backups a cópia desejada (recente, diária, semanal, mensal ou crítica).
2. Crie uma **nova cópia** dessa cópia de segurança (não trabalhe diretamente sobre o arquivo de backup nem sobre a planilha original).
3. Na nova cópia de recuperação:
   - Confira a presença das 17 abas, fórmulas e valores esperados.
   - Para **recuperação seletiva**, copie apenas os registros ou abas verificados para uma cópia de trabalho, validando IDs e totais antes de qualquer alteração definitiva.
4. Antes de aplicar qualquer ajuste em outra planilha, gere um `createCriticalSnapshot` da origem atual. Nunca restaure diretamente sobre o original sem confirmação explícita e snapshot prévio.

## 5. Separação entre validação simulada e real

- **Validação simulada (concluída pelo agente)**: 8 testes automatizados em `scripts/tests/backup-script.test.ts` com mocks em memória cobrindo retenção 4/3/2/1, preservação de snapshots críticos, não rotação da origem ou arquivos não gerenciados, lock/idempotência e aborto de rotação em falhas de cópia, estrutura, valores ou alteração concorrente da origem.
- **Validação real (pendente pelo proprietário)**: instalação no projeto Apps Script, revisão da tela de autorização, execução em planilha fictícia no Drive, verificação de cotas/gatilho horário e exercício real de recuperação controlada em cópia de teste.
