# GitHub Pages

Em um fork público, habilite GitHub Pages com origem GitHub Actions se o recurso estiver disponível gratuitamente. O workflow é acionado manualmente e publica apenas a `main` após seu CI. A aplicação usa base relativa e rotas com hash. Nenhuma planilha privada, token ou client secret deve ser incluído na build; a demonstração deve usar dados fictícios.

Para OAuth, cadastre no cliente Google a origem HTTPS correspondente ao endereço do fork, sem caminhos ou fragmentos. Consulte o guia de autorização Google. Para desfazer uma publicação, reverta o commit na `main` e execute o workflow de publicação aprovado; não faça force push. A disponibilidade e a publicação ainda devem ser verificadas no repositório de destino.

## Configuração única do login (identificadores públicos via Secrets para mascaramento)

O build de publicação lê dois **GitHub Actions Secrets** do repositório (Settings → Secrets and variables → Actions → **Secrets**) exclusivamente como transporte mascarado nos logs:

| Secret                     | Conteúdo                                                | Vira no build           |
| -------------------------- | ------------------------------------------------------- | ----------------------- |
| `FINANCE_GOOGLE_CLIENT_ID` | ID do cliente OAuth Web (`…apps.googleusercontent.com`) | `VITE_GOOGLE_CLIENT_ID` |
| `FINANCE_SPREADSHEET_ID`   | Somente o ID da planilha (sem URL)                      | `VITE_SPREADSHEET_ID`   |

- Ambos são **identificadores públicos**: ficam no bundle e qualquer pessoa pode lê-los. **Não são segredos reais.** O uso de GitHub Secrets serve apenas para mascaramento automático (`***`) nos logs do workflow, sem reescrever logs históricos anteriores. Variáveis antigas (`vars`) podem permanecer temporariamente para rollback. Nunca publique client secret, API key, refresh token, token de serviço nem dados.
- Com o par completo válido, o aplicativo oferece **Entrar com Google** direto, em qualquer dispositivo, sem digitar nada. Sem configuração (ou ambos vazios), publica-se apenas a demonstração fictícia; par parcial falha o build sem imprimir valores.
- O escopo é `spreadsheets.readonly` (pode ler outras planilhas acessíveis à conta; o aplicativo consulta exclusivamente o ID configurado). O login Google não garante MFA a cada sessão. As rotas compartilham a origem `https://byetevinn.github.io`; não há isolamento por rota.
- Gate: configurar os secrets somente após CI/segurança/E2E verdes; acionar a publicação uma única vez no SHA aprovado.
