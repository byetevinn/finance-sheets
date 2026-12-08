# Homologação v2.1.0 (#60) — roteiro do proprietário

Sessão contínua sem backend. **Nada aqui foi comprovado contra o Google real**: os testes automatizados usam um mock explícito dos callbacks do GIS. Estes passos são feitos somente pelo proprietário, com a conta e a planilha dele, depois de uma publicação autorizada (ou em preview aprovado). Não envie e-mails, IDs, valores ou capturas com dados; relate apenas categorias e resultados.

_Short English summary:_ owner-only script to measure real Google behaviour (reload recovery, PWA reopen, accounts, expiry, logout, refresh, version). Report results as categories, never data.

## Pré-requisitos

- Origem OAuth autorizada já existente (a de produção). Nenhuma alteração de OAuth/escopo é necessária.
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
