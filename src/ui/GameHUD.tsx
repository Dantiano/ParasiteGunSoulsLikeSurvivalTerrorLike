/**
 * HUD perimetral minimalista no estilo visual aprovado (ref ce6c1b19):
 * paleta de terror gasto (carmesim fosco + verde-menta apagado para ATP),
 * icones limpos e zero backdrop-blur.
 */
import React from 'react';
import { Gamepad2, Heart, Keyboard, Pause, Settings, Smartphone, Volume2, VolumeX, Zap } from 'lucide-react';
import type { HudSnapshot } from '../combat/game';
import { formatGamepadButton, formatKeyCode, type GameOptions } from '../core/config';

interface GameHUDProps {
  hud: HudSnapshot;
  options: GameOptions;
  mutado: boolean;
  onToggleMute: () => void;
  onOpenOptions: () => void;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  options,
  mutado,
  onToggleMute,
  onOpenOptions,
  onPause,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.vida / hud.vidaMax) * 100));
  const atpPct = Math.max(0, Math.min(100, (hud.atp / hud.atpMax) * 100));
  const mutantPct = Math.max(0, Math.min(100, (hud.monstroVida / hud.monstroVidaMax) * 100));
  const lowHp = hpPct <= 35;
  const isWindup = hud.monstroEstado === 'windup' || hud.monstroEstado === 'active';
  const crossGap = hud.aiming ? 4 : hud.sprinting ? 14 : 9;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Vinheta de dano ou vida critica */}
      {(hud.hurtFlash > 0 || lowHp) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 ${lowHp ? 90 : 75}px rgba(190, 24, 34, ${
              Math.max(hud.hurtFlash * 1.4, lowHp ? 0.38 : 0)
            })`,
          }}
        />
      )}

      {/* Aviso nas bordas quando o mutante prepara golpe */}
      {isWindup && hud.monstroDist < 5.5 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 65px rgba(255, 115, 38, 0.38)',
          }}
        />
      )}

      {/* Mira central exata (50%, 50%) */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <div className="relative w-12 h-12 flex items-center justify-center">
          <div
            className="w-[3px] h-[3px] rounded-full"
            style={{ backgroundColor: hud.aiming ? '#ffd166' : 'rgba(239,231,226,0.92)' }}
          />
          <div
            className="absolute w-[2px] h-[6px] bg-[#efe7e2]/90"
            style={{ transform: `translateY(-${crossGap}px)` }}
          />
          <div
            className="absolute w-[2px] h-[6px] bg-[#efe7e2]/90"
            style={{ transform: `translateY(${crossGap}px)` }}
          />
          <div
            className="absolute w-[6px] h-[2px] bg-[#efe7e2]/90"
            style={{ transform: `translateX(-${crossGap}px)` }}
          />
          <div
            className="absolute w-[6px] h-[2px] bg-[#efe7e2]/90"
            style={{ transform: `translateX(${crossGap}px)` }}
          />
          {hud.hitmarkerKind !== 'none' && (
            <svg viewBox="0 0 28 28" className="absolute w-7 h-7">
              <path
                d="M5 5 L10 10 M23 5 L18 10 M5 23 L10 18 M23 23 L18 18"
                stroke={
                  hud.hitmarkerKind === 'energy'
                    ? '#7ae3b5'
                    : hud.hitmarkerKind === 'head'
                      ? '#ff4040'
                      : '#efe7e2'
                }
                strokeWidth="2.2"
              />
            </svg>
          )}
        </div>
        {hud.reloading && (
          <div className="mt-1 w-14 h-1 bg-black/75 overflow-hidden mx-auto">
            <div
              className="h-full bg-[#e6b85c]"
              style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
            />
          </div>
        )}
      </div>

      {/* Topo: VIDA + ATP (verde-menta fosco), barra do Mutante, Municao + utilidades */}
      <div
        className="flex items-start justify-between gap-2"
        style={{
          padding:
            'max(10px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) 0 max(12px, env(safe-area-inset-left))',
        }}
      >
        <div className="flex flex-col gap-1.5 w-[138px] sm:w-[186px]">
          <div className="flex items-center gap-1.5 bg-[#0f0b0b]/82 border border-[#efe7e2]/18 px-2 py-1">
            <Heart
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: lowHp ? '#ff5c5c' : '#b83035', fill: lowHp ? '#ff5c5c' : '#962328' }}
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between leading-none mb-0.5">
                <span className="text-[10px] tracking-[0.16em] text-[#efe7e2]/85 uppercase font-semibold">
                  Vida
                </span>
                <span
                  className="font-mono-hud text-xs font-semibold hud-text-shadow"
                  style={{ color: lowHp ? '#ff5c5c' : '#efe7e2' }}
                >
                  {hud.vida}
                </span>
              </div>
              <div className="w-full h-2 bg-black/80 overflow-hidden">
                <div
                  className="h-full transition-[width] duration-150"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: lowHp ? '#e03131' : '#a82c31',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-[#0f0b0b]/82 border border-[#76c7a8]/25 px-2 py-1">
            <Zap
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: hud.atp < 24 ? '#d9734a' : '#76c7a8' }}
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between leading-none mb-0.5">
                <span className="text-[10px] tracking-[0.16em] text-[#a9dcc6]/90 uppercase font-semibold">
                  ATP
                </span>
                <span
                  className="font-mono-hud text-[11px] font-semibold"
                  style={{ color: hud.atp < 24 ? '#e08962' : '#9ee0c4' }}
                >
                  {hud.atp}
                </span>
              </div>
              <div className="w-full h-1.5 bg-black/80 overflow-hidden">
                <div
                  className="h-full transition-[width] duration-75"
                  style={{
                    width: `${atpPct}%`,
                    backgroundColor: hud.atp < 24 ? '#d9734a' : '#6ec4a7',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Barra compacta do Mutante */}
        <div className="flex flex-col items-center pt-0.5 min-w-[92px] max-w-[180px] flex-1 px-1">
          <div className="w-full max-w-[164px]">
            <div className="flex items-center justify-between text-[9px] font-mono-hud uppercase tracking-[0.14em] text-[#f2b8b5]/90 hud-text-shadow mb-0.5">
              <span>{isWindup ? 'ATAQUE!' : 'LANTERNINHA'}</span>
              <span>{hud.monstroVida}</span>
            </div>
            <div className="w-full h-1.5 bg-[#0a0405]/85 border border-[#c93b42]/45 overflow-hidden">
              <div
                className="h-full transition-[width] duration-100"
                style={{
                  width: `${mutantPct}%`,
                  backgroundColor: isWindup ? '#ff7b29' : '#c93b42',
                }}
              />
            </div>
          </div>
          {hud.ammoNotice && (
            <div className="mt-1.5 px-2 py-0.5 bg-[#1a1109]/90 border border-[#f5be58]/50 font-mono-hud text-[10px] text-[#f5be58] uppercase">
              {hud.ammoNotice}
            </div>
          )}
          {hud.canInteract && (
            <div className="mt-1.5 px-2 py-0.5 bg-[#1c1408]/92 border border-[#f5be58]/80 font-mono-hud text-[10px] text-[#ffe29e] uppercase">
              {hud.activeDevice === 'kbm'
                ? `[${formatKeyCode(options.keyBindings.interact)}] ${hud.interactLabel}`
                : hud.activeDevice === 'gamepad'
                  ? `[${formatGamepadButton(options.gamepadBindings.interact)}] ${hud.interactLabel}`
                  : `USAR · ${hud.interactLabel}`}
            </div>
          )}
        </div>

        {/* Direita: utilidades + municao com silhueta de cartucho */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1 pointer-events-auto">
            <div
              className="h-8 px-1.5 flex items-center gap-1 bg-[#0f0b0b]/82 border border-[#efe7e2]/16 font-mono-hud text-[9px] uppercase text-[#a9dcc6]"
              title={
                hud.activeDevice === 'gamepad'
                  ? hud.connectedGamepad ?? 'Controle'
                  : hud.activeDevice === 'kbm'
                    ? 'Teclado e Mouse'
                    : 'Touch'
              }
            >
              {hud.activeDevice === 'gamepad' ? (
                <Gamepad2 className="w-3.5 h-3.5" />
              ) : hud.activeDevice === 'kbm' ? (
                <Keyboard className="w-3.5 h-3.5" />
              ) : (
                <Smartphone className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {hud.activeDevice === 'gamepad'
                  ? 'PAD'
                  : hud.activeDevice === 'kbm'
                    ? 'PC'
                    : 'TOUCH'}
              </span>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label={mutado ? 'Ativar som' : 'Silenciar som'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 flex items-center justify-center bg-[#0f0b0b]/85 border border-[#efe7e2]/22 text-[#efe7e2] cursor-pointer"
            >
              {mutado ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Opcoes"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenOptions();
              }}
              className="w-8 h-8 flex items-center justify-center bg-[#0f0b0b]/85 border border-[#efe7e2]/22 text-[#efe7e2] cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pausar"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-8 h-8 flex items-center justify-center bg-[#0f0b0b]/85 border border-[#efe7e2]/22 text-[#efe7e2] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 bg-[#0f0b0b]/82 border border-[#efe7e2]/18 px-2.5 py-1 text-right">
            <div>
              <div className="flex items-baseline gap-1 font-mono-hud leading-none">
                <span
                  className="text-xl font-semibold hud-text-shadow"
                  style={{ color: hud.municao <= 2 ? '#ff6b52' : '#efe7e2' }}
                >
                  {hud.municao}
                </span>
                <span className="text-xs text-[#efe7e2]/55">/ {hud.reserva}</span>
              </div>
              <div className="text-[9px] tracking-[0.14em] text-[#efe7e2]/65 uppercase mt-0.5">
                {hud.reloading ? 'Recarregando' : '9mm'}
              </div>
            </div>
            {/* Icone minimalista de cartucho */}
            <svg viewBox="0 0 12 24" className="w-2.5 h-5 opacity-80" aria-hidden="true">
              <path d="M6 1 C8.5 4 9.5 7 9.5 10 L9.5 22 L2.5 22 L2.5 10 C2.5 7 3.5 4 6 1 Z" fill="#d9cbbd" />
              <rect x="2" y="19" width="8" height="3" fill="#8f7e6c" />
            </svg>
          </div>
        </div>
      </div>

      {/* Dica discreta para travar mouse no PC ou resumo compacto de teclas/gamepad */}
      {hud.activeDevice === 'kbm' && (
        <div
          className="fixed left-1/2 -translate-x-1/2 font-mono-hud text-[9.5px] uppercase tracking-[0.12em] text-[#efe7e2]/72 bg-[#0d0809]/72 border border-[#efe7e2]/12 px-2.5 py-0.5 pointer-events-none hud-text-shadow"
          style={{ bottom: 'max(8px, env(safe-area-inset-bottom))' }}
        >
          {hud.pointerLocked
            ? `WASD Mover · ${formatKeyCode(options.keyBindings.dodge)} Esquiva · ${formatKeyCode(options.keyBindings.reload)} Rec. · ${formatKeyCode(options.keyBindings.interact)} Usar · ${formatKeyCode(options.keyBindings.energy)}/${formatKeyCode(options.keyBindings.heal)} Poder · ESC Pausa`
            : 'Clique na tela para travar o mouse · ESC Pausa'}
        </div>
      )}
      {hud.activeDevice === 'gamepad' && (
        <div
          className="fixed left-1/2 -translate-x-1/2 font-mono-hud text-[9.5px] uppercase tracking-[0.12em] text-[#a9dcc6]/85 bg-[#0d0809]/72 border border-[#76c7a8]/22 px-2.5 py-0.5 pointer-events-none hud-text-shadow"
          style={{ bottom: 'max(8px, env(safe-area-inset-bottom))' }}
        >
          RT Atira · LT Mira · {formatGamepadButton(options.gamepadBindings.dodge)} Esquiva · {formatGamepadButton(options.gamepadBindings.reload)} Rec. · {formatGamepadButton(options.gamepadBindings.interact)} Usar · LB/RB Poder
        </div>
      )}
    </div>
  );
};
