# VIABILIDADE NARRATIVA — Torre Vermelha × Mito Eve

> Pergunta original: é viável mesclar os dois jogos **com coerência narrativa**?
> Este documento responde com o que já está escrito nos dois projetos, sem
> inventar história nova. Onde falta decisão do autor, está marcado como
> **DECISÃO**.

---

## 1. O que cada jogo já diz

### Torre Vermelha (`tv-github/src/torre/historia.ts`)
- **Protagonista:** Iara (nome aparece no final de derrota).
- **Antagonista:** a **Síndico** — corporação que "arquiva o corpo" e "descarta"
  coisas no depósito.
- **Personagem a salvar:** **Caio**, no andar 10. O final `caio_salvo` depende de
  não atirar nas janelas sinalizadas da luta.
- **Espaço:** prédio de 10 andares nomeados — SÓTÃO, CORREDOR, PÁTIO, LABIRINTO,
  VESTÍBULO, DEPÓSITO, PONTE, CALABOUÇO, OBSERVATÓRIO, NÚCLEO.
- **Textos de andar já escritos:** "O saguão cheira a ferro molhado." ·
  "O corredor repete o mesmo letreiro." · "O pátio interno nunca viu sol." ·
  "O labirinto foi montado por alguém que sabia onde você ia." · "O vestíbulo tem
  um lugar vazio no centro. Ele está esperando." · "O depósito guarda o que a
  Síndico descartou."
