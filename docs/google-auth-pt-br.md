# Autorização Google

Configure um projeto Google Cloud próprio, habilite a API Google Sheets e a tela de consentimento OAuth. Crie um cliente OAuth para aplicativo web e registre as origens JavaScript autorizadas correspondentes ao endereço de desenvolvimento ou GitHub Pages. Forneça o client ID em tempo de execução; não publique client secret. O escopo solicitado é somente `spreadsheets.readonly` e o acesso depende das permissões do arquivo no Google.

O app precisa carregar Google Identity Services antes de usar o adaptador. O token permanece apenas em memória; expiração, saída e respostas 401/403 devem limpar também o snapshot exibido pela interface. Não há armazenamento offline privado. O adaptador ainda precisa ser integrado à interface para assegurar essa limpeza.

A verificação em duas etapas (2SV) e passkeys são recursos da conta Google. O Google pode reutilizar uma sessão já autenticada; não há promessa de segundo fator novo a cada acesso. Os limites de consentimento, cotas e usuários de teste dependem da configuração do projeto Google. Nenhuma conta ou arquivo real foi acessado nesta implementação.
