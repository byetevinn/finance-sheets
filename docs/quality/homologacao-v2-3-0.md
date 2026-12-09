# Homologação v2.3.0

Candidata auditada: `3db76c0`. Seis funcionalidades (#61, #94, #88, #128, #64, #139), 24 SP; manutenção #140, sem SP. CI reportada: 548 testes; auditoria independente: 88/88 testes de sessão, 9/9 de governança e 4/4 E2E sintéticos (12,9 s). Sete PRs de origem com verify/gitleaks aprovados. A publicação foi autorizada pelo proprietário em 09/12/2026, com N2 de #140 explicitamente postergado para produção. Não constitui homologação real.

## N2 — somente proprietário

No Chrome Android e PWA instalável, confirmar a versão publicada; com conta lembrada, fechar/reabrir e conferir recuperação quando o navegador permitir. Se houver bloqueio de pop-up, verificar orientação contextual e permitir somente a origem quando o navegador oferecer essa opção, mantendo bloqueio global. Repetir sem esquecer a conta. Confirmar fallback por gesto quando exigido, ausência de tentativas em loop e logout sem reentrada automática. Registrar somente resultados, sem dados reais, identificadores, e-mails ou capturas privadas. Se a exceção por origem não estiver disponível, registrar a limitação; não contornar segurança do navegador. #140 permanece aberta até aceite N2.

## Limitações

Ctrl/Cmd+/ não anunciado: compatibilidade de layout não comprovada. Atalhos de busca e privacidade preservados. Bundle acima do limite de aviso do Vite, sem falha de build. Nenhuma mudança de schema, permissões, backend ou persistência de credenciais.

## English

Technical acceptance for the six features; owner authorized release before real Android/PWA verification of #140. Check remembered-account reopening, origin-specific popup guidance and retry without forgetting the account, gesture fallback, sign-out and no authorization loop. Keep global popup blocking; document unsupported origin exceptions. Report only sanitized outcomes. #140 stays open until N2 acceptance.
