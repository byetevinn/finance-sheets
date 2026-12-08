# Autorização Google

Configure o próprio projeto Google Cloud, habilite a API Google Sheets e registre as origens JavaScript necessárias no cliente OAuth web. Não publique client secret. O aplicativo solicita exatamente `openid`, `https://www.googleapis.com/auth/userinfo.email` e `https://www.googleapis.com/auth/spreadsheets.readonly`. O acesso também depende das permissões da planilha.

O token permanece em memória. Após autorização, o aplicativo consulta o UserInfo com o mesmo token e verifica `sub`, e-mail e `email_verified`. Ele só lembra uma identidade verificada depois da leitura bem-sucedida da planilha; a preferência mínima é opcional e não prova autorização. Uma dica antiga não verificada é migrada apenas após comparação. Uma divergência bloqueia a leitura e exige escolha explícita. Se a identidade estiver indisponível, o acesso interativo pode prosseguir após leitura válida, sem lembrar uma identidade não verificada; uma conta lembrada não é carregada sem verificação, mesmo após gesto; escolha outra conta ou esqueça a preferência.

Uma única tentativa automática pode ocorrer ao reabrir; em caso de falha, use **Continuar com Google** ou **Usar outra conta**. A recuperação silenciosa não é garantida. **Esquecer** remove a preferência; **Sair** limpa dados, revoga a autorização e impede reentrada automática. O Google controla a sessão da conta, passkeys e verificação em duas etapas. Tokens e dados financeiros não são armazenados offline.

A validação do Google real depende da homologação pelo proprietário; não há resultado real registrado nesta entrega. Consulte [o roteiro](quality/homologacao-v2-1-0.md).
