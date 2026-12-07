# Modo de privacidade financeira / Financial privacy mode

## PT-BR

O botão de olho no cabeçalho (desktop e celular) alterna **Ocultar valores** / **Mostrar valores**.

- Oculto: montantes viram a máscara fixa `R$ •••••`; gráficos financeiros são substituídos por um estado neutro (sem barras, escalas ou proporções); notas e antes/depois do histórico e de acordos também ficam ocultos. Nomes, descrições, datas e quantidades continuam visíveis.
- Preferência inicial sem valor salvo: **visível**. Se o navegador bloquear o armazenamento, os valores ficam **ocultos** e podem ser alternados durante a sessão.
- Persistência: apenas um booleano em `localStorage` (`fs.hideFinancialValues`), por origem/perfil/dispositivo. Mantém-se entre rotas, recarregamento, logout e reabertura do PWA; abas abertas sincronizam pelo evento `storage`. Nunca grava valores, tokens, IDs ou dados da planilha.
- Limites: protege contra observação casual da tela. Não substitui OAuth, permissões do Google nem logout, e não protege contra DevTools, extensões, memória ou gravações anteriores. Revelar não exige nova autenticação, mas não contorna sessão expirada.
- Avisos de consistência do snapshot aparecem no Início, agrupados por tipo e sem IDs de registros.

## EN

The eye button in the header (desktop and mobile) toggles **Hide values** / **Show values**.

- Hidden: amounts become the fixed mask `R$ •••••`; financial charts are replaced by a neutral state (no bars, scales or proportions); notes and before/after fields in history and agreements are hidden too. Names, descriptions, dates and counts stay visible.
- Initial preference with no saved value: **visible**. If the browser blocks storage, values stay **hidden** and can be toggled for the session.
- Persistence: a single boolean in `localStorage` (`fs.hideFinancialValues`), per origin/profile/device. It survives route changes, reloads, logout and PWA reopening; open tabs sync via the `storage` event. It never stores values, tokens, IDs or spreadsheet data.
- Limits: protects against casual screen viewing. It does not replace OAuth, Google permissions or logout, and does not protect against DevTools, extensions, memory or earlier recordings. Revealing needs no new sign-in but does not bypass an expired session.
- Snapshot consistency warnings appear on Home, grouped by type, without record IDs.
