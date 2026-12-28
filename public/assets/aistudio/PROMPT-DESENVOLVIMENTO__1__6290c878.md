# PROMPT DE DESENVOLVIMENTO — Jogo Único

> Documento de trabalho. Cole na primeira mensagem de um chat novo. Ele contém
> contexto, premissas, arquitetura, fases, divisão de trabalho e regras.
> Extensão: ~3 páginas.

---

## PARTE 1 — CONTEXTO

Você está assumindo um projeto que já tem **três bases de código** e precisa
virar **um jogo só**. O trabalho anterior foi interrompido e a conversa
anterior foi perdida; tudo o que importa está nos arquivos desta pasta
(`/home/user/PROJETO-UNICO/`) e nos três repositórios listados abaixo.

**Leia antes de qualquer coisa, nesta ordem:**
1. `/home/user/PROJETO-UNICO/ESTADO.md` — o que existe e em que estado
2. `/home/user/PROJETO-UNICO/BRAINSTORM.md` — sete perspectivas sobre o jogo
3. `/home/user/PROJETO-UNICO/PROTOCOLO.md` — regras de trabalho e erros a evitar
4. `/home/user/PROJETO-UNICO/VIABILIDADE-NARRATIVA.md` — a ponte narrativa

**Não codifique antes de ler os quatro.** E não codifique antes de confirmar as
premissas da Parte 2 com o usuário.

---

## PARTE 2 — PREMISSAS (confirmar antes de começar)

Estas três decisões saíram do brainstorm e são a base de tudo. **Se o usuário
discordar de qualquer uma, pare e refaça o plano** — elas mudam a arquitetura.

1. **Base no Mito Eve** (`/home/user/mito-eve/`). Motivo: 2.187 linhas contra
   12.501, sem React no caminho da luta, dentro do orçamento mobile (36 draw
   calls, 1,3 mil triângulos), colisão correta, pool genérico, resolução
   dinâmica. A Torre vira **fonte de código**, não produto.
2. **ATB é o sistema central.** A barra enche em tempo real; quando cheia, o
   jogador abre o modo comando (mundo a ~5% da velocidade) e mira sem pressa.
   Não é acessório: é o ritmo do jogo.
3. **Calor e ATP são a mesma barra.** A Torre tem Calor; o Mito Eve tem ATP.
   São energia mitocondrial. **Uma barra só** — o usuário proibiu segunda barra
   de energia.

**Se o usuário escolher outra direção** (Torre como base, ou dois modos), a
Parte 4 de fases muda completamente. Não tente adaptar por conta própria.

4. **Todos os projetos no GitHub, em tempo real.** É exigência do usuário, não
   preferência: cada etapa termina com commit **e push confirmado**. Nada fica
   só na máquina. Isso vale para o jogo único e para qualquer projeto que
   continue existindo em paralelo.

---

## PARTE 3 — O QUE EXISTE

| Projeto | Pasta | Estado | Uso no jogo único |
|---|---|---|---|
| Torre Vermelha | `/home/user/tv-github/` | 12.501 linhas, build limpo, 7 fases pendentes | **Fonte de sistemas** a portar |
| Mito Eve | `/home/user/mito-eve/` | 2.187 linhas, build limpo, push bloqueado | **Base do jogo** |
| Protótipo JS | `/home/user/torre-vermelha/` | 3.280 linhas, sem git | **Arquivar. Não usar.** |

**Sistemas a portar da Torre** (todos autocontidos, sem dependência de React):

| Sistema | Arquivo | Esforço | Ordem |
|---|---|---|---|
| Pathfinding A* octil | `pathfinding.ts` | baixo | 1 |
| Labirinto procedural 8×8 | `labirinto.ts` | baixo | 2 |
| Colisão do labirinto | `colisaoLabirinto.ts` | baixo | 2 |
| Progressão por andar | `progressao.ts` | baixo | 4 |
| História (ANDAR_TEXTO, FINAIS) | `historia.ts` | baixo | 5 |
| Save | `save.ts` | médio | 6 |
| Economia | `economia.ts` | médio | 6 |
| Chefes | `chefe.ts` | médio | 7 |

**Jogar fora sem dó:** `App.tsx`, `ControlesToque.tsx`,
`PainelConfiguracoes.tsx` (React), o protótipo JS inteiro, a pasta `android/`
(Gradle/Kotlin — proibido pelo usuário).

**Reescrever:** o combate. A Torre usa hitscan direto; o jogo único usa ATB.
É a única reescrita grande.

---

## PARTE 4 — FASES DE TRABALHO

Cada fase termina com `tsc --noEmit` + `vite build` + Playwright nos 3
viewports + evidência numérica + commit + push. **Não avance sem completar a
anterior.** Se uma fase falhar, pare nela e reporte.

