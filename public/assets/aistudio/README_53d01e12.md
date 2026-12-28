# PROJETO ÚNICO — ponto de partida

Esta pasta existe para **transferir o estado do trabalho para um chat novo**.
Um chat novo começa sem nenhuma memória da conversa anterior: estes três
arquivos são a ponte.

## Ordem de leitura

1. **`ESTADO.md`** — o que existe hoje, onde está, em que estado. Comece aqui.
2. **`BRAINSTORM.md`** — sete agentes (Diretor de Jogo, Narrativo, Arquiteto,
   Arte, Som, QA, Produtor) com sete olhares sobre o jogo único.
3. **`PROMPT-DESENVOLVIMENTO.md`** — o prompt pronto para colar no chat novo:
   premissas, arquitetura, 9 fases, divisão de trabalho, regras.
4. **`VIABILIDADE-NARRATIVA.md`** — se a Torre Vermelha e o Mito Eve podem virar
   um jogo só, e o que precisa ser decidido para isso.
5. **`PROTOCOLO.md`** — as regras de trabalho que funcionaram, e os erros que
   não devem se repetir.

## Resumo em três linhas

- **Torre Vermelha** (`/home/user/tv-github/`) — 12.501 linhas, publicada,
  conteúdo maduro (A*, progressão, save, chefes), mas 69 draw calls estouram o
  limite mobile de 50.
- **Mito Eve** (`/home/user/mito-eve/`) — 2.187 linhas, arquitetura limpa e
  dentro do orçamento mobile (36 draw calls, 1,3 mil triângulos), mas só uma
  sala e o push está bloqueado.
- **Protótipo JS** (`/home/user/torre-vermelha/`) — 3.280 linhas obsoletas,
  zero módulos exclusivos. Arquivar.

## O que está bloqueado

- Push do Mito Eve: repositório `Dantiano/mito-eve` não existe e falta
  autenticação. **Não pedir senha nem token no chat.**
- Direção do jogo único: **não decidida**. Recomendação registrada em
  `VIABILIDADE-NARRATIVA.md` §5.
- Seis decisões de design pendentes: `VIABILIDADE-NARRATIVA.md` §6.

## Primeiro comando no chat novo

> "Leia `/home/user/PROJETO-UNICO/PROMPT-DESENVOLVIMENTO.md` e os documentos
> que ele referencia. Depois me apresente as três premissas e as seis decisões
> pendentes, e espere minha resposta antes de codar."

O prompt já contém o contexto, as fases e as regras — não é preciso colar mais nada.
