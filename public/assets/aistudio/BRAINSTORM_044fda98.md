# BRAINSTORM — o jogo único

> Sete agentes, sete olhares sobre o mesmo problema. Cada um contribui com o
> que sabe e aponta o que os outros não veem. Nada aqui é decisão final: é
> matéria-prima para o prompt de desenvolvimento.

---

## AGENTE 1 — Diretor de Jogo

**Pergunta que guia:** o que este jogo É, numa frase?

> Um investigador sobe um prédio onde as mitocôndrias das pessoas pararam de
> obedecer — e a cada andar a barra de tempo decide se ele atira ou se esconde.

**Três pilares:**
1. **A barra é o combate.** O ATB não é um acessório: é o ritmo do jogo. O
   jogador não atira quando quer; atira quando a barra permite. Isso obriga a
   escolher entre recarregar, curar ou atacar.
2. **O prédio é o inimigo.** A Torre já tem 10 andares nomeados com textos
   próprios. O espaço conta a história — o jogador lê o andar antes de lutar.
3. **Uma barra de energia só.** Calor (Torre) e ATP (Mito Eve) são a mesma
   coisa: energia mitocondrial. Unificar é obrigatório, não opcional.

**O que o jogo NÃO é:**
- Não é um FPS de ação rápida. Quem quer isso, joga a Torre.
- Não é um jogo de tiro com pausa opcional. A pausa é o jogo.
- Não tem dois modos de câmera. Um só, do início ao fim.

**Risco que só eu vejo:** se o ATB for lento demais, o jogador morre esperando
a barra. Se for rápido demais, vira enfeite. O número precisa ser medido, não
adivinhado.

---

## AGENTE 2 — Designer Narrativo

**Pergunta que guia:** como as duas histórias se encaixam sem contradição?

A Torre tem o **efeito** (mutantes, corpos, extração, Caio). O Mito Eve tem a
**causa** ("as mitocôndrias pararam de obedecer"). Um completa o outro.

**Proposta de costura:**
- A **Delegacia 14** é o **andar −1** da Torre — o subsolo, onde fica o teatro.
- O teatro é onde a Síndico "treinou" as mitocôndrias. Os mutantes do andar 10
  são o resultado.
- **Iara** é a investigadora que começa na delegacia e sobe. Ela já existe na
  Torre (nome no final de derrota).
- **Caio** é o técnico que sabia da causa — por isso o final `caio_salvo` é o
  mais elaborado: ele é a única pessoa que pode explicar o que aconteceu.
- A **Síndico** é a antagonista dos dois. A delegacia é uma frente dela.

**Estrutura em três atos:**
1. **Ato 1 — O teatro (Mito Eve).** Câmera fixa, uma sala, o primeiro mutante.
   O jogador aprende o ATB e descobre a causa.
2. **Ato 2 — A subida (Torre).** Dez andares, progressão, armas, chefes.
3. **Ato 3 — O Núcleo.** Caio, as janelas, o final que depende de ter respeitado
   as regras.

**O que NÃO fazer:** não explicar a causa no Ato 1. O jogador deve sair do
teatro com mais perguntas do que respostas. O texto "O vestíbulo tem um lugar
vazio no centro. Ele está esperando." já faz isso — usar esse tom.

**Risco que só eu vejo:** a Torre já tem 4 finais escritos e testados. Se o
jogo único tiver um prólogo novo, os finais precisam continuar coerentes com ele.
O final `extraido` ("VOCÊ SAIU ANTES DO FIM") só faz sentido se o jogador puder
sair antes — o que o prólogo não permite.

---

## AGENTE 3 — Arquiteto Técnico

**Pergunta que guia:** o que portar, o que reescrever, o que jogar fora?

**Base: Mito Eve.** Motivo: 2.187 linhas contra 12.501, sem React no caminho da
luta, dentro do orçamento mobile (36 draw calls, 1,3 mil triângulos), colisão
correta por penetração mínima, pool genérico, resolução dinâmica.

