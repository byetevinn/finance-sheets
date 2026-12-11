# Pessoas, eventos e configurações / People, events and settings (v2.7.0)

Somente leitura; fixtures sintéticas; sem novas permissões OAuth. / Read-only; synthetic fixtures; no new OAuth permissions.

## PT-BR

**Central de Pessoas (#92).** Lista pesquisável e detalhe por seções (abas): resumo bilateral, a receber, a pagar, histórico e vínculos. Valores desconhecidos ou de cobertura parcial aparecem como "indeterminado", nunca como zero. A navegação entre módulos usa estado em memória (nunca IDs na URL) e o retorno só é restaurado se o escopo de sessão e privacidade for o mesmo; ao mudar a privacidade ou a sessão, busca, seleção e diálogos são descartados (nenhum nome sobrevive ao ocultar a identificação).

**Eventos e viagens (#91).** Lista pesquisável com custo calculado pelo detalhe; quatro abas (resumo, despesas, participantes, acertos); escopo Todos/Meus; rateio por despesa sob demanda e filtros; vínculos para Pessoas, Receber e Pagar, com origem do evento exibida no débito ou obrigação. Divergência entre o custo do detalhe e o total do evento é sinalizada, não corrigida. Saldos provisórios nunca entram em totais finalizados.

**Configurações (#93).** Seis abas: Conta e sessão, Aparência e idioma, Privacidade (inclui atalhos de teclado), Integração e dados (saúde da integração), Instalação e Sobre (versão). Preferências compartilhadas via contexto; sem backup nem Calendar, que não existem.

## EN

**People hub (#92).** Searchable list and sectioned (tabbed) detail: bilateral summary, receivable, payable, history and links. Unknown or partially covered values show as "undetermined", never zero. Cross-module navigation uses in-memory state (never IDs in the URL) and the return is restored only if the session/privacy scope is unchanged; changing privacy or session discards search, selection and dialogs (no name survives hiding identification).

**Events and trips (#91).** Searchable list whose cost comes from the detail; four tabs (summary, expenses, participants, settlements); All/Mine scope; on-demand per-expense split and filters; links to People, Receivables and Payables, with the event origin shown on the debt or payable. A divergence between detail cost and event total is flagged, not corrected. Provisional balances never enter finalized totals.

**Settings (#93).** Six tabs: Account and session, Appearance and language, Privacy (includes keyboard shortcuts), Integration and data (integration health), Install and About (version). Preferences shared through context; no backup or Calendar, which do not exist.
