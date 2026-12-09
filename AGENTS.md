# Engineering rules

- Work feature by feature, one scoped branch per issue; coordinate shared contracts before parallel implementation.
- Read the issue, dependencies and relevant skills before coding. Reuse generic skills only after review of licensing, confidentiality and project-specific references. Never copy private repository content into public commits without approval.
- Prefer modular TypeScript, pure domain rules, typed adapters and accessible reusable UI. Production files <=300 lines, test files <=400 lines; split by responsibility. EditorConfig and Prettier; lowercase documentation filenames (standard root files excepted). Naming, layers/imports and line limits follow [docs/architecture/organization.md](docs/architecture/organization.md) and are enforced by `pnpm check:structure` (part of `pnpm run ci`).
- Local CI is mandatory before PR: format check, lint, typecheck, unit/integration tests and build; E2E for critical flows. No merge with failing checks. PR must link issue, include checklist and evidence, and have maintainer assigned. Delete feature branches after merge. Never claim tests not run.
- Use synthetic fixtures exclusively. No production IDs, names, balances, credentials, personal photos, logs or backups in git, CI, public artifacts, demo, screenshots or issues. Narrow exception approved for the final Pages production build only: public OAuth client ID and configured spreadsheet ID supplied by the owner/orchestrator via deployment variables; these identifiers are public in the browser bundle, not secrets. No real values in source, PRs, agent prompts, test/CI artifacts or logs. No client secrets, tokens or financial data in any published build. Never connect a development agent to live data.
- MVP web is read-only. Use least-privilege Google authorization; private Sheets permissions are the data boundary, not a client-side login screen. No custom MFA promises: Google account 2SV is managed by Google and may reuse an authenticated session. Tokens in memory only; no sensitive service-worker cache or offline data by default.
- Google Sheets is source of truth. Use stable IDs, typed schema, centavo integer arithmetic, explicit unknown dates, receipt competence fallback, nonduplicated aggregates, validation and history. Provisional event balances never enter finalized totals. No automatic netting of unrelated obligations.
- Production changes: confirm exact canonical file ID, never write backups, snapshot before structural edits, preserve history, no hard deletion of financial records, verify after writes. Backups are not immutable against their owner; document the limitation.
- No paid services, new servers, custom MCP or scope expansion without approval. Respect free quotas and stop on unexpected costs. Use issue acceptance criteria and document blockers.

## Idioma e governança

- Issues, PRs, commits, comentários, roadmap, milestones e relatórios em português brasileiro. README e manuais públicos bilíngues; código e identificadores técnicos podem permanecer em inglês.
- Conventional Commits com descrição em português: feat, fix, docs, test, refactor, chore, ci, style, perf, build. Branch curta por feature.
- Usuário e orquestrador definem decisões de produto e arquitetura. Agentes executam tarefas prescritas, sem pesquisa exploratória, sem improvisar regras, sem acessar outros projetos ou dados reais. Verificações técnicas necessárias são permitidas.
- Missão autorizada pode abranger várias issues: continuar sem parar entre marcos. Reportar bloqueios reais e não contornar segurança. Merge somente sob autorização explícita do orquestrador, inclusive autorização condicional de uma missão, com revisão do diff, CI verde e dependências integradas. Squash com mensagem em português. GitHub remove branch remota após merge; atualizar/prune local, limpar apenas branches comprovadamente integradas e nunca apagar worktrees ativos.
- PR com responsável byetevinn, issue vinculada, resumo, checklist e evidências reais. Executar `pnpm run ci` (não `pnpm ci`).

## Critérios de entrega

- Usar `.github/ISSUE_TEMPLATE/feature.md`, `.github/ISSUE_TEMPLATE/bug.md` e `.github/pull_request_template.md` como padrões. Issues: contexto, escopo, fora de escopo, dependências, governança (Fibonacci, responsável, onda, domínio, prioridade), requisitos, critérios de aceite, cenários de teste, entregáveis e Definition of Done.
- PR: objetivo, assignee, issues, alterações, checklist específico, validações, segurança, governança, evidências, limitações e rollback. Marcar apenas o que foi comprovado. Usar Closes #N só se todos os critérios estiverem satisfeitos, Refs #N para entregas parciais. Atualizar o checklist da issue e status após comprovação, manter pendências explícitas.
- Evidências visuais somente com fixtures. Duplicação de produção ≤ 3% quando houver medição configurada; não declarar métrica não medida. Não manipular cobertura, testes ou métricas para passar CI.

## Política de aceite técnico (vigente desde 08/12/2026)