### FASE 0 — Desbloquear
Criar o repositório `Dantiano/mito-eve` (público, sem README inicial), conectar
o GitHub pelo app, fazer o push do que já existe. **Não pedir senha nem token
no chat.**

### FASE 1 — Vertical slice do teatro
Uma sala completa, jogável ponta a ponta: ATB, 1 arma, 1 mutante, 1 poder,
vitória, derrota, reinício.
- **Aceite:** jogo abre sem tela branca; ATB enche e o modo comando congela o
  mundo; tiro causa dano medido; vitória e derrota confirmadas; 0 erros JS nos
  3 viewports.

### FASE 2 — Pathfinding
Portar `pathfinding.ts` da Torre. O monstro para de perseguir em linha reta e
passa a navegar.
- **Aceite:** repetir o teste da Torre — **0/12 amostras dentro de parede**;
  caminho de 5–9 células; velocidade real vs alvo medida.

### FASE 3 — Labirinto e colisão
Portar `labirinto.ts` + `colisaoLabirinto.ts`. A sala única vira um andar
gerado proceduralmente.
- **Aceite:** nenhuma entidade atravessa parede; geometrias não vazam entre
  andares (usar `dispose()`); draw calls medidos antes/depois.

### FASE 4 — Progressão
Portar `progressao.ts`. HP por andar, Patrulheiro a partir do andar 4.
- **Aceite:** tabela conferida em pelo menos 3 andares; TTK não retorna a
  0,375 s no fim da run.

### FASE 5 — História e finais
Portar `historia.ts`. `ANDAR_TEXTO` por andar, os 4 finais, a flag de violação
de janela para `caio_salvo`.
- **Aceite:** os 2 caminhos do Caio testados — respeitou tudo = `caio_salvo`;
  violou 1 janela = outro final.

### FASE 6 — Save e economia
Portar `save.ts` + `economia.ts`.
- **Aceite:** save persiste entre reloads; economia não permite compra inválida.

### FASE 7 — Instancing (obrigatório antes de expandir)
A Torre tem 69 draw calls. Dez andares sem instancing vão a 200+.
- **Aceite:** draw calls < 50 por andar; visual e colisão idênticos; teste
  0/12 dentro de parede repetido.

### FASE 8 — Chefes e Ato 3
Portar `chefe.ts`. Os dois chefes, as janelas, o Núcleo.
- **Aceite:** ambos os chefes derrotáveis; `caio_salvo` e `vitoria` alcançáveis.

---

## PARTE 5 — DIVISÃO DE TRABALHO ENTRE AGENTES

O trabalho é dividido em sete papéis. **Não são sete processos simultâneos** —
são sete responsabilidades que um assistente assume na ordem das dependências.

| Agente | Responsabilidade | Depende de | Entrega |
|---|---|---|---|
| **Arquiteto** | Base, módulos, portabilidade | — | Estrutura de pastas e contratos entre módulos |
| **Gameplay** | ATB, combate, armas, poderes | Arquiteto | Fases 1 e 5 |
| **IA** | Pathfinding, perseguição, flanqueio | Arquiteto | Fase 2 |
| **Mundo** | Labirinto, colisão, andares | IA | Fase 3 |
| **Progressão** | HP por andar, save, economia | Mundo | Fases 4 e 6 |
| **Performance** | Instancing, draw calls, memória | Mundo | Fase 7 |
| **QA** | Testes, viewports, evidência | todos | Aceite de cada fase |

**Regra de dependência:** nenhum agente começa antes do anterior entregar. A
ordem é Arquiteto → Gameplay → IA → Mundo → Progressão → Performance → QA
contínuo.

**O que cada agente verifica antes de passar o bastão:**
- **Arquiteto:** nenhum módulo acima de ~300 linhas; `main.ts` só orquestra.
- **Gameplay:** o ATB muda a decisão do jogador, não é enfeite.
- **IA:** 0/12 dentro de parede, sempre.
- **Mundo:** nenhuma entidade atravessa parede; sem vazamento de geometria.
- **Progressão:** andar 9 não joga igual ao andar 1.
- **Performance:** draw calls < 50 por andar.
- **QA:** 0 erros JS nos 3 viewports, evidência numérica registrada.

---

## PARTE 6 — REGRAS DE TRABALHO

1. **Compilar não é concluir.** `tsc` limpo e build OK são pré-requisitos, não
   entrega. A entrega é comportamento medido.
2. **Não inventar regra de design.** Número, texto, condição ou balanceamento
   que não existe → **parar e perguntar**.
3. **Uma fase por vez.** Não pular, não juntar. Falha → parar nela.
4. **Evidência numérica ou não aconteceu.** "Funciona" não é evidência.
5. **Módulo separado para sistema novo.** `main.ts` orquestra, não implementa.
6. **Sem alocação durante a luta.** Pool para projéteis, partículas, números.
7. **Colisão por penetração mínima.** Nunca empurrar pelo eixo errado — isso
   teleporta a entidade através da parede.
