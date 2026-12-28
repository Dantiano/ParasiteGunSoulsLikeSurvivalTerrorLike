/**
 * Tela inicial sobre o palco 3D vivo do Teatro no Subsolo (Delegacia 14).
 * Sem backdrop-blur sobre WebGL.
 */
import React from 'react';
import { Settings } from 'lucide-react';
import {
  formatGamepadButton,
  formatKeyCode,
  type GameOptions,
  type InputDeviceType,
} from '../core/config';

interface TitleOverlayProps {
  activeDevice: InputDeviceType;
  options: GameOptions;
  onStart: () => void;
  onOpenOptions: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  activeDevice,
  options,
  onStart,
  onOpenOptions,
}) => {
  const hint =
    activeDevice === 'gamepad'
      ? `Analógicos Mover/Mirar · ${formatGamepadButton(options.gamepadBindings.fire)} Atirar · ${formatGamepadButton(options.gamepadBindings.ads)} Mira · ${formatGamepadButton(options.gamepadBindings.dodge)} Esquiva · ${formatGamepadButton(options.gamepadBindings.interact)} Usar`
      : activeDevice === 'kbm'
        ? `WASD Mover · Mouse Mirar · Esq Atira · Dir Mira · ${formatKeyCode(options.keyBindings.dodge)} Esquiva · ${formatKeyCode(options.keyBindings.interact)} Usar · ${formatKeyCode(options.keyBindings.energy)}/${formatKeyCode(options.keyBindings.heal)} Poder`
        : 'Joystick Mover/Correr · Arrastar Mirar · Toque nos botões para Atirar, Esquivar, Poder e Usar';
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none"
      style={{
        background:
          'linear-gradient(180deg, rgba(11,7,8,0.68) 0%, rgba(11,7,8,0.18) 44%, rgba(11,7,8,0.82) 100%)',
        padding:
          'max(20px, env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) max(18px, env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left))',
      }}
    >
      {/* Topo discreto com data e local da historia */}
      <div className="flex items-start justify-between">
        <div className="text-left hud-text-shadow">
          <div className="font-mono-hud text-[11px] tracking-[0.22em] text-[#e6c4b8]/90 uppercase">
            Delegacia 14 · 02h40
          </div>
          <div className="font-mono-hud text-[10px] tracking-[0.18em] text-[#c93b42] uppercase mt-0.5">
            Subsolo · Andar -1
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenOptions();
          }}
          aria-label="Opcoes"
          className="pointer-events-auto flex items-center justify-center w-10 h-10 bg-[#180d10]/90 border border-[#efe7e2]/25 text-[#efe7e2] hover:border-[#c93b42] active:scale-95 transition-colors cursor-pointer"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      {/* Emblema SVG e CTA */}
      <div className="flex flex-col items-center text-center flex-1 justify-between py-2 sm:py-4">
        <div className="flex flex-col items-center mt-2 sm:mt-4">
          <svg
            viewBox="0 0 360 118"
            className="w-[min(300px,78vw)] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.9)]"
            aria-label="Mito Eve: Torre Vermelha"
            role="img"
          >
            <line x1="28" y1="16" x2="332" y2="16" stroke="#c93b42" strokeWidth="1.5" strokeOpacity="0.85" />
            <line x1="112" y1="104" x2="248" y2="104" stroke="#efe7e2" strokeWidth="1" strokeOpacity="0.4" />
            <ellipse cx="180" cy="16" rx="18" ry="6" fill="#140b0d" stroke="#c93b42" strokeWidth="1.5" />
            <path d="M168 16 Q174 12 180 16 T192 16" fill="none" stroke="#ff6b66" strokeWidth="1.2" />
            <text
              x="180"
              y="68"
              textAnchor="middle"
              fill="#efe7e2"
              fontFamily="Instrument Serif, Georgia, serif"
              fontSize="58"
              letterSpacing="6"
            >
              MITO EVE
            </text>
            <text
              x="180"
              y="92"
              textAnchor="middle"
              fill="#d9464c"
              fontFamily="IBM Plex Mono, monospace"
              fontSize="13"
              fontWeight="600"
              letterSpacing="7"
            >
              TORRE VERMELHA
            </text>
          </svg>

          <p className="mt-1 font-display italic text-[18px] sm:text-[21px] text-[#efe7e2]/92 hud-text-shadow max-w-[32ch]">
            “As mitocôndrias pararam de obedecer.”
          </p>
        </div>

        <div className="mb-3 sm:mb-4 flex flex-col sm:flex-row items-center gap-2.5 pointer-events-auto">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="min-w-[190px] px-8 py-3 bg-[#9e232a] hover:bg-[#b82c34] active:scale-[0.98] border border-[#f2b8b5]/55 text-[#fdf6f2] font-semibold tracking-[0.22em] text-lg uppercase shadow-[0_6px_22px_rgba(0,0,0,0.7)] transition-colors cursor-pointer"
          >
            Iniciar
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenOptions();
            }}
            className="min-w-[140px] px-6 py-2.5 bg-[#160c0e]/92 hover:bg-[#241317] border border-[#efe7e2]/35 text-[#efe7e2] tracking-[0.18em] text-sm uppercase transition-colors cursor-pointer"
          >
            Opções
          </button>
        </div>
      </div>

      {/* Dica de controle dinamica conforme ultimo dispositivo */}
      <div className="text-center font-mono-hud text-[10px] sm:text-[11px] tracking-[0.12em] text-[#efe7e2]/72 uppercase hud-text-shadow">
        {hint}
      </div>
    </div>
  );
};
