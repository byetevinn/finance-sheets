# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico](https://semver.org/lang/pt-BR/). / Format based on Keep a Changelog and Semantic Versioning.

## [2.7.0] — 2026-12-11

### Adicionado / Added

- **Central de Pessoas (#92, 5 SP):** lista pesquisável, detalhe por seções, cobertura indeterminada nunca zero e retorno por escopo de sessão/privacidade (corrige o finding F1: nome da busca não persiste ao ocultar a identificação). / Searchable People hub with sectioned detail, undetermined coverage never zero, and scope-stamped return (fixes F1).
- **Histórico individual copiável (#129, 3 SP) e resumo bilateral copiável (#149, 3 SP):** acordos, planos substituídos, progresso comprovado e líquido só com os dois lados provados; infraestrutura de cópia compartilhada em `shared/copy`. / Copyable individual history and bilateral summary; net only when both sides are proven; shared copy infrastructure.
- **Eventos e viagens (#91, 5 SP):** lista, quatro abas, Todos/Meus, rateio, filtros e vínculos com Pessoas, Receber e Pagar. / Events and trips: list, four tabs, All/Mine, split, filters and links.
- **Central de Configurações (#93, 3 SP):** seis abas com preferências compartilhadas. / Settings hub with six tabs and shared preferences.

### Validação e limites / Validation and limits

- Aceite técnico sintético (fixtures; E2E Chromium sintético). Não é homologação real: sem dados reais, sem Google real, sem alteração de OAuth/escrita. / Synthetic technical acceptance only; not real homologation.

## [2.6.0] — 2026-12-11

### Adicionado / Added

- **Isolamento granular e resiliência visual (#165, 5 SP):** defeitos em registro, campo, fórmula, ID duplicado ou vínculo isolam só o que é afetado; abas ficam "incompletas" e agregados dependentes ficam desconhecidos (nunca zero nem soma parcial); IDs duplicados excluem todas as ocorrências; diagnósticos com linha/coluna físicas comprovadas; cópia bloqueada com cobertura parcial; Error Boundaries por área. / Granular isolation by record, field, formula, duplicate ID and relationship; incomplete sheets make dependent aggregates unknown; physical row/column locations; unsafe copy blocked; per-area Error Boundaries.
- **Recuperação granular e consistência das atualizações (#167, 3 SP):** leitura parcial coerente substitui a anterior com sinalização; regressão de aba é rejeitada mantendo o último snapshot inteiro desatualizado e o diagnóstico sanitizado da tentativa separado; horário integral não renova em leitura parcial; autorização revalidada ao resolver. / Coherent partial reads replace the previous one with flags; sheet regressions are rejected keeping the last whole snapshot stale, with a separate sanitized diagnostic.
- **Central de diagnóstico e saúde (#166, 3 SP):** em Configurações (sem item na navegação), com saúde geral, atualidade, áreas, problemas com localização A1, impacto e ação, e aviso contextual com link; somente leitura. / Health center in Settings with overall health, freshness, areas and located problems; read-only.

### Corrigido / Fixed

- **Correção consolidada da auditoria do PR #172 (F01–F04):** registro preenchido sem ID é isolado e localizado (nunca ignorado); totais diários e mensais da agenda e a marca de parcial respeitam a dependência transitiva entre indicadores; valores calculados, estados, selos, filtros e subtotais de registros que dependem de registros isolados passam a "indeterminado" (sem recalcular fórmulas); o console deixa de registrar mensagem e pilha de erros capturados pelo React. / Filled rows without ID are isolated and located; agenda totals follow transitive indicator dependency; calculated values of records depending on isolated records become undetermined; React caught-error console output is sanitized.

- **F03-R1:** a Agenda mantém obrigações com cobertura incerta visíveis e indeterminadas, sem alerta de atraso ou quitação indevidos; recuperação sintética verificada. / Uncertain obligations remain visible and undetermined, without false overdue or settled states; synthetic recovery verified.

### Validação e limites / Validation and limits

- Aceite técnico sintético (fixtures e laboratório N0/N1; E2E Chromium sintético). Não é homologação real: sem dados reais, sem Google real, sem alteração de OAuth/escrita. Publicação autorizada pelo proprietário e condicionada aos gates de lançamento. / Synthetic technical acceptance only; not real homologation; owner-authorized release subject to release gates.
- Limites: valores de registros válidos vêm da planilha (não recalculados); o mapa de fontes de indicadores é conservador (`docs/data/resiliencia-modulos.md`); Error Boundary em DOM real verificado por injeção no navegador, sem dados reais.

## [2.5.0] — 2026-12-10

### Adicionado / Added

- **Contrato unificado e laboratório Sheets sintético (#161–#164, 16 SP):** contrato único e normalização segura de dados; sandbox estrutural com captura, comparação e reset seguro das colunas de entrada; gerador determinístico de cenários com oráculo independente em centavos e conciliação (`pnpm lab`); testes de contrato e paridade. Exportação de carga sintética validada contra as regras observadas da planilha. / Unified data contract and safe normalization; synthetic Sheets lab with structural capture/compare, safe input reset, deterministic scenario generator with independent cent-exact oracle and reconciliation, contract and parity tests; load export preflighted against observed sheet validation rules.

### Validação e limites / Validation and limits

- Aceite técnico N2 em planilha fictícia (cenário complete, seed 1; 721/721 entradas, zero erros de célula, conciliação sem discrepâncias) e N1 visual com fixtures. Não é homologação real: sem dados reais, sem nova sessão OAuth no navegador, sem alteração de OAuth/escrita; app somente leitura. / Technical N2 acceptance on a fictitious spreadsheet and fixture-based N1; not real homologation; read-only app, no OAuth or write changes.
- Publicação autorizada pelo proprietário em 10/12/2026. / Publication authorized by the owner on 2026-12-10.

## [2.4.3] — 2026-12-09

### Corrigido / Fixed

- **Competência de Pagamentos (#159):** aceita Competência da conta, preserva data real e mês de referência distintos e compartilha o vocabulário por entidade entre validadores integral e parcial. Valores desconhecidos continuam diagnosticados. / Entity-specific month-basis validation accepts the documented payment basis without changing financial calculations.
- **Desenvolvimento (#157):** versão efetiva via HMR, canal candidato explícito e regra permanente de atualização automática. / Effective app version via HMR and explicit candidate channel.

Aceite técnico sintético; não houve leitura da planilha real. / Synthetic technical acceptance; no access to the owner's spreadsheet.

## [2.4.2] — 2026-12-09

### Corrigido / Fixed

- **Estabilidade de seletores e popovers (#155):** elimina o loop de atualização React #185 ao abrir o período da evolução mensal; callbacks estáveis por referência, posicionamento idempotente e remedição quando o conteúdo muda, com limpeza dos observadores. / Fixes the shared floating-control update loop and dynamic placement.
- Regressões comportamentais em Chromium para período personalizado, busca, teclado e fechamento; exceções não tratadas reprovam as quatro jornadas críticas. / Browser regressions and uncaught-error checks in all four critical journeys.

Aceite técnico com dados sintéticos; foco inicial preexistente de controles ocultos permanece fora deste patch. / Technical acceptance with synthetic data; existing initial-focus limitation remains out of scope.

## [2.4.1] — 2026-12-09

### Alterado / Changed

- **Fundação de engenharia (#150):** convenções de nomenclatura, camadas, entradas públicas, limites de 300/400 linhas e exceções explícitas documentadas; reorganização de módulos e estilos sem mudança funcional. / Documented naming, layering, public entries, line limits and explicit exceptions; reorganized modules and styles without functional changes.
- Gates automatizados de nomenclatura, tamanho, imports e ciclos de runtime integrados à CI existente, com análise por AST, resolução TypeScript e caminhos locais Vite; regressões dos casos legítimos e proibidos. / Automated structural checks in the existing CI, including TypeScript and Vite local resolution.
- Catálogo de manutenção reconciliado; sem SP adicionais. / Maintenance catalog reconciled; no additional story points.

### Validação e limites / Validation and limits

- Aceite técnico N0 após auditoria independente e correções F1–F4, inclusive a resolução absoluta do Vite. Nenhuma mudança de cálculo, interface, esquema, OAuth, escrita ou infraestrutura. / Technical acceptance after independent audit; no changes to financial calculations, UI, schema, OAuth, writes or infrastructure.
- Análise estática com limites documentados; ciclos envolvendo tipos informativos; homologação real Android/PWA (#140) continua independente e pendente. / Documented static-analysis limits; real Android/PWA acceptance remains pending.

## Detalhamento de desenvolvimento da v2.4.0 / v2.4.0 development notes

### Adicionado / Added

- **Evolução mensal interativa** (#62): linha como padrão, barras e área alternativas; séries Previsto, Recebido, Em aberto e Pago no mês selecionáveis (ao menos uma); períodos 3/6/12 meses e Tudo, mais **intervalo personalizado mensal** (mês inicial e final, fim nunca antes do início, anterior/próximo e "Hoje" mantêm a duração; intervalo sem registros avisa); destaque do mês selecionado e do atual, clique/toque seleciona o mês com registros; tooltip nos tokens do tema com meses completos e eixo abreviado localizado. Meses sem registros são lacunas (nunca zero), nada é interpolado ou acumulado; previsto/pendente tracejados e realizado contínuo. Só o tipo de gráfico é lembrado (preferência visual não sensível); com valores ocultos o gráfico e os controles nem são criados. Sem alteração de cálculo. / Interactive monthly evolution: line default, bars and area, selectable series, period navigation, gaps instead of zeros. **Acabamento final:** controles compactos em uma linha (tipo por ícone, menu único de período com presets e intervalo personalizado, setas com intervalo localizado sem repetir o ano, "Hoje" só quando o mês atual está fora da janela, legenda clicável compacta); padrão linha, 6 meses, previsto + recebido; gráfico e tabela como modos do mesmo card e recorte, com as quatro séries na tabela.
- **Agenda local** (#63): módulo independente com **calendário** (padrão quando o conteúdo é largo, ~70% da largura com o detalhe só do dia selecionado a ~30%) e **lista cronológica** (padrão no celular/estreito), alternáveis; cabeçalho compacto (mês, anterior/Hoje/próximo) e filtros sob demanda; células com número do dia, saldo aberto a receber e a pagar separados e contagem dos demais itens (marcadores com quantidade em células estreitas), legenda semântica, hoje e seleção distintos. Navegação por teclado na grade (setas inclusive entre meses, Home/End, PageUp/PageDown, Enter/Espaço) e dias vazios selecionáveis. Só datas existentes: sem prazo em bloco próprio; atraso só com data confirmada; parcela quitada distinta de recebimento/pagamento realizado; planos de estado não reconhecido, versões concorrentes, duplicidade ou divergência do saldo são listados como **indeterminados**, fora dos totais e sinalizados, sem valor ou data inventados; nomes acessíveis sem valores. Sem Google Calendar, recorrência ou projeção. / Independent local agenda: calendar-first wide layout, list view, keyboard grid, uncertain plans flagged outside totals. **Acabamento final:** células com dimensões fixas e uniformes em todas as semanas (≈104 px no desktop largo, 56 px no celular; slots fixos para receber, pagar e marcadores específicos de realizado, quitado, evento e indeterminado), seleção e hoje sem alterar dimensões, e painel do dia com altura limitada e rolagem independente.
- **Recebíveis e A pagar com experiência compartilhada** (#90): busca local sobre a projeção de privacidade (sem persistência), filtros alinhados com `Select`, avançados recolhíveis (categoria, grupo, origem e faixa de saldo; saldo desconhecido nunca entra na faixa), ordenação (maior saldo, vencimento com "sem data" por último, nome, recência), agrupamento por pessoa/grupo/situação (A pagar: credor/situação/origem) com contagem e saldo informativo sem dupla soma, lista compacta ou detalhada, detalhe em coluna lateral (≥1024 px) ou folha em tela cheia no celular (Esc, foco devolvido), cópia de pendências (#128) no cabeçalho do grupo por pessoa, estados vazios distintos (nada registrado, tudo quitado, filtro sem resultado) e aviso quando os totais são de um recorte. Refinamento: barra compacta (busca ≈400 px, filtro rápido de situação, painéis "Filtros" e "Visualização" em popover no desktop e folha no celular com foco/Esc, chips removíveis e limpar), padrão compacto com colunas alinhadas e linhas responsivas, grupos recolhíveis sem repetir o saldo do grupo por linha (fica no detalhe) e, com valores ocultos, sem faixa de saldo nem ordenação por saldo. Sem novos campos, cálculo ou escrita. / Shared list experience: local search, advanced filters, sort, grouping, compact/detailed rows and responsive detail panel. **Acabamento final:** com valores ocultos a faixa monetária e a ordenação por saldo são neutralizadas de imediato (estado digitado é descartado, sem restaurar invisíveis; chips, contagens e resultados coerentes); detalhes de dívida e de conta simplificados (saldo, total/recebido, parcelas atuais em lista sem rolagem horizontal) com versões, acordos e histórico sob demanda.
- **Dashboard integrado** (#89): saldos atuais com saldo líquido em destaque, separados do resultado do período; **central de atenção** (recebimentos e contas em atraso, vencimentos em 7 dias, sem prazo, acertos pendentes) com populações disjuntas, atraso só com data confirmada e valor informativo; indicadores e linhas com drill-down real (botões só quando há destino) que abre Recebíveis/A pagar/Agenda/Eventos já filtrados, com contagem igual à da lista; ajuda sob demanda de cálculo e competência junto aos indicadores; gráfico #62, próximos vencimentos (#63), tabela mensal recolhível, resumo por pessoa com atalhos e eventos provisórios separados. Sem novos campos, regras de cálculo, escrita ou OAuth. / Integrated dashboard: current balances vs period result, attention center, real drill-down, upcoming due dates, collapsible monthly table. **Correção F1:** os alvos "próximos 7 dias" e "acertos pendentes" agora levam o recorte exato (intervalo local inclusivo, que pode cruzar mês/ano, pessoa e só obrigações em aberto; acertos por status e pessoa) para a Agenda e para Eventos, onde ele aparece como recorte visível e removível, sem persistência nem busca extra. Contagens indicam a unidade (dívidas, contas, parcelas/contas, eventos) sem somar unidades diferentes; planos indeterminados ficam fora da contagem e são sinalizados à parte; módulo com dados indisponíveis não gera linha nem link. **Acabamento final:** a referência dos próximos 7 dias no caminho real passou a ser a data local completa (antes, sem injeção, usava o dia 1 do mês); mês e injeção explícita nos testes preservados.

## [2.4.0] — 2026-12-09

### Adicionado / Added

- **Evolução financeira** (#62): gráficos de linha, barras e área, seleção de séries e período mensal, intervalo personalizado e tabela alternativa com o mesmo recorte. / Interactive monthly charts and matching table.
- **Agenda financeira** (#63): calendário uniforme, lista cronológica, painel do dia selecionado, filtros e navegação por teclado, com distinção entre obrigações e movimentos realizados. / Accessible financial calendar and agenda.
- **Recebíveis e A pagar** (#90): listas compactas e detalhadas, busca, filtros sob demanda, ordenação, agrupamentos recolhíveis e detalhes simplificados. / Compact financial lists and contextual details.
- **Dashboard executivo** (#89): posição atual, resultado mensal, central de atenção, próximos vencimentos pela data local e navegação com recortes coerentes. / Executive dashboard with contextual drill-down.

### Corrigido / Fixed

- Tratamento conservador de planos indeterminados, estados dos filtros monetários sob privacidade e consistência entre agenda e dashboard. / Conservative plan handling, privacy-safe filters and dashboard consistency.
- Regularização dos limites de arquivos e do ciclo de imports da agenda, sem alteração de comportamento. / File-size and import-cycle cleanup.

### Limites / Limits

- Sem novas permissões, escrita, esquema ou serviços. A integração bilateral por pessoa permanece planejada para v2.5.0. A homologação real Android/PWA da #140 continua independente e pendente. / No new permissions, writes, schema or services; bilateral balances are planned for v2.5.0; real Android/PWA acceptance remains pending.

## [2.3.0] — 2026-12-09

Aceite técnico das funcionalidades; publicação autorizada pelo proprietário antes da homologação real da manutenção #140, que permanece aberta até N2 no Chrome Android/PWA. / Technical acceptance of features; owner authorized publication before real Android/PWA acceptance of #140, which remains open.

### Corrigido / Fixed

- **Recuperação de sessão (#140, manutenção, 0 SP):** remove o bloqueio legado de tentativas automáticas (preferência migrada), distingue falha de abertura do pop-up de outras falhas e oferece nova tentativa explícita com orientação por origem. "Trocar conta" durante uma autorização ou leitura em andamento agora substitui explicitamente a tentativa anterior (callbacks tardios descartados por época, sem autorizações concorrentes, sem revogar a conta anterior) em vez de ser ignorada; o `connect` geral continua deduplicado. Validação real em Chrome Android/PWA pelo proprietário pendente (N2); o navegador pode exigir interação. / Legacy recovery block migrated; popup failures get origin-specific guidance and an explicit retry; switching account during an in-flight authorization/load now replaces it safely. Real Android/PWA validation pending.

### Adicionado / Added

- **Fundação visual Slate/Indigo** (#61): camadas de superfície, bordas sutis, sombras discretas, hover escuro sem branco, estados pointer/foco/hover/active/selected/disabled com check, `MetricCard` com ícone semântico e valor dominante, estados vazio/erro com ícone, `HelpPopover` (Escape com retorno de foco, clique fora, um aberto por vez) e testes de contraste dos tokens. Sem alteração de cálculo, schema ou OAuth. / Shared visual foundation; see `docs/guides/design-system.md`.
- **Localização de datas, meses e números** (#94): formatadores centrais (`format-locale`), PT-BR `DD/MM/YYYY` e EN `YYYY-MM-DD`, meses completos/abreviados sem `YYYY-MM` cru (eixo e tooltip do gráfico, tabelas de recebimentos/pagamentos), fuso explícito para instantes, sem deslocar datas. / Shared localized formatters.
- **Navegação e busca** (#88): sidebar recolhível (trilho de ícones em tablet), busca global local sobre a projeção de privacidade (Ctrl/Cmd+K), filtros com limpar/pesquisa local e estados vazios. Sem persistência de consulta, sem novas requisições. / Collapsible sidebar, local privacy-projected global search, filter clear/search.
- **Cópia inteligente** (#128): atalho fixo "Pendências deste mês", presets invariantes, personalização (resumido/detalhado, por dívida/mês/situação, vencimento, progresso comprovado, emojis), prévia fiel ao WhatsApp com texto original, copiar no rodapé; preferências opcionais só de apresentação; bloqueios de privacidade, indeterminação e dados desatualizados preservados. / Smart copy with fixed monthly shortcut and proven-plan progress.
- **Animações discretas** (#64): fade de 160 ms em KPIs e listas filtradas e barras do gráfico só em mudança efetiva e, na complementação F1, count-up de KPIs apenas apresentacional (valor final exato e acessível, overlay `aria-hidden`), fade do conteúdo de detalhes, feedback de seleção e esqueleto de carregamento (sem animação na montagem, desligadas com movimento reduzido ou valores ocultos); gráfico memoizado (troca de mês ~2× mais rápida em CPU 6×). / Discreet motion on real changes only.
- **Refinamento visual e shell (#61, #88; revisão aprovada de 08/12/2026):** foco único dentro do raio dos controles (sem contorno duplicado nem corte), campo da busca Ctrl/Cmd+K integrado à borda arredondada do diálogo, variantes de card (principal, financeira, atenção, informativa, interativa, conteúdo). Header enxuto (buscar, sincronizar, menu da conta); o menu da conta, também no mobile, reúne identificação verificada, duas chaves de privacidade independentes com atalhos Alt+Shift+V / Alt+Shift+P e sinalização ativa no avatar, tema, idioma, Configurações, Atalhos de teclado e sair; a sidebar e a barra inferior só têm módulos financeiros. Horário da atualização sob demanda (tooltip e nome acessível); alertas de falha continuam visíveis. Select customizado compartilhado, com pesquisa integrada nas listas longas, alinhado aos demais. E-mail completo só da identidade verificada da sessão, em memória, limpo ao sair/trocar/expirar e oculto no modo de identificação oculta; nenhum e-mail integral é gravado. / Header slimmed to search, sync and account menu (identity, two independent privacy switches with shortcuts, theme, language, settings, session actions); card variants; inset focus; integrated searchable selects; verified e-mail kept in memory only.
- **Central de atalhos de teclado** (#139): página pesquisável com registro único de atalhos (fonte também dos atalhos globais de busca e privacidade), rótulos por plataforma, rota e entrada em Configurações; ver `docs/guides/keyboard-shortcuts.md`. / Searchable keyboard-shortcut hub with a single registry.
- **Busca no cabeçalho responsiva:** campo ampliado e alinhado em larguras intermediárias (inclui 400 px); atalho Ctrl/Cmd+K inalterado. / Responsive header search; Ctrl/Cmd+K unchanged.
- **Configurações:** trocar e esquecer conta, com explicações; saída e preferências rápidas permanecem no perfil. Acesso destacado à central de atalhos, com largura útil integral e grupos responsivos. / Account switch and forget in Settings; sign-out and quick preferences in the account menu; prominent shortcut hub entry and responsive full-width layout.
- Diagnóstico de troca Eventos → Receber → Pagar: sem requisições e sem refetch; a única regressão medida (transições de cor) foi removida. / Route-switch diagnosis: no requests; the only measured regression was removed.

## [2.2.0] — 2026-12-08

Estabilidade estrutural (#79, #80, #81). **Aceite técnico**, não homologação real: nenhum teste real com Google ou a planilha do proprietário foi executado. Technical acceptance, not real homologation.

### Adicionado / Added

- **Contrato de cabeçalhos e versão do esquema** (#79): colunas por nome, reordenadas, com aliases e colunas extras toleradas; versão desconhecida, cabeçalho obrigatório ausente ou duplicado bloqueiam a tabela com diagnóstico sanitizado. / Header contract and schema version.
- **Leitura por dimensões reais e limites** (#81): sem o teto fixo de 1.500 linhas; limites de grade, células e bytes; releitura de metadados contra mudança durante a leitura. / Dimension-based reads with limits.
- **Resiliência por módulo e diagnóstico** (#80): uma aba inválida bloqueia apenas os módulos dependentes (nunca totais parciais ou falso zero), com categorias de falha em Configurações. / Per-module resilience and sanitized diagnostics.
- Em atualização com snapshot parcial, o snapshot anterior permanece somente em memória com aviso; a **cópia de resumo é bloqueada** enquanto a última atualização falhou. / Copy blocked while the last refresh failed.

### Limites / Limits

- A releitura de metadados não é transação contra edição simultânea; tabela auxiliar sem marcadores exclusivos é indistinguível do cabeçalho principal; diagnósticos especiais históricos/acertos são omitidos em falhas parciais. / Known limits; see `docs/data/`.

## [2.1.0] — 2026-12-08

Continuidade de sessão (#60). Aceite funcional do proprietário (6/6 verificações básicas de navegador) e aceite técnico; expiração longa, múltiplas abas, PWA e benchmark real não foram executados. Owner functional acceptance (6/6 basic browser checks); long expiry, multi-tab, PWA and benchmarks not run.

### Política / Policy

- Aceite técnico como padrão para entregas, sem homologação manual rotineira; não equivale a homologação real. / Technical acceptance is the default; it is not real homologation.

### Adicionado / Added

- **Conta lembrada neste dispositivo** (sem backend): preferência mínima, não credencial, com opt-out, esquecer e dica de e-mail opcional e não verificada; gravada só após autorização e leitura real da planilha. / Remembered account preference (no token, no data).
- **Recuperação controlada ao recarregar:** uma tentativa `prompt: 'none'` e fallback imediato por gesto ("Continuar com Google", "Usar outra conta"); sem promessa de sessão silenciosa. / One controlled recovery attempt with immediate gesture fallback.
- **Trocar conta, esquecer conta e sair** distintos; logout propaga para outras abas sem transmitir token ou dados; callbacks tardios descartados. / Switch, forget and sign out; cross-tab logout.
- **Atualizar dados:** ação no cabeçalho, "Última atualização", atualização ao voltar ao foco após 5 min (sem polling), deduplicação e backoff; atualização atômica em memória. / Refresh action, last-updated indicator, focus refresh.
- **Indicador de versão** (rodapé da sidebar; menu "Mais" no mobile), fonte única `package.json`. / Version indicator.

### Limites / Limits

- Identificação verificada da conta (`openid email`) é decisão pendente do proprietário; não implementada. / Verified account identity is pending an owner decision.
- Comportamento real do Google (recuperação sem gesto, duração) depende de navegador/PWA e não foi medido além do checklist básico (`docs/quality/homologacao-v2-1-0.md`). / Real Google behaviour was not measured beyond the basic checklist.

## [2.0.2] — 2026-12-08

Patch de manutenção da cópia de resumo de débitos (#120, relacionada a #95 e #116). Maintenance patch to the debt summary copy.

### Corrigido / Fixed

- **Vocabulário real da planilha:** a cópia de débitos bloqueava obrigações válidas por rótulos em português. Passam a ser aceitos "Vencimento confirmado"+"Exata" (confirmada), "Previsão aproximada"+"Aproximada" (estimativa) e "Mínimo mensal flexível"+"Somente mês" (compromisso por competência); combinações contraditórias ou desconhecidas continuam isolando a obrigação. / Real sheet labels are now recognised.
- **Mínimo mensal flexível:** seção e subtotal próprios por mês, sem dia de vencimento (o último dia é só corte técnico), nunca atraso; total combinado nomeia os componentes. / Monthly commitments get their own per-month section and subtotal; never overdue.

### Homologação e ressalvas / Homologation and caveats

- Testes automatizados usam apenas fixtures sintéticas. **A conferência real do proprietário em produção é pendente** após a publicação; #116 e #120 permanecem abertas (In review). / Only synthetic fixtures were tested; the owner's real check is pending.
- Rótulos fora dos observados continuam bloqueando a cópia por segurança. / Other labels still block copy.
- **Rollback:** re-publicar o SHA anterior `07b3fe55e5bcf66f60d848bf9a91f8d1ec995f35` (v2.0.1) pelo workflow Pages; tags não são reescritas.

## [2.0.1] — 2026-12-08

Correção da cópia de resumo de débitos introduzida na 2.0.0 (#116, relacionada à #95). Fix to the debt summary copy introduced in 2.0.0.

### Corrigido / Fixed

- **Período estrito:** "Este mês", mês específico e "Próximos meses" mostram só a competência escolhida; atrasos anteriores, sem prazo e datas aproximadas antigas ficam em "outras pendências" opcionais (desmarcadas), com total combinado rotulado; datas aproximadas da competência em subtotal estimado separado. / Strict period; optional, unchecked "other pending items"; separate estimated subtotal.
- **Estado vazio:** dados desconhecidos ou inconsistentes nunca mais aparecem como "nenhum saldo"; exibem saldo indeterminado e bloqueiam a cópia. / Unknown data is shown as an indeterminate balance, never as "no balance".
- **Conciliação:** parcelas só entram se a soma das parcelas ativas for igual ao saldo da dívida; estados de plano por valores canônicos exatos (sem prefixos), desconhecidos isolam a obrigação; obrigações não conciliadas ficam fora dos totais e bloqueiam a cópia. / Obligations whose active installments do not sum to the debt balance, or with unrecognized plan states, are isolated and block copy.

- **Data e previsão (rodada final):** classificação conservadora própria da cópia (`due-classification.ts`): precisão e natureza são distintas; rótulo desconhecido, precisão vazia com data preenchida, combinação contraditória, data inexistente/malformada isolam a obrigação e bloqueiam a cópia. O `dueKind` compartilhado não foi alterado. / Conservative date-precision classification.
- **Saldo sem parcelas:** componentes negativos, não inteiros ou decomposição que não fecha exatamente isolam a obrigação; versões de plano coexistentes e linhas duplicadas também. / Debt-level fallback rejects negative or non-reconciling components.
- **Clipboard:** a seleção manual após falha só ocorre se a prévia ainda mostrar exatamente o texto tentado. / Manual-copy fallback never selects a different summary.

### Homologação e ressalvas / Homologation and caveats

- **Homologação sintética e visual aprovada** pelo proprietário na demonstração local (fixtures). **A conferência privada com a planilha real fica pendente e será feita após a publicação**; sem nova configuração OAuth. / Synthetic and visual homologation approved on the local demo; private check against the real sheet is pending after release.
- **Vocabulário H/N/P não confirmado:** rótulos de `Estado do plano`, `Natureza da previsão` e `Precisão da data` fora da lista canônica (ver `docs/quality/homologacao-v2-0-1.md`) isolam a obrigação e bloqueiam a cópia, por segurança. Se isso ocorrer com dados reais, será corrigido em patch posterior, sem contornar a validação. / Unrecognized H/N/P labels isolate the obligation and block copy; to be fixed in a later patch.
- **Rollback:** re-publicar o SHA anterior `9910e67618abab4427ba54b8781826685f2b3a7d` (v2.0.0) pelo workflow Pages; tags não são reescritas.
- A sessão segue em memória (#60, v2.1.0, não iniciada). / Session still in memory (#60).

### Pendente / Pending

- Conferência privada real pós-publicação e confirmação do vocabulário de `Estado do plano`, `Natureza da previsão` e `Precisão da data` (ver docs/quality/homologacao-v2-0-1.md).

## [2.0.0] — 2026-12-08

### Licenciamento / Licensing (#86)

- **PT-BR:** a partir da v2.0.0, o código próprio passa a ser _source-available_ sob a [PolyForm Noncommercial License 1.0.0](LICENSE) (`PolyForm-Noncommercial-1.0.0`), texto oficial integral. A v1.0.0 foi publicada sob MIT e **permanece sob MIT** (texto preservado em [docs/legal/licenca-mit-v1.0.0.md](docs/legal/licenca-mit-v1.0.0.md)); tag, release e histórico não foram alterados. Veja [docs/legal/licenciamento.md](docs/legal/licenciamento.md). Marco de licença: por isso a versão major.
- **EN:** from v2.0.0 the project's own code is source-available under the PolyForm Noncommercial License 1.0.0 (official text, unmodified). v1.0.0 was released under MIT and remains under MIT; its tag, release and history are untouched. This is not an OSI open-source license.

### Adicionado / Added

- Recebíveis: **Copiar resumo** de débitos por pessoa e período (este mês, mês específico, próximos meses, todos em aberto), em texto simples ou WhatsApp, com prévia, cópia explícita, privacidade respeitada e confirmação apenas após o clipboard confirmar (#95). / Receivables: copy a per-person debt summary, with preview, explicit copy and privacy blocking.

### Corrigido / Fixed

- Eventos: parcelas e quotas desconhecidas não aparecem mais como `R$0,00`; pagamento único omite o detalhe de parcelamento; zero real é preservado (#87). / Events: unknown installments and shares are no longer shown as zero.

### Limitações conhecidas / Known limitations

- A sessão ainda é mantida somente em memória: recarregar (F5) ou reabrir o PWA exige novo login. Investigação em #60 (v2.1.0), sem promessa de sessão longa. / The session still lives in memory only: reloading or reopening the PWA requires signing in again (#60, v2.1.0).
- O resumo copiado depende de vocabulário de estados de plano ainda não catalogado no contrato; divergências geram total parcial sinalizado (ver [docs/guides/copy-summary.md](docs/guides/copy-summary.md)).
- Aceite com conta e dispositivos reais do proprietário não foi realizado por agente; homologação técnica apenas com dados sintéticos.

## [1.0.0] — 2026-12-08

- MVP somente leitura publicado sob MIT. / Read-only MVP released under MIT.
