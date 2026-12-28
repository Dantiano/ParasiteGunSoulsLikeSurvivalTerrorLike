# NOTAS — Diário de Desenvolvimento

## Fase 1 — Vertical slice em primeira pessoa (Teatro / Subsolo)
**Data:** 2026-12-28

### O que foi construído
- Arquitetura modular em `src/core/`, `src/world/`, `src/entities/`, `src/combat/`, `src/input/`, `src/ui/`.
- Combate em primeira pessoa em tempo real (**sem ATB, sem turnos, sem pular, sem agachar**).
- Sala única **Delegacia 14 · 02h40 · Andar -1 (Teatro no Subsolo)** com geometria mesclada (`mergeGeometries`) e `InstancedMesh`, texturas procedurais PS1 (`NearestFilter`), **0 sombras dinâmicas** e **1 única luz dinâmica**.
- Mutante mitocondrial composto com IA (`chase → windup → active → recover → stagger → ko`), aviso visual (anel vermelho + emissive) e sonoro (Web Audio procedural).
- Controles estilo COD Mobile + teclado/mouse + menu de opções completo salvo em `localStorage`.
- Hook de teste `window.__mito` usando arrow functions.

### Evidência medida (após correção de batching e retrato)
- **Testes unitários (`npx --yes tsx --test src/combat/rules.test.ts`):** `8/8` passando (morte em 4 golpes, i-frames da esquiva, atraso de regeneração de ATP, recarga lenta, cura/energia com cooldown, máquina de estado do mutante, colisão AABB por penetração mínima, raycast esfera).
- **TypeScript (`tsc --noEmit`):** `0` erros.
- **Build (`vite build`):** OK.
- **Playwright (headless Chromium, SwiftShader, `0` erros JS, `0` warnings):**
  - `412×915` (título): `drawCalls = 28`, `tris = 2576`, `scrollX = 0`, `scrollY = 0`.
  - `412×915` (jogando): `drawCalls = 29`, `tris = 2636`, `scrollX = 0`, `scrollY = 0`.
  - `360×640` (jogando): `drawCalls = 29`, `tris = 2636`, `scrollX = 0`, `scrollY = 0`.
  - `844×390` (jogando, antes do batching era `52`): **`drawCalls = 33`**, `tris = 2684`, `scrollX = 0`, `scrollY = 0`.
  - Combate real verificado via `window.__mito`:
    - Headshot pistola: Mutante `180 → 148` (`-32`), munição `8 → 7`.
    - Disparo de Energia na cabeça: Mutante `148 → 57` (`-91`), ATP `100 → 72` (`-28`).
    - Dano em Iara: `100 → 55` (`-45`).
    - Cura Mitocondrial: `55 → 90` (`+35`), ATP `72 → 52` (`-20`).
    - Derrota e reinício: `100 → 0` → modal `Iara Caiu` → `iniciar()` → `playing:100:180`.

### Correções feitas após inspeção visual (Rodada 1 → Rodada 5)
1. Geometria do teatro, pistola e mutante mescladas (`52 → 33–43` draw calls em `844×390`, abaixo do limite de `50`).
2. Pistola em primeira pessoa reposicionada dinamicamente por `aspect` e evoluída com **duas mãos/mangas**, blowback do ferrolho, respiração idle, inclinação ao correr e recarga com carregador removível.
3. Teatro no Subsolo com **fenda aberta para a Torre Vermelha** (halo carmesim + farol pulsante + janelas), **cortinas vermelhas drapeadas**, **fita policial listrada ancorada** nos pilares/paredes e **feixe de holofote saindo de refletor físico** no teto.
4. Mutante `LANTERNINHA` ajustado para braço direito anatômico gigante (esquerda do espectador), ombro esquerdo fechado, frisos dourados sem z-fighting e respiração pesada no idle.
5. Controles completos: Touch multitoque (`touch.identifier` próprio, `USAR`, tamanho/posição/transparência), Teclado/Mouse (Pointer Lock + fallback, sensibilidade separada, `E` usar, `Q/F` poderes), Gamepad Bluetooth/USB (zona morta radial, vibração opcional, conexão/desconexão sem pausar), troca automática de ícones/dicas e menu compacto em `844×390` (`scrollOverflowPx: 0`, sem `Mira Assistida`).
6. Evidência final: `vite build` OK, `tsc --noEmit` = `0` erros, `10/10` unit tests, Playwright com `0` erros / `0` avisos (`844×390` título `35` dc / `3.212` tris, jogando `43` dc / `3.456` tris, `640×360` `40` dc / `3.420` tris, `412×915` `38` dc / `3.396` tris, headshot `180 → 148`, munição `8 → 7`).

