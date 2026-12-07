---
name: financial-domain
description: Implementar e testar regras financeiras puras do contrato MVP.
---

# financial-domain

## Regras

- Use centavos inteiros seguros e datas desconhecidas explícitas; não converta ausência em zero.
- Não duplique grupos ou acertos, nem inclua provisórios nos totais definitivos.
- Respeite competência, histórico e limites definidos no contrato MVP.

## Checklist

- [ ] Os totais conciliam com fixtures e estornos?
- [ ] Ausências, referências e saldos provisórios foram tratados?