**Portar da Torre (sistema por sistema, testando cada um):**

| Sistema | Arquivo Torre | Esforço | Depende de React? |
|---|---|---|---|
| Pathfinding A* | `pathfinding.ts` | baixo | não |
| Labirinto procedural | `labirinto.ts` | baixo | não |
| Colisão do labirinto | `colisaoLabirinto.ts` | baixo | não |
| Progressão por andar | `progressao.ts` | baixo | não |
| Save | `save.ts` | médio | não |
| Economia | `economia.ts` | médio | não |
| Chefes | `chefe.ts` | médio | não |
| História (ANDAR_TEXTO/FINAIS) | `historia.ts` | baixo | não |

**Reescrever:** o combate. A Torre usa hitscan direto; o jogo único usa ATB.
É a única reescrita grande e é a que define o jogo.

**Jogar fora:** `App.tsx` (React), `ControlesToque.tsx`,
`PainelConfiguracoes.tsx`, o protótipo JS inteiro, a pasta `android/`.

**Decisão técnica crítica:** o ATB precisa de um **fator de tempo global**. No
modo comando, o mundo cai para ~5% da velocidade. Isso já existe no Mito Eve
(`SistemaATB.fatorTempo`) e é a peça que faz o ATB funcionar sem travar a
experiência. Não reescrever isso.

**Risco que só eu vejo:** a Torre tem 69 draw calls e sombra dinâmica. Se a
progressão de 10 andares entrar sem instanciar, o jogo estoura o orçamento
mobile no andar 3. A Fase 7 da Torre (instanciar) precisa acontecer **antes** de
portar o labirinto, não depois.

---

## AGENTE 4 — Diretor de Arte

**Pergunta que guia:** como os dois visuais viram um?

**O problema:** a Torre é industrial escura (metal, névoa vermelha). O Mito Eve
é orgânico (carne, tecido, olhos emissivos). São duas linguagens visuais.

**Solução proposta:** o prédio é industrial; o **que cresceu dentro dele** é
orgânico. O teatro do Ato 1 é a única sala orgânica — o resto do prédio é
metal, mas com crescimentos orgânicos saindo pelas paredes. A transição visual
conta a história: quanto mais alto, mais orgânico.

**Regras visuais (já validadas no Mito Eve):**
- PSX low-poly: geometria quantizada (vertex snapping), textura 16×16 com
  `NearestFilter`, névoa.
- **1 luz dinâmica.** O resto é emissive falso.
- Sombra do personagem = círculo escuro no chão.
- Paleta: a Torre já tem `tint` por andar (`0x2a1a1a` até `0x34140e`). Manter.

**Personagem:** Iara precisa de um modelo low-poly próprio. O Mito Eve tem um
jogador genérico (tronco, cabeça, pernas, braço com arma). Adicionar: cabelo,
jaula, e uma arma que muda conforme a arma equipada.

**Monstro:** o mutante do Mito Eve (tronco alongado, cristas, 4 apêndices,
olhos emissivos) é bom. A Torre tem 3 arquétipos (Perseguidor, Patrulheiro,
Pesado). São 4 criaturas diferentes — manter todas, com o mutante do teatro
como o "original" do qual as outras derivam.

**Risco que só eu vejo:** vertex snapping + textura pixelada + 36 draw calls é
um visual que depende de consistência. Um único modelo com filtro linear ou
sombra dinâmica quebra a ilusão. Precisa de um teste visual automático.

---

## AGENTE 5 — Designer de Som

**Pergunta que guia:** o que o jogador ouve quando não há música?

**Proposta:** áudio 100% procedural via WebAudio (já existe `audio.ts` na Torre
com drone, impacto, tiro). Nada de arquivo externo.

- **Drone industrial** contínuo, mais grave quanto mais alto o andar.
- **Batimento cardíaco** que acelera quando o ATB está quase cheio — o som
  comunica a mecânica antes do olho ver.
- **Passos** diferentes por superfície (metal, tecido, carne).
- **Silêncio** no modo comando. O mundo para; o som também. É o que faz o
  jogador sentir que o tempo parou.

