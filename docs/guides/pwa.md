# PWA e experiência móvel

## O que é guardado

O service worker (`public/sw.js`) guarda apenas a **casca pública** do aplicativo: HTML, JS/CSS, manifesto, ícones e a página offline, todos da mesma origem.

Nunca são tratados nem guardados: chamadas às APIs do Google (Sheets, OAuth), requisições com `Authorization`, métodos diferentes de GET e respostas `no-store` ou `private`. Dados financeiros e tokens vivem somente em memória e somem ao sair, recarregar ou fechar a aba. A única informação persistida é a preferência opcional de conta lembrada (sem token nem dados); ver `docs/google-auth-pt-br.md`.

## Offline

Sem conexão, o aplicativo abre a casca e exibe aviso de desconectado; nenhum dado financeiro é exibido a partir de cache. Para ver dados é preciso reconectar e entrar novamente.

## Atualização

Uma nova versão é instalada em segundo plano; o aplicativo mostra "Nova versão disponível" e só troca ao clicar em Atualizar (o worker recebe `SKIP_WAITING` e a página recarrega). Versões antigas do cache são removidas na ativação (`fs-shell-v1`; aumente o número ao mudar a política).

## Instalação e limitações

- Android (Chrome): menu → Instalar aplicativo.
- Desktop (Chrome/Edge): ícone de instalação na barra de endereço.
- iOS/iPadOS: somente pelo Safari (Compartilhar → Adicionar à Tela de Início). O iOS não oferece o evento de instalação, pode limpar o armazenamento de sites pouco usados e o login Google pode abrir no navegador, não no modo instalado.
- HTTPS é obrigatório (GitHub Pages fornece); em `localhost` o worker também funciona.

## Verificação

Testes em `src/app/pwa/tests` executam `sw.js` em um ambiente simulado e conferem a política acima. Inspeção em navegador real (Application → Cache Storage) deve ser repetida na homologação (#12).
