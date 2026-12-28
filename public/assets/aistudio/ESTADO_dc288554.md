# ESTADO — o que existe hoje

> Documento de transferência. Um chat novo começa sem memória: leia este
> arquivo primeiro, depois PROTOCOLO.md, depois VIABILIDADE-NARRATIVA.md.
> Data de referência: 2026-12-24.

## Inventário medido

| Projeto | Pasta | Linhas | Arquivos | Git | Build TS |
|---|---|---|---|---|---|
| Protótipo JS (origem) | `/home/user/torre-vermelha/` | 3.280 | 18 .js | **nenhum** | — |
| Torre Vermelha (TS) | `/home/user/tv-github/` | 12.501 | 30 .ts/.tsx | 2 commits | **0 erros** |
| Mito Eve (TS) | `/home/user/mito-eve/` | 2.187 | 17 .ts | 1 commit | **0 erros** |

Remotes:
- Torre: `https://github.com/Dantiano/Torre-vermelha.git` (público, branch `main`)
- Mito Eve: `https://github.com/Dantiano/mito-eve.git` — **repositório não existe** (API 404) e **push bloqueado por falta de autenticação**

## Protótipo JS — obsoleto, não mexer

`/home/user/torre-vermelha/` tem 18 módulos JS. **Nenhum é exclusivo**: todos
foram migrados para TS. Zero valor novo. A pasta `android/` (Gradle/Kotlin)
viola a regra do projeto ("nada de Kotlin ou Gradle") e não deve ser usada.

**Ação: arquivar. Não portar nada daqui.**

## Torre Vermelha — conteúdo maduro, arquitetura pesada

**O que é:** FPS de ação, 10 andares de labirinto procedural, React + Three.js.

**Pronto e verificado:**
- Migração JS → TS completa
- Abertura cinematográfica (`intro.ts`, 5 cenas, 11,61 s)
- Pathfinding A* octil (`pathfinding.ts`) — **0/12 amostras dentro de parede**
- Fase 1: modal responsivo (3 viewports medidos)
- Fase 2: `ANDAR_TEXTO` + 4 finais ligados
- Fase 3: bússola de objetivo (**0,675 µs/frame**)
- Fase 4: progressão (`progressao.ts`) + Patrulheiro no andar 4

**Pendente (fases 5–10 do plano original, CONGELADAS):**
F5 arsenal/calor · F6 limpeza de imports · F7 draw calls · F8 base+bônus ·
F9 poderes do Calor · F10 anel de alcance.

**Problemas conhecidos:**
- **69 draw calls** contra o limite de 50 do alvo mobile
- Sombra dinâmica ligada (proibida no alvo mobile)
- React no caminho da luta (`App.tsx` faz HUD, modal, config, telas)
- 2 imports órfãos em `main.ts` (`verificarResultadoPartida`, `ANDAR_CHEFE5`)

**Sistemas portáveis (autocontidos, sem React):**
`pathfinding.ts` · `progressao.ts` · `save.ts` · `economia.ts` · `labirinto.ts` ·
`cartas.ts` · `chefe.ts` · `historia.ts` (ANDAR_TEXTO/FINAIS) · `colisaoLabirinto.ts`

**Colisão da Torre está CORRETA** — resolve por eixo (`soX` → `soZ` → para),
não teleporta. Verificado em 2026-12-24.

## Mito Eve — arquitetura limpa, conteúdo mínimo

**O que é:** ARPG de horror, UMA sala, câmera fixa por zonas, Three.js puro.

**Pronto e verificado (Playwright, 0 erros JS):**
- Abre sem tela branca; título "MITO EVE"
- Câmera fixa com 4 ângulos por zona, transição interpolada
- Jogador com joystick virtual + WASD
- Monstro persegue (17,99 m → 11,92 m em 4 s)
- ATB enche, modo comando (mundo a 5%), tiro = 18 dano
- Cura Mitocondrial (+35 HP, 20 ATP) · Disparo de Energia (52 dano, 28 ATP)
- Vitória (9 tiros) e derrota confirmadas
- 3 viewports: canvas correto, joystick presente, **scroll 0**
- **1,3 mil triângulos · 36 draw calls · 1 luz dinâmica**

**Pendente:**
- Push bloqueado (repo não existe + sem auth)
- Monstro persegue **em linha reta** — não tem pathfinding
- Uma sala só; sem progressão, sem save, sem economia
- Sem áudio

**Arquitetura (a referência positiva):**
```
src/core/      engine · math(AABB) · pool · psx
src/world/     sala · camera
src/entities/  jogador · monstro
src/combat/    atb · arma · poderes · efeitos
src/ui/        hud · telas
src/input/     teclado · joystick
```
Nenhum módulo acima de ~250 linhas. `main.ts` só amarra.

## O que falta para decidir

A direção do jogo único (A/B/C/D) **não foi decidida**. Recomendação registrada:
**A — Mito Eve como base**, portando os sistemas maduros da Torre.
Ver `VIABILIDADE-NARRATIVA.md` para a ponte entre as duas histórias.
