/**
 * Modais de Pausa, Vitoria e Derrota com metricas em tabular-nums.
 */
import React from 'react';
import type { HudSnapshot } from '../combat/game';

interface ResultModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onOpenOptions: () => void;
  onTitle: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  hud,
  onResume,
  onRestart,
  onOpenOptions,
  onTitle,
}) => {
  const isPause = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';
  const accuracy =
    hud.stats.shotsFired > 0
      ? Math.round((hud.stats.shotsHit / hud.stats.shotsFired) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/74 p-4 pointer-events-auto">
      <div className="w-full max-w-[360px] bg-[#140a0c] border border-[#efe7e2]/30 px-5 py-5 text-center shadow-[0_20px_54px_rgba(0,0,0,0.92)]">
        <div
          className="font-mono-hud text-[10px] tracking-[0.24em] uppercase mb-1"
          style={{
            color: isVictory ? '#52ffae' : isPause ? '#f5be58' : '#e03e44',
          }}
        >
          Delegacia 14 · Andar -1
        </div>
        <h2 className="font-display text-4xl text-[#efe7e2] leading-none mb-2">
          {isPause ? 'Pausa' : isVictory ? 'Ameaça Contida' : 'Iara Caiu'}
        </h2>
        <p className="text-sm text-[#efe7e2]/80 mb-4 leading-snug">
          {isPause
            ? 'O subsolo permanece em silêncio.'
            : isVictory
              ? 'O mutante tombou diante do palco. O acesso superior da Torre Vermelha espera.'
              : 'A Iara caiu. A Síndico arquiva o corpo no vigésimo oitavo andar.'}
        </p>

        {!isPause && (
          <div className="grid grid-cols-3 gap-2 mb-5 border-y border-[#efe7e2]/15 py-3">
            <div>
              <div className="font-mono-hud text-lg font-semibold text-[#efe7e2]">
                {hud.stats.elapsedSec.toFixed(1)}s
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#efe7e2]/60">Tempo</div>
            </div>
            <div>
              <div className="font-mono-hud text-lg font-semibold text-[#efe7e2]">
                {accuracy}%
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#efe7e2]/60">
                Precisão
              </div>
            </div>
            <div>
              <div className="font-mono-hud text-lg font-semibold text-[#efe7e2]">
                {isVictory ? hud.stats.damageTaken : hud.monstroVida}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#efe7e2]/60">
                {isVictory ? 'Dano lev.' : 'HP Mut.'}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          {isPause ? (
            <>
              <button
                type="button"
                onClick={onResume}
                className="w-full py-2.5 bg-[#9e232a] hover:bg-[#b82c34] border border-[#f2b8b5]/50 text-white tracking-[0.2em] uppercase text-sm font-semibold cursor-pointer"
              >
                Retomar
              </button>
              <button
                type="button"
                onClick={onOpenOptions}
                className="w-full py-2 bg-[#1e1215] border border-[#efe7e2]/25 text-[#efe7e2] tracking-[0.18em] uppercase text-xs cursor-pointer"
              >
                Opções
              </button>
            </>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full py-2.5 bg-[#9e232a] hover:bg-[#b82c34] border border-[#f2b8b5]/50 text-white tracking-[0.2em] uppercase text-sm font-semibold cursor-pointer"
            >
              Reiniciar
            </button>
          )}
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2 bg-transparent border border-[#efe7e2]/20 text-[#efe7e2]/80 hover:text-[#efe7e2] tracking-[0.18em] uppercase text-xs cursor-pointer"
          >
            Início
          </button>
        </div>
      </div>
    </div>
  );
};