**Regra:** o som do ATB é o som mais importante do jogo. Se o jogador não ouve
a barra encher, ele não joga — joga no escuro.

**Risco que só eu vejo:** áudio procedural em WebView Android pode ter latência
alta. Precisa de teste real em aparelho, não em headless.

---

## AGENTE 6 — QA e Performance

**Pergunta que guia:** o que vai quebrar primeiro?

**Orçamento (do Mito Eve, já validado):**
- ≤ 50 mil triângulos → hoje **1,3 mil**
- < 50 draw calls → hoje **36**
- ≤ 1 luz dinâmica → hoje **1**
- Resolução interna 540p–720p dinâmica

**O que vai estourar:** o labirinto da Torre. Ela tem 69 draw calls com um
andar. Dez andares com instanciation ausente vai para 200+. **A Fase 7 da Torre
precisa vir antes da expansão.**

**Testes obrigatórios por fase (do protocolo):**
- `tsc --noEmit` → 0 erros
- `vite build` → OK
- Playwright nos 3 viewports (412×915, 360×640, 844×390) → 0 erros JS
- Evidência numérica do comportamento novo

**Testes específicos deste jogo:**
- ATB: medir tempo de carga e confirmar que o modo comando congela o mundo
- Pathfinding: repetir o teste **0/12 dentro de parede** da Torre
- Colisão: nenhuma entidade atravessa parede em nenhum dos 10 andares
- Memória: geometrias não vazam entre andares (a Torre já teve esse bug,
  corrigido com `dispose()`)

**Risco que só eu vejo:** o SwiftShader do ambiente de teste roda a 5–15 FPS e o
tempo simulado anda devagar. Um teste que espera 1 s não vê nada. Todo teste de
combate precisa de espera longa ou de forçar estado pelo hook.

---

## AGENTE 7 — Produtor

**Pergunta que guia:** o que cortar quando faltar tempo?

**Escopo realista:**
- **Vertical slice primeiro:** 1 andar completo (o teatro) com ATB, 1 arma,
  1 mutante, 1 poder, vitória e derrota. Isso é ~2.500 linhas.
- **Depois:** portar pathfinding + labirinto + 3 andares. ~1.500 linhas.
- **Depois:** progressão, save, economia, 10 andares. ~2.000 linhas.
- **Só no final:** chefes, os 4 finais, o Ato 3.

**O que cortar se faltar tempo:**
1. Os 10 andares → 5 andares (o jogo continua coerente)
2. As 6 armas → 3 armas
3. Os 4 finais → 2 finais (vitória e derrota)
4. O Ato 3 → terminar no andar 5

**O que NÃO cortar:**
- O ATB (é o jogo)
- A unificação Calor/ATP (é a coerência)
- O orçamento mobile (é o alvo)
- A evidência numérica (é como sabemos que funciona)

**Risco que só eu vejo:** o escopo já cresceu três vezes nesta conversa
(7 fases → 10 fases → fusão de projetos). Cada expansão adicionou trabalho sem
remover nada. A próxima expansão precisa vir com um corte correspondente.

---

## Síntese dos sete agentes

| Agente | Contribuição central |
|---|---|
| Diretor de Jogo | A barra é o combate; uma barra de energia só |
| Narrativo | A delegacia é o andar −1; Iara sobe; Caio é a causa |
| Arquiteto | Base no Mito Eve; portar 8 sistemas; reescrever só o combate |
| Arte | O prédio é metal, o que cresceu nele é orgânico |
| Som | O batimento cardíaco comunica o ATB |
| QA | A Fase 7 da Torre precisa vir antes da expansão |
| Produtor | Vertical slice primeiro; toda expansão vem com corte |

**Convergência:** os sete concordam em três pontos — (1) base no Mito Eve,
(2) ATB como sistema central, (3) Calor e ATP são a mesma barra. Esses três
viram a premissa do prompt de desenvolvimento.
