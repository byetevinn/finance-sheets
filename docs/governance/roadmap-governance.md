# Governança do roadmap — Finance Sheets

Referência metodológica: repositório `byetevinn/byetevinn` (Engineering Analytics), regras verificadas em 08/12/2026. Implementação própria, sem copiar código de outro repositório. O roadmap mestre é #103; #16 é épico de edição. O histórico imutável de planejamento do MVP está em [mvp-v1.0.md](mvp-v1.0.md). A configuração de escopo está em [roadmap-config.json](roadmap-config.json) e seus arquivos de itens.

## Escopo, peso e estado

- 13 entregas / 54 SP aceitas no MVP; 33 entregas / 145 SP adicionais aprovadas para planejamento. #16 desdobrada em #104–#108 (25 SP, substituindo estimativa de 21). #103, #16, #77 e as sete ideias ficam fora do denominador. Não contar encerramentos Not planned/Duplicate como progresso.
- Escala Fibonacci 1/2/3/5/8/13; peso relativo, nunca horas/tokens. Mudança aprovada de escopo deve registrar motivo, data e delta na configuração. Reestimar antes da implementação se necessário.
- Milestones v2.0.0 a v3.3.0; 5–20 SP por lançamento. Sem prazos artificiais. Tipo nativo Task/Feature/Bug, assignee byetevinn, prioridade e domínio, SP, status e relações. Categorias planned, idea e maintenance não substituem status.
- Backlog → Todo → In progress → In review → Done; Done somente após aceite, merge e evidências. Not planned/Duplicate com justificativa; manter histórico. Gate de aceite em Relationships: sub_issues e dependencies/blocked_by. Permitir trabalho paralelo independente com fixtures; label needs:maintainer para decisão externa, com ação e motivo. Sem label blocked para dependência.
- Campos personalizados da conta retornaram vazio/403 e GitHub Projects requer read:project. Não ampliar permissões nem criar Projects. Fallback explícito: labels de prioridade/domínio/SP, bloco de governança no corpo e configuração versionada. Status e tipo são nativos.
- Usar IDs de banco (não números de issue) nos payloads REST de relacionamento. API 2026-03-10. Confirmar leitura após gravação. Não registrar segredos, IDs de produção ou dados reais.

## Ciclo de entrega

- Licenciamento #86 é gate antes de novas implementações; a licença MIT de v1.0.0 não pode ser revogada retroativamente. Nova licença só após transição efetiva, preservando notices e revisão de titularidade.
- #60 é P0, pode ser investigada em paralelo com melhorias imediatas. Não prometer persistência de sessão sem POC e aprovação. Nenhum backend, custo ou ampliação de permissão sem decisão do mantenedor.
- #60 (08/12/2026): arquitetura sem backend aprovada pelo proprietário e implementação autorizada (status In progress); permanece sem backend, custo ou ampliação de escopo. Publicação da v2.1.0 e contagem dos 5 SP somente após aceite explícito e homologação real (`docs/security/sessao-longa-decisao.md`).
- Definir missão, usar branch/PR por issue, assignee, CI local e remota, revisão e evidência. Refs para entregas parciais, Closes apenas quando aceite integral. Usar gh issue develop para PR de conclusão; não vincular PR histórico retrospectivamente.
- Integrar escopo seguro e homologado; versão patch para correção, minor para novas funcionalidades compatíveis, major para quebra de contrato ou marco de licença aprovado. Ajustar milestone se antecipar lançamento. Para release funcional: alinhar package.json e changelog, merge, disparar Pages manualmente somente com autorização, verificar HTTP e experiência, criar tag e release do commit publicado, fechar milestone. Docs apenas não requerem novo deploy. Se tag de docs incluir build anterior, explicitar os dois SHAs; não confundir tag com deploy.
- Patches de manutenção (ex.: v2.0.1, #116) usam milestone própria registrada em `maintenance` na configuração, issue sem SP e fora do denominador e dos 11 lançamentos planejados; a validação rejeita peso ou contagem nelas. O aceite funcional da entrega corrigida fica explícito no roadmap.
- Mobile first: 320–430px, tablet retrato/paisagem, desktop; temas, idioma, teclado/toque, acessibilidade e quatro modos de privacidade. PT-BR DD/MM/YYYY; EN YYYY-MM-DD por preferência ISO; meses e BRL localizados. Reutilizar design system e animação reduzida.

## Comandos

| Comando                               | Comportamento                                                                                                                                                                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm roadmap:validate`               | Offline: unicidade, Fibonacci, baseline, escopo, versões, ciclos, status/estado, gráficos e testes; executado na CI.                                                                                                                        |
| `pnpm roadmap:status`                 | Resumo offline de escopo, aceite e dependências.                                                                                                                                                                                            |
| `pnpm roadmap:sync`                   | Consulta GitHub via CLI; verifica tipo, milestone, parent, dependências, assignee, labels e status. Atualiza observações e artefatos locais; nenhuma mutação no GitHub. Falha em divergência de metadados ou issue aberta não classificada. |
| `node scripts/roadmap/cli.mjs render` | Regenera roadmap e SVGs localmente a partir da configuração aprovada.                                                                                                                                                                       |

Burnup/burndown partem de baseline observada, sem série retroativa ou prazo inventado. Uma observação nova é registrada quando escopo ou SP aceitos mudam. Não atualizar snapshots para simular progresso. Toda alteração de escopo/relações exige revisão do orquestrador e atualização versionada. O status pode evoluir pelo ciclo nativo; a sincronização não fecha issues.
