# Aceite técnico v2.4.2

- Escopo: #155, PR #156, manutenção sem SP adicionais; integração e publicação autorizadas pelo proprietário após auditoria.
- Candidato auditado: `8e27242ba6bcb45c2e0998df29b27ba65b9caa6a`. Causa React #185 reproduzida em Chromium pelo executor; correções F1/F2 auditadas independentemente.
- Evidências reportadas: CI local 649/649 (87 arquivos), verificadores 25/25, governança 11/11, E2E 4/4 em 12,5 s. Checks CI 48370737215 e Security 48370737135 confirmados.
- Auditoria A1: viewport 1280 × 570, gatilho y=450, painel curto top=326/bottom=444/h=118; expandido top=138/bottom=444/h=306; contraído top=326/bottom=444/h=118. Select Pessoa sintético com 13 opções, busca, seleção via Enter, foco devolvido, reabertura e Escape; zero pageerror.
- Aceite N0 técnico, não homologação real. Sem mudança financeira, OAuth, schema ou dados reais; limitação preexistente de foco inicial permanece fora do hotfix. Regra permanente de testes interativos em AGENTS.md e skill de testes.
- Progresso 121/205 SP. Encerramento depende de checks do SHA integrado, deploy e release verificados; evidências finais no PR e na issue.
