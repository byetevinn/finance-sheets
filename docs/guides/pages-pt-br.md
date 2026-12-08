# GitHub Pages

Em um fork público, habilite GitHub Pages com origem GitHub Actions se o recurso estiver disponível gratuitamente. O workflow é acionado manualmente e publica apenas a `main` após seu CI. A aplicação usa base relativa e rotas com hash. Nenhuma planilha privada, token ou client secret deve ser incluído na build; a demonstração deve usar dados fictícios.

Para OAuth, cadastre no cliente Google a origem HTTPS correspondente ao endereço do fork, sem caminhos ou fragmentos. Consulte o guia de autorização Google. Para desfazer uma publicação, reverta o commit na `main` e execute o workflow de publicação aprovado; não faça force push. A disponibilidade e a publicação ainda devem ser verificadas no repositório de destino.

## Configuração única do login (variáveis públicas)

O build de publicação lê duas **variáveis do repositório** (Settings → Secrets and variables → Actions → **Variables**, não Secrets):

| Variável                   | Conteúdo                                                | Vira no build           |
| -------------------------- | ------------------------------------------------------- | ----------------------- |
| `FINANCE_GOOGLE_CLIENT_ID` | ID do cliente OAuth Web (`…apps.googleusercontent.com`) | `VITE_GOOGLE_CLIENT_ID` |
| `FINANCE_SPREADSHEET_ID`   | Somente o ID da planilha (sem URL)                      | `VITE_SPREADSHEET_ID`   |

- Ambos são **identificadores públicos**: ficam no bundle e qualquer pessoa pode lê-los. **Não são segredos.** Nunca publique client secret, API key, refresh token, token de serviço nem dados. Não use GitHub Secrets para dar ilusão de sigilo.
- Com as duas variáveis válidas, o aplicativo oferece **Entrar com Google** direto, em qualquer dispositivo, sem digitar nada. Sem variáveis (ou com valor inválido/parcial), publica-se apenas a demonstração fictícia.
- O escopo é `spreadsheets.readonly` (pode ler outras planilhas acessíveis à conta; o aplicativo consulta exclusivamente o ID configurado). O login Google não garante MFA a cada sessão. As rotas compartilham a origem `https://byetevinn.github.io`; não há isolamento por rota.
- O GitHub pode exibir os valores das variáveis no log do passo de build; por serem públicos, isso é aceito.
- Gate: configurar as variáveis somente após CI/segurança/E2E verdes; acionar a publicação uma única vez no SHA aprovado.