- Decisão permanente do proprietário: o aceite técnico é o padrão. Uma entrega pode ser integrada e publicada sem homologação manual rotineira quando os critérios verificáveis, a auditoria independente do diff, a CI local e os checks remotos do SHA efetivo, o E2E crítico sintético (sob demanda, conforme a política de testes) e a verificação do deploy comprovarem o aceite. O proprietário usa o aplicativo rotineiramente; falhas encontradas depois são corrigidas por patches, sem esconder bugs conhecidos.
- Aceite técnico não é homologação real: nunca rotular um como o outro nem declarar testes reais (Google, planilha, PWA, expiração longa, múltiplas abas, benchmark) que não foram executados. Registrar data, critério, evidência e riscos conhecidos na issue, no PR e na documentação.
- O proprietário só intervém em decisão material, evidência insuficiente, risco de perda de dados, privacidade ou permissões, mudança financeira não autorizada ou bloqueio real. Mudanças destrutivas, acesso a dados reais, ampliação OAuth/escrita e custos continuam exigindo aprovação explícita.
- Done exige aceite integral (técnico ou do proprietário), CI, merge e evidência. A política não dispensa CI, segurança, privacidade nem reconciliação.

## Organização estrutural e sincronização

- Seguir [organização do repositório e dos agentes](docs/architecture/organization.md): frontend feature-first, domínio domain-first, testes unitários próximos da feature/domínio e testes transversais isolados. Shared somente para reutilização efetiva. Não criar monorepo artificial no MVP.
- Vigente nesta missão v2.5.0: Claude é o único escritor do checkout principal, por transferência autorizada (09/12/2026); Codex está ocioso e não deve ser reativado. Não criar worktree nem outro agente; preservar sessões, branches e worktrees. Trabalhar em uma branch de feature por vez no próprio checkout, voltar à `main` limpa e executar `git pull --ff-only origin main` após cada merge e antes de cada tarefa. O worktree secundário `fs-12` foi removido com segurança; worktrees secundários só existem quando autorizados e necessários. Nunca editar a `main` diretamente (branch e PR sempre); sem reset, force push ou limpeza de alterações de terceiros.
- Histórico (superado pela regra vigente acima): Codex mantinha o checkout principal e usava worktrees isoladas. Sincronizar via fetch/prune e fast-forward antes de cada tarefa, antes do merge e depois de merges. Preservar alterações locais e worktrees ativas; sem reset destrutivo, force push ou limpeza de branches não integradas.
- Aplicar aos novos arquivos imediatamente; reorganização física de código existente somente em PR separado, sem interromper entregas em andamento.

## Vocabulários da planilha

