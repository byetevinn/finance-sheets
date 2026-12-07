# GitHub Pages

Em um fork público, habilite GitHub Pages com origem GitHub Actions se o recurso estiver disponível gratuitamente. O workflow publica apenas commits da `main` após o CI local do workflow. A aplicação usa base relativa e rotas com hash. Nenhuma planilha privada, token ou client secret deve ser incluído na build; a demonstração deve usar dados fictícios.

Para OAuth, cadastre no cliente Google a origem HTTPS correspondente ao endereço do fork, sem caminhos ou fragmentos. Consulte o guia de autorização Google. Para desfazer uma publicação, reverta o commit na `main` e aguarde uma nova execução do workflow; não faça force push. A disponibilidade e a publicação ainda devem ser verificadas no repositório de destino.
