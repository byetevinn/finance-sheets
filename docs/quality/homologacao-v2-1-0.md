# Homologação v2.1.0 (#60) — roteiro do proprietário

## Registro de aceite (08/12/2026)

O proprietário declarou ter homologado e que "está tudo funcionando" após o checklist básico de navegador, com os 6 itens marcados: interface de entrada automática, F5, reabertura, atualizar dados, navegação e sair. Isso é o aceite funcional integral da #60. **Não foram executados** e não são declarados: expiração longa do token (~1 h), múltiplas abas/contas com acesso negado, PWA instalado em Android/iOS, bloqueio de cookies de terceiros e medição `?bench=1`. Esses cenários seguem como risco conhecido; falhas serão tratadas por patches (política de aceite técnico em `AGENTS.md`). O roteiro abaixo permanece como referência opcional.

Sessão contínua sem backend. **Aceite parcial informado pelo proprietário:** login Google real e recuperação automática por F5 com a opção de lembrar marcada. Os demais cenários permanecem pendentes; os testes automatizados usam mock explícito dos callbacks do GIS. Estes passos são feitos somente pelo proprietário, com a conta e a planilha dele, depois de uma publicação autorizada (ou em preview aprovado). Não envie e-mails, IDs, valores ou capturas com dados; relate apenas categorias e resultados.

_Short English summary:_ owner-only script to measure real Google behaviour (reload recovery, PWA reopen, accounts, expiry, logout, refresh, version). Report results as categories, never data.

## Pré-requisitos

- Origens OAuth locais já autorizadas; os três escopos aprovados podem exigir novo consentimento.
- Um navegador desktop, o PWA instalado e (opcional) Android/iOS.

## Roteiro

| #   | Passo                                                                                                                                                    | Resultado esperado (anote o real)                                                                                                                              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Primeiro acesso: "Entrar com Google", começar desmarcado e marcar "Entrar automaticamente neste dispositivo" somente se desejar, escolher a conta.       | Seletor do Google; dados carregam; "Última atualização" com a hora.                                                                                            |
| 2   | F5.                                                                                                                                                      | (a) volta sem clique, ou (b) aparece "Continuar com Google". Registre qual e o navegador.                                                                      |
| 3   | Em (b): "Continuar com Google".                                                                                                                          | Preserva a preferência sem marcar novamente; desmarcar explicitamente remove a lembrança após sucesso. Dados só carregam após verificar a identidade lembrada. |
| 4   | Fechar e reabrir o navegador / o PWA instalado; repetir 2–3.                                                                                             | Idem; anote diferenças entre navegador e PWA, e Android/iOS se houver.                                                                                         |
| 5   | Aguardar a expiração do token (~1 h) com a aba aberta.                                                                                                   | Dados somem da tela; tentativa de retomada; se falhar, "Continuar com Google".                                                                                 |
| 6   | Voltar à aba depois de 5+ minutos.                                                                                                                       | Uma atualização automática; hora muda; sem várias consultas.                                                                                                   |
| 7   | "Atualizar dados" no cabeçalho.                                                                                                                          | Atualiza sem recarregar nem logar; ícone gira durante a consulta.                                                                                              |
| 8   | Desligar a rede e atualizar.                                                                                                                             | Aviso de falha; dados antigos rotulados com a hora da última atualização.                                                                                      |
| 9   | Usar outra conta no login e Conta → "Trocar conta" nas configurações; conferir escolha independente para lembrar a nova conta e testar conta sem acesso. | Seletor sem pré-seleção; sem acesso: mensagem de acesso negado, dados limpos, conta não lembrada.                                                              |
| 10  | Conta → "Esquecer conta neste dispositivo", depois F5.                                                                                                   | Sessão atual continua; após F5 pede entrar de novo, sem conta lembrada.                                                                                        |
| 11  | Conta → "Sair e limpar dados"; F5; abrir uma segunda aba antes de sair.                                                                                  | Sem reentrada automática; a segunda aba também sai.                                                                                                            |
| 12  | Modo de privacidade pessoal ligado na tela de login com conta lembrada.                                                                                  | O e-mail mascarado não aparece.                                                                                                                                |
| 13  | Conferir "Versão X.Y.Z" no rodapé da sidebar (desktop) e no menu "Mais" (celular); 320 px até desktop, claro/escuro.                                     | Igual à versão do build; sem sobreposição.                                                                                                                     |
| 14  | Em `chrome://settings` ou equivalente, conferir se o navegador bloqueia popups/cookies de terceiros e relacione ao passo 2.                              | Explica (a) vs (b).                                                                                                                                            |

## Como relatar

Para cada passo: ok / diferente, navegador + versão, PWA ou aba, e o que apareceu (categoria). Informe se a duração da "lembrança" (preferência) sobreviveu a 7 dias; isso **não** é a validade do token.

## Ambiente local e medição real

Os comandos reais identificam o build como candidato da v2.1.0, definida no roadmap para a #60; não alteram a versão estável do pacote. Com `base: ./`, use as URLs locais abaixo, sem prefixo do repositório.

O proprietário configura `.env.local` com `VITE_GOOGLE_CLIENT_ID` e `VITE_SPREADSHEET_ID`, sem compartilhar os valores. O arquivo é ignorado pelo Git. A presença foi confirmada pelo orquestrador, sem compartilhar valores. Não usar client secret.

- Desenvolvimento real: `pnpm homolog:real:dev`, em `http://localhost:5173`.
- Build preview real: `pnpm homolog:real:preview`, em `http://localhost:4173`.
- `pnpm homolog:preview` continua exclusivamente sintético. Os comandos reais escutam somente `127.0.0.1` com porta estrita; `localhost` no celular se refere ao próprio celular. Não abrir portas nem usar túneis.

Para medição opcional, abra a URL com `?bench=1` e consulte `__fsBench.report()` no console. São marcas e agregados em memória, sem telemetria; F5/reabertura descarta o histórico, então registre apenas tempos e categorias anonimizadas após cada tentativa. Faça 10 tentativas por cenário disponível: frio, quente, F5, reabertura do navegador e PWA; sessão Google ativa/inativa e múltiplas contas, desktop/mobile quando houver ambiente seguro. Registre mediana/P95 ou mínimo/máximo, cliques, sucessos e limitações. Marcas são tempos transcorridos desde o início da tentativa, não medições independentes de duração. `gisReady` em gesto indica que o GIS já estava pronto ao habilitar o botão; não mede o carregamento anterior. `ready` é o estado do controlador e `dashboardCommitted` registra o efeito React após o commit do dashboard, sem afirmar que o navegador pintou a tela. `clicks` conta apenas gestos observáveis no app; interações nas telas do Google devem ser registradas manualmente. `followsAttempt` liga o gesto ao fallback automático anterior na mesma página. A taxa sem cliques refere-se somente ao app. Não registre dados financeiros, identidade, tokens ou IDs. Nenhuma medição real foi executada nesta retomada.

## Tamanho do bundle

O build candidato sintético apresentou chunk JS de aproximadamente 889 kB minificado (265 kB gzip), acima do aviso de 500 kB do Vite. Inspeção do mapa de fontes aponta Recharts, React DOM e React Router entre os maiores componentes; tamanhos de código-fonte não equivalem à contribuição minificada. Carregamento por rota ou divisão de dependências são alternativas a avaliar com medições de navegação, cache e testes de regressão. Nenhuma otimização foi aplicada nesta rodada.
