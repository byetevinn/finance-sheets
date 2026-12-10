# Roadmap — Finance Sheets

Gerado pela configuração versionada. [Governança](governance/roadmap-governance.md) · [MVP histórico](governance/mvp-v1.0.md) · [Roadmap mestre #103](https://github.com/byetevinn/finance-sheets/issues/103).

**v1.0.0 concluída em 08/12/2026:** 13/13 issues, 54/54 SP, [release MIT histórica](https://github.com/byetevinn/finance-sheets/releases/tag/v1.0.0).

**Evolução:** 17/42 entregas, 67/178 SP. **Histórico total:** 121/232 SP (52,16%). Escopo e estimativas revisáveis; sem prazo artificial.

| Versão                                                             | Objetivo                                  | Entregas | SP aceitos / total |
| ------------------------------------------------------------------ | ----------------------------------------- | -------: | -----------------: |
| [v2.0.0](https://github.com/byetevinn/finance-sheets/milestone/2)  | Licenciamento e melhorias imediatas       |      3/3 |                7/7 |
| [v2.1.0](https://github.com/byetevinn/finance-sheets/milestone/3)  | Continuidade de sessão                    |      1/1 |                5/5 |
| [v2.2.0](https://github.com/byetevinn/finance-sheets/milestone/4)  | Estabilidade estrutural                   |      3/3 |              13/13 |
| [v2.3.0](https://github.com/byetevinn/finance-sheets/milestone/5)  | Identidade visual e navegação             |      6/6 |              24/24 |
| [v2.4.0](https://github.com/byetevinn/finance-sheets/milestone/6)  | Experiência financeira principal          |      4/4 |              18/18 |
| [v2.5.0](https://github.com/byetevinn/finance-sheets/milestone/18) | Fundação de dados e laboratório de testes |      0/4 |               0/16 |
| [v2.6.0](https://github.com/byetevinn/finance-sheets/milestone/19) | Resiliência operacional                   |      0/3 |               0/11 |
| [v2.7.0](https://github.com/byetevinn/finance-sheets/milestone/7)  | Expansão da experiência                   |      0/5 |               0/19 |
| [v2.8.0](https://github.com/byetevinn/finance-sheets/milestone/8)  | Integrações e relatórios                  |      0/4 |               0/20 |
| [v3.0.0](https://github.com/byetevinn/finance-sheets/milestone/9)  | Edição financeira segura                  |      0/3 |               0/15 |
| [v3.1.0](https://github.com/byetevinn/finance-sheets/milestone/10) | Gestão financeira avançada                |      0/2 |               0/10 |
| [v3.2.0](https://github.com/byetevinn/finance-sheets/milestone/11) | Organização e automação                   |      0/3 |               0/15 |
| [v3.3.0](https://github.com/byetevinn/finance-sheets/milestone/12) | Segurança avançada                        |      0/1 |                0/5 |

## Entregas e dependências

| Issue                                                          | Entrega                                                                 | Versão |  SP | Prioridade | Status      | Bloqueada por                      |
| -------------------------------------------------------------- | ----------------------------------------------------------------------- | ------ | --: | ---------- | ----------- | ---------------------------------- |
| [#86](https://github.com/byetevinn/finance-sheets/issues/86)   | Licenciamento \| Transição para PolyForm Noncommercial 1.0.0            | v2.0.0 |   2 | critical   | Done        | —                                  |
| [#95](https://github.com/byetevinn/finance-sheets/issues/95)   | Recebíveis \| Copiar resumo de débitos por pessoa e período             | v2.0.0 |   3 | high       | Done        | —                                  |
| [#87](https://github.com/byetevinn/finance-sheets/issues/87)   | Eventos \| Não exibir parcelas ou quotas desconhecidas como zero        | v2.0.0 |   2 | high       | Done        | —                                  |
| [#60](https://github.com/byetevinn/finance-sheets/issues/60)   | FS-20 \| Continuidade de sessão segura e atualização dos dados          | v2.1.0 |   5 | critical   | Done        | —                                  |
| [#79](https://github.com/byetevinn/finance-sheets/issues/79)   | FS-25 \| Compatibilidade dinâmica e versionamento da planilha           | v2.2.0 |   5 | critical   | Done        | #86                                |
| [#81](https://github.com/byetevinn/finance-sheets/issues/81)   | FS-27 \| Evolução segura da planilha e limites de leitura               | v2.2.0 |   3 | critical   | Done        | #79                                |
| [#80](https://github.com/byetevinn/finance-sheets/issues/80)   | FS-26 \| Resiliência dos módulos e diagnóstico da integração            | v2.2.0 |   5 | critical   | Done        | #79                                |
| [#61](https://github.com/byetevinn/finance-sheets/issues/61)   | FS-21 \| Refinamento visual global, cards e controles                   | v2.3.0 |   5 | high       | Done        | —                                  |
| [#88](https://github.com/byetevinn/finance-sheets/issues/88)   | UX \| Navegação global, busca e filtros consistentes                    | v2.3.0 |   5 | high       | Done        | #61, #60, #80                      |
| [#94](https://github.com/byetevinn/finance-sheets/issues/94)   | UX \| Localização de datas, meses, números e moedas                     | v2.3.0 |   3 | high       | Done        | #61                                |
| [#64](https://github.com/byetevinn/finance-sheets/issues/64)   | FS-24 \| Microanimações e transições de experiência                     | v2.3.0 |   3 | high       | Done        | #61                                |
| [#161](https://github.com/byetevinn/finance-sheets/issues/161) | Dados \| Contrato unificado e normalização segura                       | v2.5.0 |   5 | high       | In review   | #79, #80, #81                      |
| [#162](https://github.com/byetevinn/finance-sheets/issues/162) | Engenharia \| Sandbox estrutural e paridade com produção                | v2.5.0 |   5 | high       | In progress | #79, #81, #161                     |
| [#163](https://github.com/byetevinn/finance-sheets/issues/163) | Engenharia \| Gerador de cenários e conciliação financeira              | v2.5.0 |   3 | high       | In review   | #162                               |
| [#164](https://github.com/byetevinn/finance-sheets/issues/164) | Qualidade \| Testes de contrato, propriedades e paridade                | v2.5.0 |   3 | high       | In review   | #161                               |
| [#165](https://github.com/byetevinn/finance-sheets/issues/165) | Dados \| Isolamento granular e resiliência visual                       | v2.6.0 |   5 | high       | Backlog     | #161, #163, #164                   |
| [#166](https://github.com/byetevinn/finance-sheets/issues/166) | UX \| Central de diagnóstico e saúde da integração                      | v2.6.0 |   3 | high       | Backlog     | #165                               |
| [#167](https://github.com/byetevinn/finance-sheets/issues/167) | Dados \| Recuperação granular e consistência das atualizações           | v2.6.0 |   3 | high       | Backlog     | #60, #165                          |
| [#62](https://github.com/byetevinn/finance-sheets/issues/62)   | FS-22 \| Evolução mensal e gráficos financeiros interativos             | v2.4.0 |   5 | high       | Done        | #61, #79, #80, #81, #94            |
| [#63](https://github.com/byetevinn/finance-sheets/issues/63)   | FS-23 \| Agenda local, calendário e próximos recebimentos               | v2.4.0 |   3 | high       | Done        | #61, #79, #80, #81, #94            |
| [#89](https://github.com/byetevinn/finance-sheets/issues/89)   | UX \| Dashboard executivo e exploração dos indicadores                  | v2.4.0 |   5 | high       | Done        | #61, #62, #63                      |
| [#90](https://github.com/byetevinn/finance-sheets/issues/90)   | UX \| Recebíveis e contas a pagar — busca, grupos e detalhes            | v2.4.0 |   5 | high       | Done        | #61, #79, #80, #81, #94            |
| [#91](https://github.com/byetevinn/finance-sheets/issues/91)   | UX \| Eventos e viagens — lista, resumo e detalhes                      | v2.7.0 |   5 | high       | Backlog     | #61, #79, #80, #81, #87, #94, #165 |
| [#92](https://github.com/byetevinn/finance-sheets/issues/92)   | UX \| Central de pessoas e histórico financeiro individual              | v2.7.0 |   5 | medium     | In review   | #61, #79, #80, #81, #95, #165      |
| [#93](https://github.com/byetevinn/finance-sheets/issues/93)   | UX \| Central de configurações e preferências                           | v2.7.0 |   3 | medium     | Backlog     | #61, #60, #80, #86, #139, #166     |
| [#98](https://github.com/byetevinn/finance-sheets/issues/98)   | Análise \| Projeção financeira de entradas e saídas                     | v2.8.0 |   5 | high       | Backlog     | #62, #79, #80, #81, #165           |
| [#14](https://github.com/byetevinn/finance-sheets/issues/14)   | Agenda e integração Google Calendar                                     | v2.8.0 |   5 | high       | Backlog     | #63                                |
| [#18](https://github.com/byetevinn/finance-sheets/issues/18)   | Exportações e relatórios avançados                                      | v2.8.0 |   5 | high       | Backlog     | #79, #80, #81, #62, #94, #165      |
| [#99](https://github.com/byetevinn/finance-sheets/issues/99)   | Relatórios \| Histórico unificado de movimentações financeiras          | v2.8.0 |   5 | medium     | Backlog     | #79, #80, #81, #92                 |
| [#128](https://github.com/byetevinn/finance-sheets/issues/128) | Recebíveis \| Resumos inteligentes e cópia rápida                       | v2.3.0 |   5 | high       | Done        | #61, #79, #80, #81, #95            |
| [#129](https://github.com/byetevinn/finance-sheets/issues/129) | Pessoas \| Compartilhamento de histórico financeiro individual          | v2.7.0 |   3 | medium     | Backlog     | #128, #92                          |
| [#139](https://github.com/byetevinn/finance-sheets/issues/139) | UX \| Central pesquisável de atalhos de teclado                         | v2.3.0 |   3 | high       | Done        | #61, #88, #94                      |
| [#149](https://github.com/byetevinn/finance-sheets/issues/149) | Pessoas \| Resumo bilateral e saldo líquido compartilhável              | v2.7.0 |   3 | medium     | Backlog     | #92, #128                          |
| [#104](https://github.com/byetevinn/finance-sheets/issues/104) | Escrita \| Autorização por arquivo, validação, concorrência e auditoria | v3.0.0 |   5 | high       | Backlog     | #60, #79, #80, #81, #86, #167      |
| [#105](https://github.com/byetevinn/finance-sheets/issues/105) | Escrita \| Cadastro e edição de pessoas, dívidas e contas               | v3.0.0 |   5 | high       | Backlog     | #104, #90                          |
| [#106](https://github.com/byetevinn/finance-sheets/issues/106) | Escrita \| Registro de recebimentos e pagamentos                        | v3.0.0 |   5 | high       | Backlog     | #104, #105                         |
| [#107](https://github.com/byetevinn/finance-sheets/issues/107) | Escrita \| Eventos, despesas compartilhadas e rateios                   | v3.1.0 |   5 | high       | Backlog     | #104, #91, #105                    |
| [#108](https://github.com/byetevinn/finance-sheets/issues/108) | Escrita \| Acordos, renegociações, acertos e correções reversíveis      | v3.1.0 |   5 | high       | Backlog     | #104, #106, #107                   |
| [#96](https://github.com/byetevinn/finance-sheets/issues/96)   | Obrigações \| Grupos, categorias e tags de contas a pagar               | v3.2.0 |   5 | high       | Backlog     | #79, #80, #81, #105                |
| [#97](https://github.com/byetevinn/finance-sheets/issues/97)   | Obrigações \| Lançamentos recorrentes e ocorrências futuras             | v3.2.0 |   5 | high       | Backlog     | #104, #105, #106, #96              |
| [#100](https://github.com/byetevinn/finance-sheets/issues/100) | Eventos \| Orçamento planejado e execução por categoria                 | v3.2.0 |   5 | medium     | Backlog     | #91, #107                          |
| [#17](https://github.com/byetevinn/finance-sheets/issues/17)   | MFA independente e opcional                                             | v3.3.0 |   5 | medium     | Backlog     | #60, #104                          |

## Fora do denominador

| Issue                                                          | Entrega                                                      | Status  |
| -------------------------------------------------------------- | ------------------------------------------------------------ | ------- |
| [#13](https://github.com/byetevinn/finance-sheets/issues/13)   | Acesso multiusuário e criação automática de planilha privada | Backlog |
| [#15](https://github.com/byetevinn/finance-sheets/issues/15)   | Fotos e comprovantes privados                                | Backlog |
| [#16](https://github.com/byetevinn/finance-sheets/issues/16)   | Edição pelo site e auditoria avançada                        | Backlog |
| [#77](https://github.com/byetevinn/finance-sheets/issues/77)   | Acompanhamento operacional dos backups                       | Todo    |
| [#83](https://github.com/byetevinn/finance-sheets/issues/83)   | Sincronização bidirecional e contínua de calendários         | Backlog |
| [#84](https://github.com/byetevinn/finance-sheets/issues/84)   | Notificações push e lembretes financeiros                    | Backlog |
| [#85](https://github.com/byetevinn/finance-sheets/issues/85)   | Finance Sheets Cloud — serviço gerenciado por assinatura     | Backlog |
| [#101](https://github.com/byetevinn/finance-sheets/issues/101) | Dashboard personalizável — seleção e organização de seções   | Backlog |
| [#102](https://github.com/byetevinn/finance-sheets/issues/102) | Compartilhamento avançado de extratos e relatórios           | Backlog |
| [#103](https://github.com/byetevinn/finance-sheets/issues/103) | Roadmap mestre \| Evolução Finance Sheets v2.x e v3.x        | Backlog |

## Manutenção (fora do denominador)

Correções sem peso e sem alteração do histórico, em patches próprios ou incorporadas à versão funcional (121/232 SP). A entrega original permanece registrada; o aceite funcional é registrado após homologação do proprietário.

| Versão                                                                          | Issue                                                          | Entrega                                                                                                | Status |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------ |
| [v2.0.1](https://github.com/byetevinn/finance-sheets/milestone/13)              | [#116](https://github.com/byetevinn/finance-sheets/issues/116) | Recebíveis \| Corrigir semântica, estado indeterminado e conciliação da cópia de resumo (patch v2.0.1) | Done   |
| [v2.0.2](https://github.com/byetevinn/finance-sheets/milestone/14)              | [#120](https://github.com/byetevinn/finance-sheets/issues/120) | Recebíveis \| Compatibilizar datas e previsões com o vocabulário da planilha (patch v2.0.2)            | Done   |
| [v2.3.0](https://github.com/byetevinn/finance-sheets/milestone/5) (incorporada) | [#140](https://github.com/byetevinn/finance-sheets/issues/140) | Auth/PWA \| Recuperação automática de sessão e orientação de pop-ups                                   | Done   |
| [v2.4.1](https://github.com/byetevinn/finance-sheets/milestone/15)              | [#150](https://github.com/byetevinn/finance-sheets/issues/150) | Engenharia \| Padronização estrutural, nomenclatura e qualidade automatizada                           | Done   |
| [v2.4.2](https://github.com/byetevinn/finance-sheets/milestone/16)              | [#155](https://github.com/byetevinn/finance-sheets/issues/155) | Bug \| Evitar crash por loop de atualização em seletores e popovers                                    | Done   |
| [v2.4.3](https://github.com/byetevinn/finance-sheets/milestone/17)              | [#159](https://github.com/byetevinn/finance-sheets/issues/159) | Bug \| Aceitar competência mensal legítima de Pagamentos sem indisponibilizar módulos                  | Done   |
| [v2.4.3](https://github.com/byetevinn/finance-sheets/milestone/17)              | [#157](https://github.com/byetevinn/finance-sheets/issues/157) | Engenharia \| Atualização automática do ambiente dev e indicador de versão                             | Done   |

## Indicadores

![Burnup](governance/roadmap-burnup.svg)

![Burndown](governance/roadmap-burndown.svg)

Somente observações reais. Nenhuma linha ideal, previsão de velocidade ou histórico retroativo. Acompanhamento operacional #77 não bloqueia o roadmap.