### Pendente
- **GitHub:** repositório `Dantiano/mito-eve` ainda retorna HTTP `404` e este ambiente não tem autenticação git; conectar pelo painel GitHub para enviar os commits locais (`main`).
- **Não testado fisicamente:** gamepad Bluetooth/USB real, celular dobrável físico e Pointer Lock nativo fora do iframe/headless.
- **Próximas fases (ainda não iniciadas):** labirinto procedural, 10 andares, progressão, economia/DNA, roguelike (1 mutação entre 3), save e chefes.

## Fase 2 — Pathfinding A* octil
**Data:** 2026-12-28

### O que foi construído
- Módulo puro `src/ai/pathfinding.ts` (zero React/Three.js): grade de navegação `0.5 m` construída sobre paredes e AABBs reais infladas por `mutanteRaio = 0.56 m`, heurística octil com min-heap, bloqueio de corte diagonal de quinas, snap para célula caminhável mais próxima (caso Iara encoste em área estreita), verificador `countPathSamplesInsideWalls` e `hasClearWalkSegment`.
- Integração em `src/combat/game.ts`: recálculo throttled (`0.22 s` ou deslocamento do jogador `> 0.55 m`), navegação por waypoints quando há obstáculo entre mutante e Iara (linha direta quando livre), orientação do mutante pela direção de contorno e limpeza do caminho em `resetEntities()`.
- Hook `window.__mito` estendido com `monstroCaminho()`, `monstroCaminhoLen()`, `monstroVelocidade()`, `monstroVelocidadeAlvo()`, `monstroAmostrasNaParede(12)`, `recalcularCaminho()` e `forcarMutantePos(x, z)`.

### Evidência medida
- **Unit tests (`npx --yes tsx --test src/combat/rules.test.ts src/ai/pathfinding.test.ts`):** `15/15` passando (`0.26 ms` por consulta A* em média — 100 consultas em `26.4 ms`).
- **Build & TypeScript:** `vite build` OK, `tsc --noEmit` = `0` erros.
- **Playwright (headless Chromium, SwiftShader, `0` erros JS, `0` avisos):**
  - Pilar (`-4.6, 2.55 → -2.0, 4.4`): `8` células (`7` waypoints, dentro de `5–9`), **`0/12` amostras dentro de paredes**, `43` draw calls.
  - Poltronas traseiras (`-5.0, 2.55 → -5.0, 8.6`): `20 → 17` waypoints em `1.6 s`, mutante saiu de `(-5.0, 2.55)` para `(-3.32, 2.78)` contornando rumo ao corredor central, **`0/12` amostras dentro de paredes**, **velocidade real `3.45 m/s` vs alvo `3.55 m/s`**.
  - Viewports: `844×390` (`43` dc, `3.456` tris, `scroll=0`), `412×915` (`39` dc, `3.408` tris, `scroll=0`), `360×640` (`39` dc, `3.408` tris, `scroll=0`).
  - Screenshots: `r6-pathfinding-844x390.png` (mutante contornando o pilar rumo ao corredor central), `r6-play-412x915.png`.

## Técnicas Visuais e Áudio Leve (Itens 1 → 12)
**Data:** 2026-12-28 · **Viewport:** `844×390` paisagem (headless Chromium + SwiftShader, `0` erros JS / `0` avisos)

