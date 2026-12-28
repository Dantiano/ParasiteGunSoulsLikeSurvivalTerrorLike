/**
 * Controles touch estilo Call of Duty Mobile com multitoque real:
 * - touch-action: none e rastreio individual de touch.identifier por controle
 * - Sem duplo disparo touch + click
 * - Tamanho, posicao (X/Y) e transparencia salvos em localStorage
 * - Botoes grandes: Atirar, Mira, Esquivar, Recarregar, Poder, Cura e Interagir
 * - SEM pular e SEM agachar (regra travada).
 */
import React, { useRef, useState } from 'react';
import { Crosshair, Hand, RotateCw, Syringe, Zap } from 'lucide-react';
import type { GameOptions } from '../core/config';
import { FASE1_BALANCE } from '../core/config';
import type { InputHub } from '../input/input';
import type { HudSnapshot } from '../combat/game';

interface TouchControlsProps {
  input: InputHub | null;
  options: GameOptions;
  hud: HudSnapshot;
}

function findTouch(list: React.TouchList, id: number): React.Touch | null {
  for (let i = 0; i < list.length; i++) {
    if (list[i].identifier === id) return list[i];
  }
  return null;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ input, options, hud }) => {
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyTouchId = useRef<number | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const fireTouchId = useRef<number | null>(null);
  const leftFireTouchId = useRef<number | null>(null);
  const adsTouchId = useRef<number | null>(null);
  const lastTouchMs = useRef(0);
  const lastLook = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [thumb, setThumb] = useState<{ x: number; y: number; sprinting: boolean }>({
    x: 0,
    y: 0,
    sprinting: false,
  });

  // So exibe os controles touch quando o ultimo dispositivo usado for touch
  if (hud.activeDevice !== 'touch') {
    return null;
  }

  const scale = options.tamanhoBotoes;
  const opacity = options.opacidadeBotoes;
  const offX = options.posicaoBotoesX;
  const offY = options.posicaoBotoesY;
  const btnPx = Math.round(48 * scale);
  const firePx = Math.round(66 * scale);
  const joyPx = Math.round(104 * scale);
  const maxOffset = joyPx * 0.38;

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el || !input) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxOffset) {
      dx = (dx / dist) * maxOffset;
      dy = (dy / dist) * maxOffset;
    }
    const normX = dx / maxOffset;
    const normY = -dy / maxOffset;
    const sprinting = Math.hypot(normX, normY) >= 0.84;
    setThumb({ x: dx, y: dy, sprinting });
    input.setJoystick(normX, normY, sprinting);
  };

  const resetJoystick = () => {
    joyTouchId.current = null;
    setThumb({ x: 0, y: 0, sprinting: false });
    input?.setJoystick(0, 0, false);
  };

  const energyDisabled = hud.energyCooldown > 0 || hud.atp < FASE1_BALANCE.energiaCustoAtp;
  const healDisabled =
    hud.healCooldown > 0 || hud.atp < FASE1_BALANCE.curaCustoAtp || hud.vida >= hud.vidaMax;
  const dodgeDisabled = hud.dodgeCooldown > 0 || hud.atp < FASE1_BALANCE.esquivaCustoAtp;

  const makeActionHandlers = (fn: () => void, disabled = false) => ({
    onTouchStart: (e: React.TouchEvent) => {
      e.stopPropagation();
      lastTouchMs.current = performance.now();
      if (!disabled) fn();
    },
    onMouseDown: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (performance.now() - lastTouchMs.current < 500) return;
      if (e.button === 0 && !disabled) fn();
    },
  });

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none select-none"
      style={{ touchAction: 'none', opacity }}
    >
      {/* Area direita de arrastar para olhar/mirar */}
      <div
        className="absolute top-[68px] right-0 bottom-0 left-[34%] pointer-events-auto"
        data-testid="look-zone"
        style={{ touchAction: 'none' }}
        onTouchStart={(e) => {
          if (lookTouchId.current !== null) return;
          const t = e.changedTouches[0];
          lookTouchId.current = t.identifier;
          lastLook.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchMove={(e) => {
          if (lookTouchId.current === null || !input) return;
          const t = findTouch(e.changedTouches, lookTouchId.current);
          if (!t) return;
          const dx = t.clientX - lastLook.current.x;
          const dy = t.clientY - lastLook.current.y;
          lastLook.current = { x: t.clientX, y: t.clientY };
          input.addTouchLook(dx * 1.45, dy * 1.45);
        }}
        onTouchEnd={(e) => {
          if (lookTouchId.current !== null && findTouch(e.changedTouches, lookTouchId.current)) {
            lookTouchId.current = null;
          }
        }}
        onTouchCancel={(e) => {
          if (lookTouchId.current !== null && findTouch(e.changedTouches, lookTouchId.current)) {
            lookTouchId.current = null;
          }
        }}
      />

      {/* Botao de atirar esquerdo opcional */}
      {options.botaoAtirarEsquerdo && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Atirar esquerda"
          data-testid="btn-fire-left"
          onTouchStart={(e) => {
            e.stopPropagation();
            lastTouchMs.current = performance.now();
            if (leftFireTouchId.current !== null) return;
            leftFireTouchId.current = e.changedTouches[0].identifier;
            input?.setTouchFire(true);
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            if (
              leftFireTouchId.current !== null &&
              findTouch(e.changedTouches, leftFireTouchId.current)
            ) {
              leftFireTouchId.current = null;
              if (fireTouchId.current === null) input?.setTouchFire(false);
            }
          }}
          onTouchCancel={() => {
            leftFireTouchId.current = null;
            if (fireTouchId.current === null) input?.setTouchFire(false);
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            if (performance.now() - lastTouchMs.current < 500) return;
            if (e.button === 0) input?.setTouchFire(true);
          }}
          onMouseUp={() => {
            if (performance.now() - lastTouchMs.current < 500) return;
            input?.setTouchFire(false);
          }}
          style={{
            width: `${Math.round(56 * scale)}px`,
            height: `${Math.round(56 * scale)}px`,
            left: `calc(max(16px, env(safe-area-inset-left)) + ${offX}px)`,
            bottom: `calc(${joyPx}px + max(28px, env(safe-area-inset-bottom)) + ${offY}px)`,
            touchAction: 'none',
          }}
          className="absolute pointer-events-auto rounded-full bg-[#922c2c]/88 border-2 border-[#e0b8b0]/65 text-[#f7ece8] flex items-center justify-center active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
            <path d="M12 2 C15 6 16.5 9.5 16.5 13 L16.5 21 L7.5 21 L7.5 13 C7.5 9.5 9 6 12 2 Z" fill="currentColor" />
          </svg>
        </button>
      )}

      {/* Joystick esquerdo (borda externa = correr) */}
      <div
        ref={joyBaseRef}
        data-testid="virtual-joystick"
        style={{
          width: `${joyPx}px`,
          height: `${joyPx}px`,
          left: `calc(max(16px, env(safe-area-inset-left)) + ${Math.max(0, offX)}px)`,
          bottom: `calc(max(16px, env(safe-area-inset-bottom)) + ${Math.max(0, offY)}px)`,
          touchAction: 'none',
        }}
        className="absolute pointer-events-auto rounded-full flex items-center justify-center"
        onTouchStart={(e) => {
          e.stopPropagation();
          lastTouchMs.current = performance.now();
          if (joyTouchId.current !== null) return;
          const t = e.changedTouches[0];
          joyTouchId.current = t.identifier;
          updateJoystick(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          e.stopPropagation();
          if (joyTouchId.current === null) return;
          const t = findTouch(e.changedTouches, joyTouchId.current);
          if (t) updateJoystick(t.clientX, t.clientY);
        }}
        onTouchEnd={(e) => {
          e.stopPropagation();
          if (joyTouchId.current !== null && findTouch(e.changedTouches, joyTouchId.current)) {
            resetJoystick();
          }
        }}
        onTouchCancel={(e) => {
          if (joyTouchId.current !== null && findTouch(e.changedTouches, joyTouchId.current)) {
            resetJoystick();
          }
        }}
      >
        <div
          className="w-full h-full rounded-full"
          style={{
            backgroundColor: 'rgba(15, 13, 12, 0.36)',
            border: thumb.sprinting
              ? '2px solid rgba(118, 199, 168, 0.9)'
              : '1.5px solid rgba(215, 224, 218, 0.42)',
          }}
        />
        <div
          style={{
            width: `${Math.round(40 * scale)}px`,
            height: `${Math.round(40 * scale)}px`,
            transform: `translate(${thumb.x}px, ${thumb.y}px)`,
            backgroundColor: thumb.sprinting
              ? 'rgba(118, 199, 168, 0.72)'
              : 'rgba(215, 224, 218, 0.42)',
          }}
          className="absolute rounded-full border border-[#efe7e2]/70 pointer-events-none"
        />
      </div>

      {/* Cluster direito (sem pular e sem agachar) */}
      <div
        className="absolute flex flex-col items-end gap-1.5 pointer-events-none"
        style={{
          right: `calc(max(12px, env(safe-area-inset-right)) - ${offX}px)`,
          bottom: `calc(max(12px, env(safe-area-inset-bottom)) + ${offY}px)`,
          touchAction: 'none',
        }}
      >
        {/* Linha superior: Interagir (destaque quando proximo de item), Cura, Poder */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Interagir"
            data-testid="btn-interact"
            {...makeActionHandlers(() => input?.triggerInteract(), false)}
            style={{ width: `${btnPx}px`, height: `${btnPx}px`, touchAction: 'none' }}
            className="rounded-full flex flex-col items-center justify-center border font-mono-hud text-[7.5px] tracking-wider cursor-pointer active:scale-95"
          >
            <div
              className="w-full h-full rounded-full flex flex-col items-center justify-center border"
              style={{
                backgroundColor: hud.canInteract
                  ? 'rgba(145, 98, 22, 0.9)'
                  : 'rgba(24, 20, 18, 0.56)',
                borderColor: hud.canInteract
                  ? 'rgba(245, 190, 88, 0.95)'
                  : 'rgba(215, 200, 185, 0.35)',
                color: hud.canInteract ? '#fff3d6' : 'rgba(239,231,226,0.75)',
              }}
            >
              <Hand className="w-3.5 h-3.5 mb-0.5" />
              <span>USAR</span>
            </div>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Cura Mitocondrial"
            disabled={healDisabled}
            {...makeActionHandlers(() => input?.triggerHeal(), healDisabled)}
            style={{ width: `${btnPx}px`, height: `${btnPx}px`, touchAction: 'none' }}
            className="rounded-full flex items-center justify-center cursor-pointer disabled:opacity-45"
          >
            <div
              className="w-full h-full rounded-full flex flex-col items-center justify-center border font-mono-hud text-[7.5px] tracking-wider leading-tight text-[#e7f4ee]"
              style={{
                backgroundColor: healDisabled ? 'rgba(18,14,13,0.58)' : 'rgba(34,76,60,0.82)',
                borderColor: 'rgba(122,227,181,0.58)',
              }}
            >
              <Syringe className="w-3.5 h-3.5 mb-0.5" />
              <span>{hud.healCooldown > 0 ? `${hud.healCooldown.toFixed(0)}s` : 'CURA'}</span>
            </div>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Disparo de Energia"
            disabled={energyDisabled}
            {...makeActionHandlers(() => input?.triggerEnergy(), energyDisabled)}
            style={{ width: `${btnPx}px`, height: `${btnPx}px`, touchAction: 'none' }}
            className="rounded-full flex items-center justify-center cursor-pointer disabled:opacity-45"
          >
            <div
              className="w-full h-full rounded-full flex flex-col items-center justify-center border font-mono-hud text-[7.5px] tracking-wider leading-tight text-[#f5ecea]"
              style={{
                backgroundColor: energyDisabled ? 'rgba(18,14,13,0.58)' : 'rgba(92,38,34,0.84)',
                borderColor: 'rgba(224,180,150,0.6)',
              }}
            >
              <Zap className="w-3.5 h-3.5 mb-0.5" />
              <span>{hud.energyCooldown > 0 ? `${hud.energyCooldown.toFixed(0)}s` : 'PODER'}</span>
            </div>
          </button>
        </div>

        {/* Linha do meio: Recarregar, Esquivar, Mira */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Recarregar"
            {...makeActionHandlers(() => input?.triggerReload(), false)}
            style={{ width: `${btnPx}px`, height: `${btnPx}px`, touchAction: 'none' }}
            className="rounded-full bg-[#365246]/78 border border-[#96bfa9]/55 text-[#ebf5f0] flex flex-col items-center justify-center font-mono-hud text-[7.5px] tracking-wider cursor-pointer active:scale-95"
          >
            <RotateCw className="w-3.5 h-3.5 mb-0.5" />
            <span>REC</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Esquivar"
            disabled={dodgeDisabled}
            {...makeActionHandlers(() => input?.triggerDodge(), dodgeDisabled)}
            style={{ width: `${btnPx}px`, height: `${btnPx}px`, touchAction: 'none' }}
            className="rounded-full bg-[#5b2824]/82 border border-[#d69688]/55 text-[#f7eae6] flex flex-col items-center justify-center font-mono-hud text-[8px] tracking-wider cursor-pointer active:scale-95 disabled:opacity-45"
          >
            <span>ESQ</span>
            {hud.dodgeCooldown > 0 && <span>{hud.dodgeCooldown.toFixed(1)}</span>}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Mira fechada"
            data-testid="btn-ads"
            onTouchStart={(e) => {
              e.stopPropagation();
              lastTouchMs.current = performance.now();
              if (adsTouchId.current !== null) return;
              adsTouchId.current = e.changedTouches[0].identifier;
              input?.setTouchAds(true, options.miraModo === 'toggle');
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              if (adsTouchId.current !== null && findTouch(e.changedTouches, adsTouchId.current)) {
                adsTouchId.current = null;
                input?.setTouchAds(false, options.miraModo === 'toggle');
              }
            }}
            onTouchCancel={() => {
              adsTouchId.current = null;
              input?.setTouchAds(false, options.miraModo === 'toggle');
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              if (performance.now() - lastTouchMs.current < 500) return;
              if (e.button === 0) input?.setTouchAds(true, options.miraModo === 'toggle');
            }}
            onMouseUp={() => {
              if (performance.now() - lastTouchMs.current < 500) return;
              input?.setTouchAds(false, options.miraModo === 'toggle');
            }}
            style={{
              width: `${btnPx}px`,
              height: `${btnPx}px`,
              touchAction: 'none',
              backgroundColor: hud.aiming ? 'rgba(110,196,167,0.82)' : 'rgba(54,82,70,0.78)',
              borderColor: hud.aiming ? '#e6f9f0' : 'rgba(150,191,169,0.55)',
            }}
            className="rounded-full border text-[#f0f7f4] flex flex-col items-center justify-center font-mono-hud text-[7.5px] tracking-wider cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 mb-0.5" />
            <span>MIRA</span>
          </button>
        </div>

        {/* Botao principal ATIRAR (carmesim gasto com silhueta de projetil) */}
        <div className="pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Atirar"
            data-testid="btn-fire"
            onTouchStart={(e) => {
              e.stopPropagation();
              lastTouchMs.current = performance.now();
              if (fireTouchId.current !== null) return;
              fireTouchId.current = e.changedTouches[0].identifier;
              input?.setTouchFire(true);
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              if (fireTouchId.current !== null && findTouch(e.changedTouches, fireTouchId.current)) {
                fireTouchId.current = null;
                if (leftFireTouchId.current === null) input?.setTouchFire(false);
              }
            }}
            onTouchCancel={() => {
              fireTouchId.current = null;
              if (leftFireTouchId.current === null) input?.setTouchFire(false);
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              if (performance.now() - lastTouchMs.current < 500) return;
              if (e.button === 0) input?.setTouchFire(true);
            }}
            onMouseUp={() => {
              if (performance.now() - lastTouchMs.current < 500) return;
              input?.setTouchFire(false);
            }}
            style={{ width: `${firePx}px`, height: `${firePx}px`, touchAction: 'none' }}
            className="rounded-full bg-[#922c2c]/88 border-2 border-[#e0b8b0]/65 text-[#fff6f2] flex flex-col items-center justify-center font-semibold tracking-[0.12em] text-[9.5px] shadow-[0_4px_14px_rgba(0,0,0,0.65)] active:scale-95 cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 mb-0.5" aria-hidden="true">
              <path d="M12 2 C15 6 16.5 9.5 16.5 13 L16.5 21 L7.5 21 L7.5 13 C7.5 9.5 9 6 12 2 Z" fill="currentColor" />
            </svg>
            <span>ATIRAR</span>
          </button>
        </div>
      </div>
    </div>
  );
};
