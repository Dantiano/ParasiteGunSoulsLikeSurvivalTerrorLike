# ESTADO — Mito Eve × Torre Vermelha

> Atualizado após conclusão da Fase 2 + 12 técnicas visuais/áudio leves (2026-12-28).

## O que existe neste repositório
- **Base:** Vite + TypeScript + Three.js (`src/core/`, `src/world/`, `src/entities/`, `src/combat/`, `src/input/`, `src/ai/`, `src/ui/`).
- **Fase 1 concluída localmente:** Teatro/Subsolo (Andar -1 da Delegacia 14) com fenda revelando a **Torre Vermelha** (halo carmesim + farol pulsante), refletor com feixe ancorado, cortinas drapeadas, fita policial listrada, Iara em 1ª pessoa (pistola com duas mãos/mangas, blowback, respiração, corrida e recarga com carregador), mutante Lanterninha (braço direito anatômico gigante, ombro fechado, sem z-fighting), controles completos (Touch multitoque + Teclado/Mouse com Pointer Lock + Gamepad Bluetooth/USB), troca automática, remapeamento, áudio procedural, morte, vitória e reinício.
- **Fase 2 concluída localmente:** Pathfinding **A* octil** (`src/ai/pathfinding.ts`, grade `0.5 m`, prevenção de corte diagonal de quinas, snap para célula caminhável mais próxima, desacoplado de React/Three.js). O mutante deixou de andar em linha reta e agora contorna pilares e fileiras de poltronas com recálculo a cada `0.22 s` (ou se Iara andar `> 0.55 m`).
- **Pacote visual/áudio leve (12/12 concluídos localmente):** Color grade unificado, ruído procedural, bump map reutilizando texturas `64×64`, roughness map, luzes práticas (fluorescentes falhando + emergência vermelha), AO falso pre-calculado, light baking em vertex colors, partículas de poeira/névoa no pool zero-GC, bloom leve seletivo aditivo (`Bloom leve` no menu), **Trim Sheet único `256×128`** (`49 → 45` dc), frustum culling auditado + matrizes estáticas congeladas e áudio por síntese com passos, zumbido de fluorescente e controle real de volume (`Som/Perf.`).
- **Orçamento verificado (`844×390`, `bloomLeve: true`):** **`45` draw calls** (limite `< 50`; **`42` dc** com `Bloom leve` desligado), **`3.978` triângulos**, **`0` sombras dinâmicas**, **`1` luz dinâmica**, `0` erros JS / `0` avisos no console.
- **Testes:** `15/15` unit tests (`src/combat/rules.test.ts` + `src/ai/pathfinding.test.ts`), `tsc --noEmit` = `0` erros, `vite build` OK, média A* = `0.26 ms` por consulta.
- **Nota de FPS:** Headless Chromium usa SwiftShader com `fenceSync` + `setTimeout(80)` (`~12.5 FPS` teto estável após `smoothedFps` decair de `60`). Celular físico real = **não testado**.

## Evidência Fase 2 (Playwright headless)
- **Desvio de pilar (`-4.6, 2.55 → -2.0, 4.4`):** `8` células (`7` waypoints, dentro de `5–9`), **`0/12` amostras dentro de paredes**, `43` draw calls.
- **Desvio de bloco de poltronas (`-5.0, 2.55 → -5.0, 8.6`):** `20 → 17` waypoints em `1.6 s`, mutante deslocou `(-5.0, 2.55) → (-3.32, 2.78)` rumo ao corredor central, **`0/12` amostras dentro de paredes**, **velocidade real `3.45 m/s` vs alvo `3.55 m/s`**.
- **Viewports verificados:** `844×390` (`45` dc, `3.978` tris, `scrollOverflowPx=0` em `Som/Perf.`), `640×360` (`scrollOverflowPx=0` em `Som/Perf.`), `412×915` (`39` dc), `360×640` (`39` dc).

## Cobertura de testes de controle
- **Touch multitoque simulado (`844×390`):** andar + mirar + atirar simultâneos (`z 7.4→5.33`, `yaw 0→-0.467`, `mun 8→7`).
- **Paisagem pequeno (`640×360`):** `0` scroll, `0` botões cortados, `37` draw calls.
- **Tablet paisagem (`1024×768`):** `0` scroll, `35` draw calls.
- **Menu de Opções (`844×390`):** `scrollOverflowPx: 0` (6 abas compactas, sem cortar sliders, sem Mira Assistida).
- **Gamepad hot-plug (simulado em JS):** conectou, moveu/girou câmera, desconectou sem pausar.
- **Não testado fisicamente:** gamepad Bluetooth/USB real, celular dobrável físico e Pointer Lock nativo em desktop fora do iframe/headless.

## Bloqueios pendentes
- **GitHub push:** `https://github.com/Dantiano/mito-eve` retorna `404` e não há credenciais configuradas no terminal. Commits estão salvos no git local (`main`). Criar o repositório público `Dantiano/mito-eve` (sem README) e conectar pelo painel GitHub para enviar o push.