- Enumerações do adaptador Sheets vivem por entidade em `src/data/sheets/vocabulary.ts`, usadas pela validação integral e pela parcial (paridade); nunca reutilizar a lista de uma entidade em outra. Detalhe em `docs/data/schema-google-sheets.md` (#159).

## Ambiente dev e indicador de versão

- A versão exibida segue o `package.json` efetivo via módulo virtual (HMR sem reinício ao editar ou trocar de branch); regra, limites e canal candidato em [docs/guides/dev-hmr.md](docs/guides/dev-hmr.md). Nunca testar nas portas 5173/4173 do proprietário nem copiar `.env*`.

## Política de testes eficientes

- Reutilizar testes existentes; durante o desenvolvimento, testar pontualmente a alteração. Executar `pnpm run ci` completo uma única vez no HEAD final de cada PR, repetindo somente se falhar ou houver alteração posterior.
- Aguardar a CI remota automática do PR; não disparar outra execução para o mesmo SHA. Sem watch/polling contínuo e sem servidores órfãos.
- Não duplicar testes unitários em E2E. E2E apenas para jornadas críticas: Chromium, 1 worker, sem matriz, até 4 fluxos consolidados, sob demanda no aceite da entrega, não a cada commit/PR. Medir e registrar a duração.
- Nunca remover testes válidos nem reduzir proteção para economizar tempo.
- Controles interativos/popovers novos ou modificados exigem regressão comportamental real (abrir, interagir, fechar, sem crash/`pageerror`); SSR isolado não prova interação e a idempotência de atualizações é verificada na camada compartilhada. Detalhe único em `.agents/skills/testing/SKILL.md`.

## Interação, iconografia e ajuda contextual

- Todo controle interativo habilitado (botões, links, filtros, selects, abas, cards/linhas clicáveis) deve ter cursor pointer quando fizer sentido; campos de texto mantêm cursor de texto, itens estáticos não simulam interação e controles desabilitados têm estado visual e cursor apropriados. Preservar foco visível e navegação por teclado.
- Usar uma biblioteca SVG única, Lucide React, com imports individuais, tamanhos e traços consistentes; ícones semânticos em navegação, ações, métricas, cards, eventos e categorias quando agregarem significado. Não usar emojis como substitutos de ícones de interface. Ícones decorativos aria-hidden; controles apenas com ícone têm nome acessível.
- Seletor de idioma com bandeira SVG local do Brasil e texto PT-BR; inglês com bandeira SVG local dos EUA e texto EN (inglês americano). Identificação por texto, não apenas bandeira; sem CDN ou requisições externas para bandeiras.
- Seletor de tema com SVG Sun, Moon e Monitor para claro, escuro e sistema, respectivamente, estado selecionado explícito, rótulos acessíveis e tooltip. Preservar preferência e contraste em ambos os temas.
- Interfaces autoexplicativas e divulgação progressiva: aplicar a [política de ajuda contextual](docs/governance/ajuda-contextual-ux.md), justificando cada ajuda pela necessidade funcional e mantendo informações essenciais visíveis. Reutilizar Tooltip/HelpTip existentes quando adequados, sem kit pesado.
- Validar ponteiro, teclado, foco, toque, contraste, temas, idiomas e consistência dos ícones em desktop/mobile; evidências com fixtures sintéticas. Regras válidas para todas as features presentes e futuras.

## Ciclo de vida dos PRs e limpeza de pendências

- PR em rascunho apenas enquanto houver implementação ativa ou dependência/critério pendente explicitamente identificado. Antes de abrir outro PR, conferir os próprios PRs abertos, respectivos checks, comentários, conflitos e dependências. Priorizar finalizar e integrar os que estiverem aptos; não acumular entregas prontas.
- Concluída uma entrega, atualizar descrição/checklists e evidências, retirar o modo draft (Ready for review), revisar o diff, corrigir findings, atualizar a base e executar CI final. Se os critérios da entrega, dependências e checks aplicáveis estiverem satisfeitos, fazer squash merge imediatamente sob a autorização condicional da missão, sem esperar nova aprovação rotineira. Não contornar proteções ou checks.
- Uma entrega parcial independente, segura e testada pode ser integrada com `Refs #N`, mantendo a issue aberta e o aceite pendente explícito; não usar `Closes #N` até cumprimento integral. Separar incrementos quando isso reduz bloqueios sem introduzir regressões, dados privados, publicação prematura ou fluxos incompletos expostos como funcionais. PRs empilhados devem ser integrados em ordem e revisados novamente contra a main, evitando duplicação de commits/diffs.
- PR bloqueado deve registrar responsável, motivo concreto, dependência, requisitos restantes e próxima ação; continuar trabalho independente e revisitar ao liberar a dependência. Não fechar/descartar trabalho válido só para reduzir o número de PRs. Ao fim de cada etapa e da missão, reconciliar todos os PRs próprios: integrar aptos, identificar ativos/bloqueados, encerrar apenas duplicados comprovados ou substituídos com vínculo e preservar trabalho não integrado.
- Após merge, confirmar remoção automática da branch remota, atualizar issue/checklist e roadmap, sincronizar main e limpar somente referências/worktrees próprias comprovadamente integradas e inativas. Codex confere a fila do repositório nos checkpoints; Claude confere a fila das features de frontend. Relatório final deve listar PRs restantes e motivo de cada um.

## Governança de issues e lançamentos

- Fonte de verdade do escopo: roadmap mestre #103, issues e configuração versionada em `docs/governance/roadmap-config.json` e arquivos de itens. Consultar `docs/roadmap.md` e `docs/governance/roadmap-governance.md` antes de executar.
- Toda entrega aprovada recebe tipo nativo Task/Feature/Bug, assignee byetevinn, milestone da versão, prioridade P0–P3, domínio e peso Fibonacci 1/2/3/5/8/13. Usar Relationships nativos (sub-issues e blocked_by), sem ciclos; `needs:maintainer` apenas para bloqueio externo, nunca label de status. `planned`, `idea` e `maintenance` são categorias, não estados. Sem GitHub Projects ou ampliação de escopos do CLI sem aprovação.
- Status nativo Backlog → Todo → In progress → In review → Done. Done somente com aceite integral, CI, merge e evidência; Not planned/Duplicate com motivo e vínculo, nunca contar como entrega. Épicos e ideias sem SP; somente entregas contadas. Reconciliar leitura após toda alteração de metadados; registrar mudanças de escopo com data, motivo e delta.
- Aplicar #86 antes de desenvolver novas funcionalidades; preservar MIT histórica da v1.0.0. #60 é P0: investigação em paralelo autorizável, decisão de segurança pelo mantenedor, sem prometer sessão longa antes de validação. Nenhuma ampliação OAuth/escrita sem aprovação; manter contrato read-only até revisão autorizada do épico #16.
- Releases pequenas e independentes: patch para correções, minor para evolução compatível, major para mudanças incompatíveis (v2.0.0 marco de licença aprovado). Não congelar melhorias seguras por uma versão grande; renumerar milestone e registrar escopo antes de antecipar entrega. Após aceite, ajustar package.json/changelog, CI, merge, publicar Pages via workflow_dispatch autorizado, verificar produção e criar tag/release do SHA correspondente. Docs apenas não exigem novo deploy. Não reescrever tags/releases.
- Mobile first desde 320px, tablet retrato/paisagem, desktop; claro/escuro/sistema, PT-BR/EN, teclado/toque, privacidade e acessibilidade. Datas numéricas PT-BR DD/MM/YYYY, EN YYYY-MM-DD (preferência ISO), meses localizados, BRL sem conversão. Reutilizar componentes Slate/Indigo, animações leves e prefers-reduced-motion.
- `pnpm roadmap:validate` (offline, na CI), `pnpm roadmap:status` (somente leitura), `pnpm roadmap:sync` (leitura explícita GitHub, atualiza apenas arquivos locais). Nunca executar automação de escrita remota nem inventar histórico/velocidade. PRs de governança com Refs #103; não fechar o épico antes de todas as entregas.
