# GitHub Pages

Em um fork público, habilite GitHub Pages com origem GitHub Actions se o recurso estiver disponível gratuitamente. A publicação está desativada: o workflow preparado não executa o build nem o deploy. Sua habilitação depende da integração e validação das dependências. A aplicação usa base relativa e rotas com hash. Nenhuma planilha privada, token ou client secret deve ser incluído na build; a demonstração deve usar dados fictícios.

Para OAuth, cadastre no cliente Google a origem HTTPS correspondente ao endereço do fork, sem caminhos ou fragmentos. Consulte o guia de autorização Google. Após a futura habilitação, para desfazer uma publicação, reverta o commit na `main` e execute o workflow de publicação aprovado; não faça force push. A disponibilidade e a publicação ainda devem ser verificadas no repositório de destino.
