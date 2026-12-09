# Ajuda contextual e clareza da interface

Interfaces devem ser autoexplicativas e revelar detalhes progressivamente. Antes de inserir ajuda, verificar se há dúvida real, conceito não intuitivo, risco de interpretação incorreta, regra não evidente, contexto útil ou ação sem rótulo. Primeiro melhorar nomenclatura e hierarquia. Se não acrescenta informação ou ela já está próxima, não inserir; nunca por simetria, decoração ou quantidade mínima. Preferir uma ajuda por grupo e remover redundância.

Usar o menor componente suficiente e reutilizar Tooltip/HelpTip existentes quando adequados, sem kit pesado:

- Tooltip curto para ação: hover e foco, acessível por toque, Escape e saída; não depender apenas de `title`.
- HelpPopover para conceito: clique, toque e teclado; fechar por Escape, clique fora ou saída, retornar foco, posicionar sem corte e manter um aberto por vez quando apropriado.
- Ajuda expansível para conteúdo mais extenso; modal somente para complexidade real.

Informação essencial sobre integridade, estimativas, dados desatualizados, consentimento, risco e limitação financeira fica sempre visível; ajuda apenas aprofunda. Usar ícones Lucide semânticos: circle-help para dúvida, info para contexto, triangle-alert para atenção e circle-alert para erro. Não usar cor isoladamente. Controles visíveis e acessíveis, nome acessível, foco visível e área de toque de aproximadamente 44px; PT-BR/EN, claro/escuro/sistema, mobile 320–430px, tablet/desktop, teclado e movimento reduzido. Privacidade também no DOM, aria e tooltips.

## Checklist de revisão e aceite UX

- [ ] Rótulos e hierarquia claros; cada ajuda tem justificativa funcional registrada na revisão/PR sem burocracia.
- [ ] Sem redundância; informações essenciais visíveis.
- [ ] Layout mobile e desktop, componentes compartilhados existentes e menor interação suficiente.
- [ ] Acessibilidade, idiomas, temas, teclado/toque, movimento reduzido e privacidade validados com fixtures sintéticas.
