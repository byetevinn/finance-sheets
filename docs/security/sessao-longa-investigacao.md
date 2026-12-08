# Investigação #60 — continuidade de sessão e atualização de dados

Relatório técnico preliminar (08/12/2026). **Não é decisão de arquitetura**: a decisão é do proprietário. Nenhum código de produção, POC integrada, backend, escopo OAuth ou credencial foi alterado ou criado. A issue #60 permanece aberta (v2.1.0, 5 SP preliminares, não contados no aceite).

> **Atualização (08/12/2026):** o proprietário aprovou a arquitetura sem backend; ver [sessao-longa-decisao.md](sessao-longa-decisao.md). Este relatório preserva o histórico da investigação.

_Short English summary:_ the access token is memory-only by design, so any reload or PWA reopen loses it. The Google token model issues no refresh token and has no documented long-session mode; a long session needs either repeated user-driven re-authorization (token model) or a minimal backend with the code flow and a protected refresh token (new infrastructure, owner decision). Options, risks and open decisions are listed below.

## 1. Causa confirmada

O token de acesso e o snapshot financeiro vivem apenas na memória da aba (`createGoogleAuth` em `src/auth/google-auth.ts`: variáveis de módulo `token`/`expiresAt`; `SessionController` em `src/shared/session/session-controller.ts`: `snapshot` no estado). Recarregar (F5), fechar e reabrir o navegador ou o PWA descarta o módulo e, portanto, o token. É o comportamento **projetado** (AGENTS.md: tokens somente em memória; sem armazenamento sensível nem cache offline), não um defeito de implementação.

## 2. Arquitetura atual (mapeada no código)

| Tema         | Estado atual                                                                                                                                                                     |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Modelo GIS   | Token model (`initTokenClient`, escopo único `spreadsheets.readonly`), `requestAccessToken()` disparado por clique no login.                                                     |
| Expiração    | `expires_in` da resposta agenda `expire()`; ao expirar, token e estado são limpos (`expired`) e o `SessionController` publica `signed-out` com `snapshot: null`.                 |
| Carregamento | `connect()` autoriza e chama `load()`; cada operação tem um `epoch`; respostas de épocas antigas são descartadas (proteção contra respostas atrasadas já existe).                |
| 401/403      | `failFrom` → fase `forbidden` e `invalidate()` limpa o token em memória; snapshot descartado.                                                                                    |
| Logout       | `signOut()` incrementa a época, limpa token/snapshot e chama `google.accounts.oauth2.revoke` no token atual (revoga a autorização do app para a conta).                          |
| Atualizar    | O controlador tem `reload()`, mas **não há botão Atualizar na interface**, nem indicador de última atualização, nem atualização ao retomar foco, nem polling.                    |
| PWA/SW       | `public/sw.js` guarda somente o shell público (GET same-origin sem `Authorization`); ignora Google APIs e respostas `no-store`/`private`. Nenhum dado privado ou token no cache. |

## 3. Conceitos a separar

- **Sessão da conta Google** (cookies do Google no navegador; 2SV/passkeys são do Google) ≠ **autorização do app para a planilha** (consentimento do escopo) ≠ **access token** (curto, em memória). Estar logado no Google não entrega um token; um token expirado não revoga o consentimento. O app não controla a sessão Google.
- Fatos das páginas oficiais lidas (`choose-authorization-model`, `use-token-model`, `js-reference`, `use-code-model`): o token model devolve apenas access token (sem refresh token) com vida curta (a documentação não informa um número); novo token exige `requestAccessToken()` por gesto do usuário; o code model exige backend, que troca o código por access e refresh token guardado no servidor; o Google recomenda o code model por ser "mais seguro" e o token model dispensa backend.

## 4. Opções

### A. Manter como está + melhorar a atualização (sem nova autenticação)

Adicionar botão **Atualizar** (reuso de `controller.reload()`), indicador de última atualização, loading/retry e atualização controlada ao retomar foco, apenas enquanto o token for válido; sem polling. **Não resolve F5/PWA**, mas elimina relogin nos refreshes internos. Custo R$0, risco baixo, sem mudança de segurança.

### B. Token model com reautorização assistida (sem backend)

Após F5/reabertura, oferecer um botão "Continuar" (gesto explícito) que chama `requestAccessToken` com `login_hint`/`prompt` adequados. A documentação lista `prompt: 'none'` ("não exibir telas de autenticação ou consentimento"), mas **não documenta as condições em que a obtenção silenciosa funciona** (cookies de terceiros, bloqueio de pop-up, Safari/iOS/PWA); portanto **não se pode prometer autorização silenciosa**. Ao atingir `popup_failed_to_open`/`popup_closed` o app deve cair para o fluxo interativo. A conta correta pode ser reforçada com `login_hint` — mas guardar o e-mail para isso é um dado pessoal persistente (decisão do proprietário; não implementar sem aprovação). Custo R$0; ganho real é "1–2 toques" em vez de fluxo completo, **não** sessão de 7 dias. Validação exige navegadores/contas reais (Chrome desktop, Android, Safari/iOS e PWA instalado).

