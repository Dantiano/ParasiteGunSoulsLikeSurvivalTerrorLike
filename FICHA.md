# FICHA — Mito Eve × Torre Vermelha (Fase 1)

> Estado atual das regras implementadas em código (`src/core/config.ts`, `src/combat/rules.ts`).

## Conceito Travado
- **Gênero:** Ação e terror de sobrevivência em primeira pessoa (estilo Resident Evil Gun Survivor moderno).
- **Sem ATB e sem turnos:** combate 100% em tempo real.
- **Espaço da Fase 1:** Delegacia 14 — 02h40 — Andar -1 (Teatro no Subsolo), `16 m × 22 m × 5,4 m`, com palco elevado, cortinas vermelhas, pilares de cobertura, fileiras laterais de poltronas (corredor central aberto), crescimentos orgânicos na base e 2 caixas de munição (`+6` cada).
- **Protagonista:** Iara (investigadora).
- **Frase central:** *"As mitocôndrias pararam de obedecer."*

## Números Atuais da Fase 1 (editáveis em `src/core/config.ts`)
| Parâmetro | Valor | Observação |
|---|---|---|
| Vida de Iara | `100` | Morre em 4 golpes cheios do mutante (`30` dano/golpe) |
| Velocidade andar / correr / mirar | `3,3 / 5,8 / 2,1 m/s` | Sem pular e sem agachar |
| ATP (barra única) | `100` | Regenera `12/s` após `1,05 s` de atraso |
| Correr (ATP) | `19 ATP/s` | — |
| Esquiva | `24 ATP`, `0,34 s`, `0,25 s` i-frames, `11,8 m/s`, cooldown `0,55 s` | Cancela recarga |
| Pistola 9mm | `18` dano (`1,75×` = `32` headshot), pente `8`, reserva `24`, cadência `0,36 s`, recarga `1,9 s` | Quase sem ajuda de mira |
| Cura Mitocondrial (`F` / `LB`) | `+35 HP`, `20 ATP`, cooldown `9,5 s` | Tempo real |
| Disparo de Energia (`Q` / `RB`) | `52` dano (`91` headshot), `28 ATP`, cooldown `5,0 s` | Interrompe (stagger) o mutante |
| Mutante Lanterninha | `180 HP`, `30` dano, vel. `3,55 m/s`, aviso `0,52 s`, ativo `0,16 s`, recuperação `0,72 s` | Braço direito gigante, telegraph visual/sonoro |

## Controles (Touch + Teclado/Mouse + Gamepad)
- **Touch:** multitoque real (`touch.identifier` por controle), joystick esquerdo (borda = correr), arraste direito, botões `ATIRAR`, `MIRA`, `ESQ`, `REC`, `PODER`, `CURA`, `USAR` e tiro esquerdo opcional.
- **Teclado e Mouse:** `WASD`/setas mover, `Shift` correr, `Espaço` esquivar, Pointer Lock ao clicar (com fallback seguro), esquerdo atira, direito/`V` mira fechada, `R` recarregar, `E` interagir, `Q` energia, `F` cura, `Esc`/`P` pausa, `M` mudo.
- **Gamepad Bluetooth/USB:** analógico esquerdo move/corre, direito olha/mira (zona morta radial configurável), `RT` atira, `LT` mira, `A/×` interagir, `B/○` esquivar, `X/□` recarregar, `LB/RB` cura/energia, `Start` pausa.
- **Opções salvas em `localStorage` (`mito_eve_options_v1`):**
  - Controles: sensibilidade mouse e touch separadas (olhar/mirar), modo da mira (segurar/travar), inverter Y, correr automático, vibração opcional (sem `Mira Assistida`).
  - Touch: tamanho, posição X/Y, transparência, botão atirar esquerdo.
  - Gamepad: sensibilidade, zona morta (`5%–40%`), inverter Y controle e remapeamento de botões.
  - Teclas: remapeamento de ações e restauração de padrão.
  - Gráficos & Desempenho: qualidade, FOV (`60°–95°`), balanço, tremida, partículas/névoa, FPS alvo (`30`/`60`), resolução (`540p`/`720p`/`auto`), desempenho automático.