8. **Sem sombra dinâmica. Máximo 1 luz dinâmica.** Sombra do personagem é
   círculo escuro no chão.
9. **Resolução interna dinâmica 540p–720p**, escalando por FPS.
10. **Sem asset externo.** Geometria e textura procedural.
11. **Salvar no GitHub em tempo real.** Todo projeto vai para o GitHub:
    commit e push ao fim de **cada etapa** — não ao fim da fase, ao fim de cada
    passo verificável. Um passo sem push é trabalho que pode se perder. Se o
    push falhar, reportar na hora e resolver antes de continuar, não acumular
    commits locais.

    **Checklist de cada etapa:**
    - [ ] `git add -A` inclui tudo que mudou
    - [ ] mensagem de commit descreve **o que a etapa entregou** (não "wip")
    - [ ] `git push` confirmado com saída do comando (não presumir)
    - [ ] branch `main` atualizada no GitHub
12. **Nunca pedir senha ou token no chat.** Push que pede auth → parar e pedir
    conexão pelo app.

**Viewports obrigatórios:** `412×915`, `360×640`, `844×390`.

**Ambiente de teste:** Playwright com `--use-gl=angle --use-angle=swiftshader
--enable-unsafe-swiftshader`. O SwiftShader roda a 5–15 FPS e o tempo simulado
anda devagar — esperar 3–5 s por observação ou forçar estado pelo hook de debug.

---

## PARTE 7 — GITHUB EM TEMPO REAL

**Regra do usuário:** todos os projetos são salvos no GitHub em tempo real.

**O que significa "em tempo real" na prática:**

| Momento | Ação |
|---|---|
| Fim de cada passo verificável | `git add -A` + `git commit` + `git push` |
| Fim de cada fase | Push confirmado antes de declarar a fase pronta |
| Antes de mudança arriscada | Commit do estado atual, para poder voltar |
| Ao descobrir um bug | Commit da correção isolada, com o que foi medido |
| Ao iniciar uma fase nova | `git pull` para não trabalhar em cima de algo velho |

**Repositórios envolvidos:**
- `Dantiano/Torre-vermelha` — jogo publicado, continua existindo
- `Dantiano/mito-eve` — base do jogo único (repo precisa ser criado)
- o jogo único terá seu próprio repositório quando a Fase 0 começar

**Nunca:**
- Acumular vários commits locais "para subir tudo de uma vez"
- Fazer push de `node_modules`, `dist` ou arquivos de build (o `.gitignore`
  já cobre isso — verificar antes do primeiro push)
- Declarar uma fase pronta sem o push confirmado
- Pedir senha ou token no chat para autenticar

**Se o push pedir autenticação:** parar e pedir ao usuário para conectar o
GitHub pelo app. Não tentar workaround, não usar token no comando, não
continuar codando enquanto isso — a regra é tempo real, então autenticação
pendente é bloqueio de trabalho.

**Formato da mensagem de commit:**
```
feat: <o que a etapa entregou, em uma linha>

<uma linha com a evidência: o que foi medido e o valor>
```
Exemplo: `feat: pathfinding portado da Torre` / `0/12 amostras dentro de parede; caminho de 5-9 células`

---

## PARTE 8 — O QUE NÃO FAZER

- **Não** usar React no caminho da luta.
- **Não** portar o protótipo JS (`/home/user/torre-vermelha/`) — é obsoleto.
- **Não** usar a pasta `android/` (Gradle/Kotlin) — proibido pelo usuário.
- **Não** criar segunda barra de energia.
- **Não** adicionar asset externo (textura, modelo, áudio).
- **Não** expandir escopo sem corte correspondente. O escopo já cresceu três
  vezes; toda expansão nova precisa vir com o que será removido.
- **Não** afirmar FPS de hardware real a partir do headless. O SwiftShader não
  representa um aparelho.
- **Não** afirmar que algo funciona sem número medido.
- **Não** avançar de fase escondendo falha da anterior.

---

## PARTE 9 — PRIMEIRA AÇÃO

1. Ler os quatro arquivos desta pasta.
2. Confirmar as três premissas da Parte 2 com o usuário.
   (A quarta — GitHub em tempo real — não é negociável: é regra do usuário.)
3. Responder às seis decisões pendentes de
   `VIABILIDADE-NARRATIVA.md` §6 — **sem inferir nenhuma**.
4. Só então começar a Fase 0.

**Se o usuário não responder às decisões, não codifique.** As decisões mudam
arquitetura, protagonista, gênero e escopo. Chutar uma delas é garantir retrabalho.
