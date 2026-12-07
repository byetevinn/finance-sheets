# Instalação e atualização local

O MVP está em desenvolvimento. A demonstração usa dados fictícios; a conexão privada está integrada e aguarda homologação pelo proprietário. Não use dados financeiros reais para desenvolvimento ou testes.

Com Node.js 24 e pnpm 11.24, no clone do repositório execute:

```sh
pnpm install --frozen-lockfile
pnpm run ci
pnpm dev
```

Abra o endereço local informado pelo Vite. `pnpm run ci` executa formatação, lint, typecheck, testes e build. Para atualizar um fork, revise e incorpore as alterações desejadas, reinstale com lockfile congelado e repita o CI. Não armazene IDs privados, tokens ou credenciais no repositório.

O contrato e a fixture de 17 abas estão em [schema-google-sheets.md](../data/schema-google-sheets.md) e [template-sintetico.md](../data/template-sintetico.md). Consulte os guias de [autorização Google](../google-auth-pt-br.md), [Pages](pages-pt-br.md) e [PWA](pwa.md). O guia de backup está em preparação no PR #24. A demonstração foi publicada no GitHub Pages por acionamento manual. O Google gerencia a 2SV da conta; não há promessa de segundo fator novo por sessão.
