# Autorização Google

Configure um projeto Google Cloud próprio, habilite a API Google Sheets e a tela de consentimento OAuth. Crie um cliente OAuth para aplicativo web e registre as origens JavaScript autorizadas correspondentes ao endereço de desenvolvimento ou GitHub Pages. Forneça o client ID em tempo de execução; não publique client secret. O escopo solicitado é somente `spreadsheets.readonly` e o acesso depende das permissões do arquivo no Google.

O app precisa carregar Google Identity Services antes de usar o adaptador. O token permanece apenas em memória; expiração, saída e respostas 401/403 devem limpar também o snapshot exibido pela interface. Não há armazenamento offline privado. O adaptador ainda precisa ser integrado à interface para assegurar essa limpeza.

A verificação em duas etapas (2SV) e passkeys são recursos da conta Google. O Google pode reutilizar uma sessão já autenticada; não há promessa de segundo fator novo a cada acesso. Os limites de consentimento, cotas e usuários de teste dependem da configuração do projeto Google. Nenhuma conta ou arquivo real foi acessado nesta implementação.

## Lembrar a conta e retomar a sessão (#60)

Sem backend, o app **não guarda token nem dados**. Opcionalmente lembra, neste navegador, apenas uma preferência (`localStorage`, chave `finance-sheets:account:v1`): que a conta deve ser lembrada e, se você informar, um e-mail usado como dica (`login_hint`). O e-mail **não é verificado** (o token do Google modelo token não identifica a conta); quem decide o acesso é o Google e a permissão da planilha. A preferência só é gravada depois de autorizar e ler a planilha com sucesso, nunca para conta sem acesso.

Ao recarregar com a conta lembrada, o app faz **uma** tentativa sem tela (`prompt: 'none'`). Se o Google ou o navegador exigir interação (popup bloqueado, sessão ausente, consentimento), aparece **Continuar com Google** (um clique) e **Usar outra conta**. Não há promessa de recuperação silenciosa nem de sessão de sete dias: a duração do token é curta e definida pelo Google; o que dura é só a preferência.

- **Trocar conta:** limpa dados e preferência antiga e abre o seletor do Google, sem revogar a conta anterior.
- **Esquecer conta:** remove só a preferência deste navegador; não encerra a sessão atual nem revoga a autorização.
- **Sair e limpar dados:** revoga a autorização do app neste navegador, limpa os dados, remove a dica e impede a reentrada automática (inclusive em outras abas abertas). Não encerra sua conta Google.
- **Dispositivo compartilhado:** use Sair ou Esquecer.

Decisão completa, limites e pendência de identificação verificada: [sessao-longa-decisao.md](security/sessao-longa-decisao.md).
