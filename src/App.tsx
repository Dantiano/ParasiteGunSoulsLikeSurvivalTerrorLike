/**
 * Shell React fino: monta o canvas Three.js em container isolado (sem desmontar no HUD)
 * e sincroniza as telas de Titulo, HUD, Controles Touch, Opcoes e Resultado.
 */
import { useEffect, useRef, useState } from 'react';
import { GameController, type HudSnapshot } from './combat/game';
import { createRunStats } from './combat/rules';
import {
  DEFAULT_OPTIONS,
  FASE1_BALANCE,
  type GameOptions,
  loadOptions,
} from './core/config';
import { GameHUD } from './ui/GameHUD';
import { OptionsModal } from './ui/OptionsModal';
import { ResultModal } from './ui/ResultModal';
import { TitleOverlay } from './ui/TitleOverlay';
import { TouchControls } from './ui/TouchControls';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  vida: FASE1_BALANCE.iaraVidaMax,
  vidaMax: FASE1_BALANCE.iaraVidaMax,
  atp: FASE1_BALANCE.atpMax,
  atpMax: FASE1_BALANCE.atpMax,
  municao: FASE1_BALANCE.penteMax,
  penteMax: FASE1_BALANCE.penteMax,
  reserva: FASE1_BALANCE.reservaInicial,
  reloading: false,
  reloadProgress: 0,
  aiming: false,
  sprinting: false,
  dodging: false,
  hurtFlash: 0,
  healCooldown: 0,
  energyCooldown: 0,
  dodgeCooldown: 0,
  monstroVida: FASE1_BALANCE.mutanteVidaMax,
  monstroVidaMax: FASE1_BALANCE.mutanteVidaMax,
  monstroEstado: 'chase',
  monstroDist: 12,
  hitmarkerKind: 'none',
  ammoNotice: '',
  activeDevice: 'kbm',
  connectedGamepad: null,
  pointerLocked: false,
  canInteract: false,
  interactLabel: '',
  stats: createRunStats(),
  bestTime: null,
  fps: 60,
  drawCalls: 0,
  triangulos: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<GameController | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [options, setOptions] = useState<GameOptions>(() => loadOptions() || DEFAULT_OPTIONS);
  const [optionsOpen, setOptionsOpen] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const autoStart = new URLSearchParams(window.location.search).get('autostart') === '1';
    const controller = new GameController(
      el,
      (snap) => setHud(snap),
      (opts) => setOptions(opts),
      autoStart,
    );
    gameRef.current = controller;
    return () => {
      controller.dispose();
      gameRef.current = null;
    };
  }, []);

  const handleOpenOptions = () => {
    if (gameRef.current && hud.phase === 'playing') {
      gameRef.current.togglePause();
    }
    setOptionsOpen(true);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0708]">
      {/* Container isolado do WebGL */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="absolute inset-0 w-full h-full"
      />

      {hud.phase === 'title' && !optionsOpen && (
        <TitleOverlay
          activeDevice={hud.activeDevice}
          options={options}
          onStart={() => gameRef.current?.startRun()}
          onOpenOptions={handleOpenOptions}
        />
      )}

      {hud.phase === 'playing' && (
        <>
          <GameHUD
            hud={hud}
            options={options}
            mutado={options.mutado}
            onToggleMute={() => gameRef.current?.toggleMute()}
            onOpenOptions={handleOpenOptions}
            onPause={() => gameRef.current?.togglePause()}
          />
          <TouchControls
            input={gameRef.current?.input ?? null}
            options={options}
            hud={hud}
          />
        </>
      )}

      {(hud.phase === 'paused' || hud.phase === 'victory' || hud.phase === 'defeat') &&
        !optionsOpen && (
          <ResultModal
            hud={hud}
            onResume={() => gameRef.current?.togglePause()}
            onRestart={() => gameRef.current?.startRun()}
            onOpenOptions={() => setOptionsOpen(true)}
            onTitle={() => gameRef.current?.returnToTitle()}
          />
        )}

      {optionsOpen && (
        <OptionsModal
          options={options}
          connectedGamepad={hud.connectedGamepad}
          input={gameRef.current?.input ?? null}
          onChange={(partial) => gameRef.current?.updateOptions(partial)}
          onClose={() => {
            gameRef.current?.input.setRemappingActive(false);
            setOptionsOpen(false);
          }}
        />
      )}
    </div>
  );
}