### C. Backend mínimo com code flow (conceitual)

Backend com refresh token protegido no servidor, cookie de sessão `HttpOnly; Secure; SameSite` apropriado, proteção CSRF (no popup mode o cabeçalho `X-Requested-With`, verificado no servidor; `state` no redirect), expiração absoluta e por inatividade, endpoints de logout/revogação, isolamento por usuário. É a única forma documentada de obter sessão longa (7 dias ou mais), **mas** contraria a premissa atual (sem backend, sem custo, sem servidor), cria superfície de segurança (o servidor passa a guardar credencial capaz de ler a planilha financeira), obriga a tratar perda de aparelho (revogação remota, lista de sessões) e a escolher hospedagem. Custos e limites gratuitos de qualquer provedor **não foram verificados** (fora do escopo: nada foi provisionado) e devem ser conferidos em fonte oficial antes da decisão. Exige aprovação explícita, revisão de segurança e provavelmente revisão do épico #16 (contrato read-only e "sem servidor").

### Descartado

Qualquer persistência de access/refresh token em `localStorage`/`sessionStorage`/IndexedDB/Drive/Service Worker/cache; client secret no frontend; flag local de "logado" como prova de autorização; dados privados offline; polling constante.

## 5. Atualização de dados sem F5 (válido para A, B e C)

- Botão Atualizar (`aria-busy`, texto de estado, tratamento de erro com nova tentativa) e rótulo "Atualizado às HH:MM" no formato local; sem timer de fundo.
- Ao retomar foco/visibilidade, atualizar uma vez se passou um intervalo mínimo e o token ainda é válido (política a aprovar; limite de cota do Sheets deve ser respeitado).
- Manter `epoch` para descartar respostas atrasadas; durante a atualização, manter o snapshot anterior na tela (stale-while-revalidate) **somente em memória**; 401/403/expiração/logout continuam descartando o snapshot.
- Coordenação com #80 (a verificar na issue antes de implementar): evitar duas políticas de atualização concorrentes.

## 6. Matriz resumida

| Critério                   | A          | B                                                   | C                                                     |
| -------------------------- | ---------- | --------------------------------------------------- | ----------------------------------------------------- |
| Sobrevive a F5/PWA fechado | Não        | Reautoriza com 1–2 toques; silencioso não garantido | Sim, enquanto sessão do servidor válida               |
| Sessão ≥ 7 dias            | Não        | Não                                                 | Possível                                              |
| Custo/infra                | R$0        | R$0                                                 | Novo servidor (custo/limites a verificar)             |
| Superfície de segurança    | Inalterada | Inalterada                                          | Aumenta (refresh token no servidor, cookies, CSRF)    |
| Mudança de contrato        | Nenhuma    | Pequena (UX)                                        | Grande (backend, revisão do épico #16)                |
| Escopo OAuth               | Igual      | Igual                                               | Igual (readonly), mas exige client secret no servidor |

## 7. Recomendação (preliminar)

1. Entregar **A** primeiro (baixo risco, útil por si só). Pode ser uma sub-entrega independente da #60 após decisão do proprietário sobre a política de foco/intervalo.
2. Executar uma **POC curta de B com contas reais do proprietário** em Android/iOS/desktop/PWA para medir objetivamente o que `prompt`/`login_hint` entregam. Uma POC sintética não prova o comportamento do Google; por isso nenhuma foi construída.
3. Tratar **C** apenas se o proprietário aceitar explicitamente backend, custo e a revisão de segurança; neste caso, desenhar antes (ameaças, revogação, perda de aparelho) e só então implementar.

## 8. Decisões necessárias do proprietário

1. Aprovar a sub-entrega A (botão Atualizar, última atualização, retorno de foco)? Intervalo mínimo desejado?
2. Aceita executar a POC de B com conta e aparelhos reais (e guardar `login_hint`, um dado pessoal, se isso melhorar a experiência)?
3. Admite um backend mínimo (opção C), com custo/infraestrutura a avaliar, ou mantém "sem servidor" como regra do produto?
4. Política de sessão desejada: expiração absoluta (7 dias?) e por inatividade; comportamento em dispositivo compartilhado.

## 9. Plano e testes (se aprovado)

- A: testes unitários do controlador (época/atualização/stale), UI com fixtures sintéticas, E2E com GIS simulado (padrão já usado em `tests/e2e`).
- B: roteiro manual em dispositivos reais (resultados medidos, sem prints com dados) e testes sintéticos dos caminhos `popup_failed_to_open`/`popup_closed`.
- C: modelo de ameaças, testes de CSRF/expiração/revogação em ambiente isolado com dados sintéticos; aceite real do proprietário. Nada disso é iniciado agora.
