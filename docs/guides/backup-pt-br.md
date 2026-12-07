# Backup e recuperação

O script em `scripts/backup/Code.gs` é independente e ainda exige validação de ponta a ponta em ambiente sintético antes do uso. Não foi instalado pelo agente. No seu próprio projeto Apps Script, configure `SOURCE_FILE_ID` e `BACKUP_FOLDER_ID` em propriedades do script, escolha uma pasta privada e confira o fuso do projeto. IDs ficam somente nas propriedades do seu projeto, nunca no repositório. Revise as permissões Google solicitadas antes de autorizar.

Somente após validar com uma planilha fictícia, o proprietário pode executar `installHourlyTrigger` para criar um gatilho horário. Ele não duplica um gatilho já existente. `backupHourly` usa lock, mantém até quatro cópias recentes quando houve alteração, três diárias, duas semanais e uma mensal. `createCriticalSnapshot` cria uma cópia separada, sem rotação automática. As cópias normais gerenciadas excedentes vão para a lixeira somente depois de uma cópia ser validada; arquivos não marcados são ignorados.

As abas das cópias recebem proteção de aviso para reduzir edições acidentais. Isso não é imutabilidade: o proprietário pode alterar ou excluir qualquer backup. O script verifica tipo e nomes das abas e se a origem mudou durante a cópia; isso não garante integridade de cada célula. Avalie cotas e armazenamento disponíveis da sua conta antes de ativar o gatilho; pare diante de erro ou custo inesperado.

Para testar a recuperação, crie uma nova cópia da cópia de segurança, confira abas, fórmulas e valores fictícios e teste as consultas nela. Para recuperação seletiva, trabalhe nessa cópia e verifique os dados antes de qualquer alteração em outro arquivo. Nunca restaure diretamente sobre o original sem confirmação e snapshot apropriados. A recuperação real ainda não foi executada pelo agente.
