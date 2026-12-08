# Homologação v2.1.0 (#60) — roteiro do proprietário

Sessão contínua sem backend. **Nada aqui foi comprovado contra o Google real**: os testes automatizados usam um mock explícito dos callbacks do GIS. Estes passos são feitos somente pelo proprietário, com a conta e a planilha dele, depois de uma publicação autorizada (ou em preview aprovado). Não envie e-mails, IDs, valores ou capturas com dados; relate apenas categorias e resultados.

_Short English summary:_ owner-only script to measure real Google behaviour (reload recovery, PWA reopen, accounts, expiry, logout, refresh, version). Report results as categories, never data.

## Pré-requisitos

- Origens OAuth locais já autorizadas; os três escopos aprovados podem exigir novo consentimento.
- Um navegador desktop, o PWA instalado e (opcional) Android/iOS.

## Roteiro

| #   | Passo                                                                                                                       | Resultado esperado (anote o real)                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1   | Primeiro acesso: "Entrar com Google", deixar "Lembrar" marcado, escolher a conta.                                           | Seletor do Google; dados carregam; "Última atualização" com a hora.                               |
| 2   | F5.                                                                                                                         | (a) volta sem clique, ou (b) aparece "Continuar com Google". Registre qual e o navegador.         |
| 3   | Em (b): "Continuar com Google".                                                                                             | Um clique, sem escolher conta; dados carregam.                                                    |
| 4   | Fechar e reabrir o navegador / o PWA instalado; repetir 2–3.                                                                | Idem; anote diferenças entre navegador e PWA, e Android/iOS se houver.                            |
| 5   | Aguardar a expiração do token (~1 h) com a aba aberta.                                                                      | Dados somem da tela; tentativa de retomada; se falhar, "Continuar com Google".                    |
| 6   | Voltar à aba depois de 5+ minutos.                                                                                          | Uma atualização automática; hora muda; sem várias consultas.                                      |
| 7   | "Atualizar dados" no cabeçalho.                                                                                             | Atualiza sem recarregar nem logar; ícone gira durante a consulta.                                 |
| 8   | Desligar a rede e atualizar.                                                                                                | Aviso de falha; dados antigos rotulados com a hora da última atualização.                         |
| 9   | Conta → "Trocar conta" e escolher outra conta Google (uma sem acesso à planilha).                                           | Seletor sem pré-seleção; sem acesso: mensagem de acesso negado, dados limpos, conta não lembrada. |
| 10  | Conta → "Esquecer conta neste dispositivo", depois F5.                                                                      | Sessão atual continua; após F5 pede entrar de novo, sem conta lembrada.                           |
| 11  | Conta → "Sair e limpar dados"; F5; abrir uma segunda aba antes de sair.                                                     | Sem reentrada automática; a segunda aba também sai.                                               |
| 12  | Modo de privacidade pessoal ligado na tela de login com conta lembrada.                                                     | O e-mail mascarado não aparece.                                                                   |
| 13  | Conferir "Versão X.Y.Z" no rodapé da sidebar (desktop) e no menu "Mais" (celular); 320 px até desktop, claro/escuro.        | Igual à versão do build; sem sobreposição.                                                        |
| 14  | Em `chrome://settings` ou equivalente, conferir se o navegador bloqueia popups/cookies de terceiros e relacione ao passo 2. | Explica (a) vs (b).                                                                               |

## Como relatar

Para cada passo: ok / diferente, navegador + versão, PWA ou aba, e o que apareceu (categoria). Informe se a duração da "lembrança" (preferência) sobreviveu a 7 dias; isso **não** é a validade do token.

## Ambiente local e medição real

O proprietário configura `.env.local` com `VITE_GOOGLE_CLIENT_ID` e `VITE_SPREADSHEET_ID`, sem compartilhar os valores. O arquivo é ignorado pelo Git. Nesta retomada ele está ausente. Não usar client secret.

- Desenvolvimento real: `pnpm homolog:real:dev`, em `http://localhost:5173`.
- Build preview real: `pnpm homolog:real:preview`, em `http://localhost:4173`.
- `pnpm homolog:preview` continua exclusivamente sintético. Os comandos reais escutam somente `127.0.0.1` com porta estrita; `localhost` no celular se refere ao próprio celular. Não abrir portas nem usar túneis.

Para medição opcional, abra a URL com `?bench=1` e consulte `__fsBench.report()` no console. São marcas e agregados em memória, sem telemetria; F5/reabertura descarta o histórico, então registre apenas tempos e categorias anonimizadas após cada tentativa. Faça 10 tentativas por cenário disponível: frio, quente, F5, reabertura do navegador e PWA; sessão Google ativa/inativa e múltiplas contas, desktop/mobile quando houver ambiente seguro. Registre mediana/P95 ou mínimo/máximo, cliques, sucessos e limitações. Marcas são tempos transcorridos desde o início da tentativa, não medições independentes de duração. Não registre dados financeiros, identidade, tokens ou IDs. Nenhuma medição real foi executada nesta retomada.
