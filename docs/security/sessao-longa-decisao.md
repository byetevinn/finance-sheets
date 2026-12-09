# Decisão arquitetural #60 — continuidade de sessão sem backend

Aprovada pelo proprietário em 08/12/2026. Complementa (não substitui) o relatório [sessao-longa-investigacao.md](sessao-longa-investigacao.md); o histórico da investigação é preservado.

_Short English summary:_ the owner approved the **no-backend** architecture for #60: remember the Google account hint on this device (non-credential), attempt a single controlled recovery on reload when the Google token model allows it, fall back to a one-click gesture ("Continue with Google"), explicit switch/forget/sign-out, in-app data refresh with a "last updated" indicator, and a build-derived version indicator. Tokens and financial data stay in memory only; no backend, no new OAuth client, no scope expansion. Real behaviour of Google (silent recovery, session length) is **not guaranteed** and must be measured by the owner.

> **Atualização de escopo, 08/12/2026:** o proprietário aprovou `openid` e `https://www.googleapis.com/auth/userinfo.email` além de `spreadsheets.readonly`, e a identificação via UserInfo com o mesmo token. As afirmações abaixo sobre escopo único, campo manual e decisão pendente são históricas e foram substituídas por essa autorização. O `sub` verificado e um rótulo mascarado podem ser lembrados após leitura bem-sucedida; a preferência não comprova autorização. A tentativa automática tem orçamento de 5 segundos até o token, seguido de verificação de identidade e leitura separadas. Homologação real continua pendente.

## 1. Decisões aprovadas

1. **Sem backend, sem novo OAuth client, sem custo, sem ampliar escopos.** Continua `spreadsheets.readonly` em token model. A opção C (code flow + refresh token no servidor) fica descartada para esta entrega.
2. **Lembrar conta neste dispositivo**: preferência mínima, não credencial, em `localStorage` com namespace próprio, com opção de esquecer. Gravada **somente depois** de autorização válida e leitura real da planilha com sucesso; nunca para conta rejeitada (401/403).
3. **Recuperação**: ao abrir/recarregar com preferência e sem logout explícito, **uma** tentativa controlada (`prompt: 'none'`, sem tela). Qualquer falha (popup bloqueado, `interaction_required`, `login_required`, `consent_required`, timeout, popup fechado) leva a fallback imediato: botão **Continuar com Google** (gesto do usuário) e **Usar outra conta**. Não se promete autorização silenciosa.
4. **Trocar / Esquecer / Sair** distintos e acessíveis (login, menu da conta, Configurações, menu "Mais" no mobile).
5. **Atualizar dados**: ação manual, indicador de última atualização bem-sucedida, retorno de foco/visibilidade após ≥ 5 min (uma atualização, sem polling), deduplicação, backoff e atualização atômica em memória.
6. **Indicador de versão** (requisito novo): fonte única `package.json` injetada no build; componente reutilizável (a #93 deve reaproveitá-lo).

## 2. Identidade da conta: limite e decisão pendente

Fatos (documentação oficial GIS lida em 08/12/2026): o `TokenResponse` do token model traz `access_token`, `expires_in`, `scope`, `prompt`, `token_type`, `hd` (domínio Workspace), `state` e campos de erro. **Não traz e-mail nem `sub`.** `login_hint` aceita e-mail ou `sub` do usuário-alvo. Identificar de forma verificável a conta efetivamente autorizada exigiria escopos adicionais de identidade (`openid`/`email`) e uma chamada de userinfo, o que **amplia o consentimento** e não é permitido sem aprovação.

Implementado agora (sem fingir verificação):

- O app **não deduz identidade** do `TokenResponse`, de `authuser`, de índice ou de conta ativa do Google.
- Há um campo **opcional** em que o próprio usuário informa o e-mail a usar como _dica_ (`login_hint`). É **não verificado**; serve apenas para facilitar a escolha da conta. A prova de acesso continua sendo a leitura real da planilha (autorização pelo Google + permissões da planilha).
- Sem dica, a preferência guarda apenas "lembrar" e o fallback usa `prompt: ''` (o Google decide) ou o seletor.
- O e-mail da dica é mascarado e, no modo de privacidade pessoal, oculto, inclusive na tela de login.

**Decisão pendente do proprietário (needs:maintainer):** adotar identificação verificada exige acrescentar `openid email` (escopos não sensíveis segundo a página de escopos; a classificação exata deve ser conferida no Console) ao pedido, alterando a tela de consentimento, e chamar o endpoint userinfo com o mesmo token. Riscos: novo consentimento para a conta, dado pessoal verificável em memória, e possível reconfiguração da tela de consentimento OAuth. Teste: conta autorizada vs. conta sem acesso à planilha. Até lá, o contrato permanece `spreadsheets.readonly`.

## 3. Política de sessão e de armazenamento

| Dado                                                                | Onde                                             | Observação                                                                       |
| ------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------- |
| Access token, snapshot, última atualização                          | Memória da aba                                   | Nunca em storage/cache/SW/URL/log.                                               |
| Preferência (`lembrar`, dica opcional, marcas `signedOut`/`noAuto`) | `localStorage` chave `finance-sheets:account:v1` | JSON validado; inválido/corrompido é descartado; storage bloqueado → só memória. |
| Tema/idioma                                                         | Já existente                                     | Inalterado.                                                                      |

- **Sair**: revoga o token atual (comportamento existente), limpa dados, remove a dica e grava marca `signedOut` (sem identidade) para impedir reentrada automática após recarregar. Outras abas abertas também saem (evento `storage`; nada de token/dados é transmitido).
- **Trocar conta**: cancela operações, invalida a geração, limpa token/dados/timers/erros e a preferência anterior, abre o seletor sem dica. Não revoga o consentimento da conta anterior.
- **Esquecer conta**: remove a preferência deste dispositivo; **não revoga** a autorização atual nem encerra a sessão em memória.
- **Revogar consentimento** (Sair) ≠ encerrar sessão Google: o app nunca encerra a sessão Google do navegador.
- **Expiração do token**: limpa dados, tenta uma recuperação controlada (se suportada e com aba visível) e, falhando, oferece reautorização.
- **401/403**: limpa dados e token, mensagem segura, alternativa "Trocar conta"; conta rejeitada nunca é guardada.
- **Dispositivo compartilhado**: usar Sair ou Esquecer; a dica é um dado pessoal em `localStorage` do navegador.

## 4. Limites reais (a medir pelo proprietário)

- O token model não emite refresh token; cada token dura pouco. A "sessão" de 7+ dias refere-se à **preferência** (dica) que reduz o login a um toque, **não** à validade do token.
- `prompt: 'none'` sem gesto pode ser bloqueado pelo navegador (popup), por bloqueio de cookies de terceiros, Safari/iOS/PWA ou ausência de sessão Google. O comportamento não é documentado como garantido.
- Mocks de teste provam a lógica do app, **não** o comportamento real do Google.

## 5. Atualização e versão

Política de foco: ≥ 5 min desde a última atualização bem-sucedida, aba visível, online, token válido; sem timer de fundo. Backoff após erro: 30 s, dobrando até 10 min (a ação manual sempre é permitida e deduplicada). Coordena com #80 sem antecipar resiliência ampla. A versão exibida é a de `package.json` no momento do build, nunca a última release remota.