| # | Técnica | Commit | Draw Calls | Tris | FPS (SwiftShader)* |
|---|---------|--------|------------|------|--------------------|
| 0 | Baseline | `32097c9` | 43 | 3.456 | 31 |
| 1 | Color Grade | `924fdd9` | 43 (0) | 3.456 | 34 |
| 2 | Procedural Noise | `13a2b35` | 43 (0) | 3.456 | 29 |
| 3 | Bump Map leve (`64×64` reusada) | `c619bcf` | 43 (0) | 3.456 | 29 |
| 4 | Roughness Map | `cfdf939` | 43 (0) | 3.456 | 37 |
| 5 | Practical Lights (fluoresc. + emerg.) | `6ca2379` | 45 (+2) | 3.576 | 31 |
| 6 | AO falso pré-calculado | `b911a8d` | 46 (+1) | 3.592 | 37 |
| 7 | Light Baking (vertex colors) | `a49947c` | 46 (0) | 3.956 | 34 |
| 8 | Partículas ambiente no pool zero-GC | `f184e61` | 46 (0) | 3.956 | 40 |
| 9 | Bloom leve seletivo (opção menu) | `8e851fb` | 49 (+3) | 3.978 | 34 |
| 10 | Trim Sheet único `256×128` | `dcde83e` | **45 (-4)** | 3.978 | 16 (pós-start) |
| 11 | Frustum Culling + matrizes estáticas | `a114a31` | **45 (0)** | 3.978 | 12 (estabilizado) |
| 12 | Áudio síntese (passos + hum + vol.) | `0b8e3b2` | **45 (0)** | 3.978 | 12 (estabilizado) |

*\*Em software WebGL (SwiftShader), `engine.ts` agenda frames com `fenceSync` + `setTimeout(cb, 80)` (`~12.5 FPS` de teto real após o EMA `smoothedFps` decair de `60`). Leituras curtas (Itens 0–9) pegaram o EMA ainda descendo; leituras longas (`3.5 s`, Itens 11–12) atingiram o teto do timer. **Celular físico real = não testado.***

### Verificações finais
- **`Bloom leve` funcional no menu (`Gráficos`):** ligado = **`45` dc**, desligado = **`42` dc (`-3` dc ao vivo)**.
- **`Volume geral` funcional no menu (`Som/Perf.`):** padrão `0.75` → alterado para `0.40`, salvo em `localStorage`, **`scrollOverflowPx: 0`** em `844×390` e `640×360`.
- **Testes:** `15/15` unit tests (`rules.test.ts` + `pathfinding.test.ts`), `tsc --noEmit` = `0` erros, `vite build` OK.
- **Restrições preservadas:** zero HDRI, zero reflexo de asfalto/água, zero SSS, zero volumetria pesada, zero DoF, zero motion blur, zero sombra dinâmica macia, zero `EffectComposer`.

## Sub-etapas de Fundação (Fases 3, 4, 5, 6 e 8-base)
**Data:** 2026-12-28 · **Objetivo:** preparar todos os módulos puros da campanha antes da integração principal (sem alterar nem quebrar o vertical slice jogável da Fase 1).

| Sub-etapa | Módulos | Commit | Evidência medida |
|---|---|---|---|
| Fase 3 (Labirinto + Colisão + Mesh) | `src/world/labirinto.ts`, `colisaoLabirinto.ts`, `andarMesh.ts` | `667a5c0` | `8×8` determinístico 100% conexo, **`0/12` amostras na parede** com A*, anti-tunneling em passo de `15 m`, **`4` draw calls/andar** (`InstancedMesh` + Trim Sheet) + `dispose()` |
| Fase 4 (Progressão 1..10) | `src/game/progressao.ts` | `99b3960` | Andar 1 = `FASE1_BALANCE`, Patrulheiro no andar `4`, chefes `5`/`10`, TTK andar `10` ≥ `2.5 s` mesmo com arma `+75%` |
| Fase 5 (História & 4 Finais) | `src/game/historia.ts` | `f98118b` | `ANDAR_TEXTO` (1..10) com `4` janelas do Caio; 4/4 respeitadas → `caio_salvo`, 1 violada → `vitoria`, morte → `queda`, fuga → `sobrevivencia` |
| Fase 6 (Economia & Save) | `src/game/economia.ts`, `save.ts` | `fc0b31d` | Bloqueia saldo negativo, item inválido e rank máximo; save versionado (`mito_eve_save_v1`) tolerante a JSON corrompido |
| Fase 8-base (Chefes) | `src/game/chefe.ts` | `34a2921` | `sindica_prototipo` (andar 5) e `nucleo` (andar 10), janela vulnerável `2×` dano e `stagger` |

- **Suíte total:** **`29/29` testes unitários passando**, `tsc --noEmit` = **`0` erros**, `vite build` OK.