- **Finais:** `extraido` ("VOCÊ SAIU ANTES DO FIM. A TORRE CONTINUA LÁ EM CIMA,
  VERMELHA, ESPERANDO.") · `derrota` ("A IARA CAIU. A SÍNDICO ARQUIVA O CORPO NO
  VIGÉSIMO OITAVO ANDAR.") · `caio_salvo` ("VOCÊ NÃO ATIROU NAS JANELAS. CAIO
  PISCOU UMA VEZ, DEPOIS OUTRA…") · `vitoria` ("O CHEFE 10 CAIU. A TORRE RESPIRA.
  O RÁDIO AINDA NÃO RESPONDE.").

### Mito Eve (`mito-eve/src/ui/telas.ts`)
- **Protagonista:** um investigador, **sem nome**.
- **Local:** "Delegacia 14, 02h40." — uma delegacia com um teatro no subsolo.
- **Gatilho:** "As mitocôndrias pararam de obedecer." / "Algo no teatro não é
  mais humano."
- **Ameaça:** mutante mitocondrial, com IA de perseguição.
- **Poderes:** Cura Mitocondrial e Disparo de Energia, pagos em **ATP**.
- **Espaço:** **uma sala**.

---

## 2. Pontos de convergência reais

Não são parecidos por acaso — há quatro eixos que já coincidem nos textos:

| Eixo | Torre | Mito Eve | Convergência |
|---|---|---|---|
| **Mutações biológicas** | inimigos e chefes mutantes | "mitocôndrias pararam de obedecer" | **direta** — a Torre nunca explica a causa; o Mito Eve explica |
| **Corporação/hostil institucional** | a Síndico | delegacia (instituição) | **parcial** — a Torre nomeia, o Mito Eve não |
| **Horror científico** | sim | sim | **direta** |
| **Um edifício fechado** | prédio de 10 andares | delegacia com teatro | **direta** — ambos são "subir/entrar e não sair" |

**O eixo mais forte:** a Torre tem o *efeito* (mutantes, corpos, extração) e o
Mito Eve tem a *causa* (mitocôndrias desreguladas). Um explica o outro sem
contradição. Isso é uma ponte narrativa legítima, não uma forçação.

---

## 3. Conflitos que a mesclagem precisa resolver

| Conflito | Torre | Mito Eve | Gravidade |
|---|---|---|---|
| **Protagonista** | Iara, nomeada | sem nome | **DECISÃO** — não dá para ter dois |
| **Antagonista** | Síndico | nenhum nomeado | **DECISÃO** — a Síndico pode ser a de ambos |
| **Escala de espaço** | 10 andares | 1 sala | **DECISÃO** — define o tamanho do jogo |
| **Sistema de combate** | FPS, hitscan direto | ATB com modo comando | **bloqueante** — incompatíveis no mesmo modo |
| **Câmera** | primeira pessoa | fixa por zonas | **bloqueante** — idem |
| **Tom** | ação/sobrevivência | investigação/horror | médio |

Os dois últimos são **bloqueantes**: não existe jeito de ter FPS e ATB com câmera
fixa no mesmo modo de jogo sem um dos dois virar enfeite. Isso é decisão de
gênero, não de código.

---

## 4. Opções de mesclagem narrativa

### Opção 1 — A delegacia é o prólogo da Torre
O Mito Eve vira o **andar 0**: a delegacia/teatro fica no subsolo do prédio da
Torre. O jogador começa no teatro (câmera fixa, ATB, o mutante), descobre a
causa mitocondrial, e sobe os 10 andares (FPS, progressão, Caio).
- **Coerência:** alta — a causa (Mito Eve) precede o efeito (Torre).
- **Custo:** dois sistemas de câmera/combate no mesmo jogo. Exige transição
  clara (ex.: o prólogo é "modo investigação", o resto é "modo ação").
- **Risco:** o jogador pode achar que são dois jogos colados.

### Opção 2 — Um jogo, um gênero: horror em 1ª pessoa com ATB
A Torre vira o jogo; o ATB e o horror do Mito Eve entram como **camada de
combate**. A câmera é primeira pessoa (Torre), mas a barra ATB decide quando o
jogador pode atirar (Mito Eve). A progressão de 10 andares fica.
- **Coerência:** alta — um só modo de jogo.
- **Custo:** reescrever o combate da Torre (hoje hitscan direto) para ATB.
- **Risco:** o ATB pode deixar o FPS lento demais para quem quer ação.

### Opção 3 — Um jogo, um gênero: ARPG de horror com progressão
O Mito Eve vira o jogo; a progressão, o save, a economia e os 10 andares da
Torre entram. A câmera fixa por zonas e o ATB ficam.
- **Coerência:** alta — um só modo de jogo.
- **Custo:** portar ~5 sistemas da Torre (pathfinding, labirinto, progressão,
  save, economia) e expandir de 1 sala para N andares.
- **Risco:** o Mito Eve hoje tem 2.187 linhas contra 12.501 da Torre; é o
  caminho de maior construção.

### Opção 4 — Dois jogos, um universo
Não mesclar mecânica. A Torre e o Mito Eve ficam separados, conectados por
lore (a Síndico, as mitocôndrias, o edifício).
- **Coerência:** alta narrativamente, nula em jogabilidade.
- **Custo:** zero de fusão; só documentar a conexão.
- **Risco:** não é "um jogo", que é o que foi pedido.

---

## 5. Veredito de viabilidade

**Narrativamente: VIÁVEL.** Os dois já falam a mesma língua — horror
científico, corporação hostil, mutação, edifício fechado. A Torre tem o efeito,
o Mito Eve tem a causa. Não há contradição entre as histórias; há uma lacuna
que uma completa na outra.

**Mecanicamente: SÓ VIÁVEL com um dos dois sistemas sacrificado.** FPS e ATB com
câmera fixa não coexistem no mesmo modo de jogo. Alguém tem de ceder.

**Recomendação:** **Opção 3** se a prioridade é coerência de experiência (um
jogo só, sem seams), ou **Opção 1** se a prioridade é reaproveitar o máximo do
que já existe. A Opção 2 é a mais ambiciosa e a de maior risco de balanceamento.

---

## 6. DECISÕES PENDENTES (o autor precisa responder)

1. **Quem é o protagonista?** Iara (Torre) ou um investigador sem nome (Mito Eve)?
2. **A Síndico é a antagonista dos dois?** Se sim, o Mito Eve precisa de um
   nome para a instituição da delegacia.
3. **O Caio existe no jogo único?** Ele é o núcleo do final `caio_salvo`, que é
   o final mais elaborado que já foi escrito.
4. **O ATB existe no jogo único?** Esta resposta define o gênero (ARPG vs FPS).
5. **Uma sala ou dez andares?** Define o escopo total.
6. **O teatro da delegacia é o mesmo palco do andar 5 da Torre?** Os dois têm
   um palco/teatro — pode ser a mesma cena ou duas cenas separadas.

**Nenhuma dessas respostas deve ser inferida pelo assistente.** São regra de
design que muda o resultado.
