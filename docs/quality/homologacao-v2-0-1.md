# Homologação do proprietário — v2.0.1 (candidata)

**Gate obrigatório antes de publicar.** O agente só usou fixtures sintéticas; nenhuma conta, planilha ou dado real foi acessado. A publicação, a tag e o release da v2.0.1 só ocorrem após a sua aprovação explícita. Você só precisa informar **aprovado** ou **reprovado**, com uma descrição **sem nomes, valores, IDs ou prints reais**.

## 1. Como acessar a versão candidata (sem expor nada à internet)

Na raiz do repositório, na branch/commit informado no PR (o relatório traz o SHA):

**A. Prévia com fixtures (PC, sem login, seguro):**

```bash
pnpm install --frozen-lockfile
pnpm build && pnpm preview        # http://localhost:4173, só neste computador
```

Abra e use **Ver demonstração**. Encerre com `Ctrl+C` (não deixe o servidor rodando). Para o celular na mesma rede Wi-Fi: `pnpm preview --host` e abra `http://IP-do-PC:4173`; é rede local, não internet. Encerre com `Ctrl+C` ao terminar.

**B. Conferência com a planilha real (só você):** a build precisa dos dois IDs públicos de produção (`VITE_GOOGLE_CLIENT_ID`, `VITE_SPREADSHEET_ID`) e o login Google só funciona em origem **já autorizada** no seu cliente OAuth. Verifique se `http://localhost:4173` já consta como origem autorizada. **Se constar**, rode a build com as suas variáveis e `pnpm preview` e faça a conferência privada. **Se não constar**, não é possível conferir com conta real antes de publicar sem criar uma nova configuração OAuth (o agente não faz isso). Alternativas, a decidir por você: (1) autorizar `http://localhost:4173` por sua conta; (2) aprovar com base na prévia com fixtures e conferir em produção logo após publicar, com plano de reversão (re-publicar a v2.0.0, `9910e67`); (3) adiar a publicação.

## 2. Roteiro curto (Recebíveis → Copiar resumo)

Escolha uma pessoa real que tenha **parcela do mês atual, atraso anterior, item sem prazo, uma dívida renegociada** e parcelas futuras. Para cada passo, compare com a planilha:

1. **Este mês** (padrão): só aparecem parcelas confirmadas da competência atual; o "Total confirmado do período" bate com a soma dessas parcelas. Atrasos e sem prazo **não** aparecem. A caixa "Incluir outras pendências" está desmarcada.
2. Marque **Incluir outras pendências**: surgem atraso anterior, sem prazo (e datas aproximadas antigas, se houver) em seção própria, com subtotal; o "Total combinado" = confirmado + outras.
3. **Mês específico** (um mês futuro) e **Próximos meses**: só competências posteriores; o mês atual ainda não vencido não entra.
4. **Todos em aberto**: soma de tudo, sem duplicar nenhuma parcela, bate com o saldo atual devido da pessoa.
5. **Renegociação:** parcelas de planos antigos/substituídos não aparecem; só o plano ativo.
6. **Dados duvidosos:** se alguma obrigação aparecer como "isolada" (aviso amarelo) ou o painel disser "Saldo indeterminado", confira na planilha o motivo (valor vazio, estado do plano desconhecido, parcelas que não somam o saldo). A cópia deve estar **bloqueada** nesses casos. Informe só o **tipo** de aviso.
7. **Copiar texto** e **WhatsApp**: cole em um bloco de notas e confira que o texto é idêntico à prévia, com o período e sem saudação.
8. **Privacidade:** repita com valores ocultos, identificação oculta e ambos: a prévia e o botão de copiar devem ficar bloqueados e nada aparece.
9. **Eventos:** numa viagem real, despesa de pagamento único sem "1× R$0,00"; parcelamento com "N× valor"; parcela/quota ausente como "—"/"Parcela não informada" e nunca zero; filtros Todos/Meus e estornos corretos.
10. **Celular e PWA:** repita os passos 1, 2 e 7 no celular (e no PWA instalado, se o item B se aplicar).

## 3. Vocabulário da planilha (somente leitura, não sensível)

O modelo reconhece apenas estes valores de **Estado do plano** (Parcelas, coluna H): ativo = `active`, `ativo`, `ativa`; inativo = `superseded`, `substituído/substituída`, `cancelled/canceled`, `cancelado/cancelada`. Qualquer outro valor isola a obrigação. Para saber quais valores existem **sem tocar na planilha**, crie uma planilha nova e vazia (fora da produção) e use, trocando a URL pela da sua planilha:

```text
=UNIQUE(IMPORTRANGE("URL_DA_SUA_PLANILHA"; "Parcelas!H2:H"))
=UNIQUE(IMPORTRANGE("URL_DA_SUA_PLANILHA"; "Parcelas!N2:N"))
=UNIQUE(IMPORTRANGE("URL_DA_SUA_PLANILHA"; "Parcelas!P2:P"))
```

Isso só lista os rótulos distintos (sem IDs, nomes ou valores). Informe **apenas esses rótulos** (por exemplo: "Ativo, Substituído, Cancelado") e, se algum não estiver na lista acima, diga se ele significa ativo, inativo ou outra coisa. Apague a planilha temporária depois.

## 4. Evidência sintética já produzida (agente)

Testes automatizados com fixtures e verificação em Chromium (quatro modos de privacidade, clipboard com sucesso e falha, trocas de pessoa/período/formato, 320–1440 px, tablet retrato/paisagem, claro/escuro/sistema, PT-BR/EN, Escape/foco, eventos). Detalhes no relatório do PR. Isso **não** substitui o seu aceite.
