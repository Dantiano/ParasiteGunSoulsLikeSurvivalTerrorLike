/**
 * Menu de Configuracoes compacto (cabe inteiro em 844x390 paisagem sem cortar controles!).
 * Abas: Controles (mouse/touch), Touch (layout), Gamepad, Teclas (remap), Graficos, Desempenho.
 * Sem "Mira Assistida". Tudo salvo em localStorage.
 */
import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_KEY_BINDINGS,
  DEFAULT_OPTIONS,
  formatGamepadButton,
  formatKeyCode,
  type GameOptions,
  type GamepadBindings,
  type KeyBindings,
  type QualidadeGrafica,
  type ResolucaoAlvo,
} from '../core/config';
import type { InputHub } from '../input/input';

interface OptionsModalProps {
  options: GameOptions;
  connectedGamepad: string | null;
  input: InputHub | null;
  onChange: (partial: Partial<GameOptions>) => void;
  onClose: () => void;
}

type TabKey = 'controles' | 'touch' | 'gamepad' | 'teclas' | 'graficos' | 'desempenho';

const KEY_LABELS: Array<[keyof KeyBindings, string]> = [
  ['dodge', 'Esquivar'],
  ['reload', 'Recarregar'],
  ['interact', 'Interagir'],
  ['energy', 'Poder (Energia)'],
  ['heal', 'Poder (Cura)'],
  ['ads', 'Mira fechada'],
  ['fire', 'Atirar (tecla)'],
  ['pause', 'Pausar'],
];

const PAD_LABELS: Array<[keyof GamepadBindings, string]> = [
  ['fire', 'Atirar'],
  ['ads', 'Mira fechada'],
  ['interact', 'Interagir'],
  ['dodge', 'Esquivar'],
  ['reload', 'Recarregar'],
  ['energy', 'Energia'],
  ['heal', 'Cura'],
  ['pause', 'Pausar'],
];

const ToggleRow: React.FC<{
  label: string;
  value: boolean;
  onToggle: (v: boolean) => void;
}> = ({ label, value, onToggle }) => (
  <div className="flex items-center justify-between gap-2 py-1 border-b border-[#efe7e2]/10 last:border-b-0">
    <span className="text-[11.5px] text-[#efe7e2]/92 tracking-wide uppercase">{label}</span>
    <div className="flex border border-[#efe7e2]/20 shrink-0">
      <button
        type="button"
        onClick={() => onToggle(true)}
        className="px-2 py-0.5 font-mono-hud text-[9.5px] uppercase cursor-pointer"
        style={{
          backgroundColor: value ? '#7ae3b5' : 'transparent',
          color: value ? '#0b1914' : 'rgba(239,231,226,0.5)',
          fontWeight: value ? 600 : 400,
        }}
      >
        Lig.
      </button>
      <button
        type="button"
        onClick={() => onToggle(false)}
        className="px-2 py-0.5 font-mono-hud text-[9.5px] uppercase cursor-pointer"
        style={{
          backgroundColor: !value ? '#782226' : 'transparent',
          color: !value ? '#f7eae6' : 'rgba(239,231,226,0.5)',
          fontWeight: !value ? 600 : 400,
        }}
      >
        Desl.
      </button>
    </div>
  </div>
);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, format, onChange }) => (
  <div className="py-1 border-b border-[#efe7e2]/10 last:border-b-0">
    <div className="flex items-center justify-between mb-1">
      <span className="text-[11.5px] text-[#efe7e2]/92 tracking-wide uppercase">{label}</span>
      <span className="font-mono-hud text-[11px] text-[#7ae3b5]">{format(value)}</span>
    </div>
    <input
      type="range"
      className="mito-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  </div>
);

export const OptionsModal: React.FC<OptionsModalProps> = ({
  options,
  connectedGamepad,
  input,
  onChange,
  onClose,
}) => {
  const [tab, setTab] = useState<TabKey>('controles');
  const [rebindingKey, setRebindingKey] = useState<keyof KeyBindings | null>(null);
  const [rebindingPad, setRebindingPad] = useState<keyof GamepadBindings | null>(null);

  // Remapeamento de teclado
  useEffect(() => {
    input?.setRemappingActive(rebindingKey !== null || rebindingPad !== null);
    if (!rebindingKey) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRebindingKey(null);
        return;
      }
      onChange({
        keyBindings: {
          ...options.keyBindings,
          [rebindingKey]: e.code,
        },
      });
      setRebindingKey(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      input?.setRemappingActive(false);
    };
  }, [rebindingKey, rebindingPad, input, onChange, options.keyBindings]);

  // Remapeamento de botao gamepad (polling leve apenas durante captura)
  useEffect(() => {
    if (!rebindingPad || !input) return;
    let raf = 0;
    const poll = () => {
      const btn = input.readPressedGamepadButton();
      if (btn !== null) {
        onChange({
          gamepadBindings: {
            ...options.gamepadBindings,
            [rebindingPad]: btn,
          },
        });
        setRebindingPad(null);
        return;
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [rebindingPad, input, onChange, options.gamepadBindings]);

  // Fechar com Escape quando nao estiver remapeando
  useEffect(() => {
    if (rebindingKey || rebindingPad) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [rebindingKey, rebindingPad, onClose]);

  const handleRestoreDefaults = () => {
    setRebindingKey(null);
    setRebindingPad(null);
    onChange({
      ...DEFAULT_OPTIONS,
      keyBindings: { ...DEFAULT_KEY_BINDINGS },
      gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-2 pointer-events-auto">
      <div className="w-full max-w-[720px] max-h-[96vh] flex flex-col bg-[#120b0c] border border-[#efe7e2]/25 shadow-[0_18px_48px_rgba(0,0,0,0.92)]">
        {/* Cabecalho compacto */}
        <div className="relative flex items-center justify-center px-2.5 py-1.5 border-b border-[#efe7e2]/15 shrink-0">
          <button
            type="button"
            aria-label="Fechar opcoes"
            onClick={onClose}
            className="absolute left-2.5 flex items-center gap-1 px-2 py-0.5 bg-[#241315] border border-[#c93b42]/55 text-[10px] font-mono-hud uppercase tracking-wider text-[#efe7e2] cursor-pointer"
          >
            <ArrowLeft className="w-3 h-3" />
            Voltar
          </button>
          <h2 className="text-base sm:text-lg tracking-[0.2em] uppercase text-[#c94a4f] font-semibold">
            Configurações
          </h2>
        </div>

        {/* Abas compactas */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 px-2.5 pt-1.5 pb-1 shrink-0">
          {(
            [
              ['controles', 'Controles'],
              ['touch', 'Touch'],
              ['gamepad', 'Gamepad'],
              ['teclas', 'Teclas'],
              ['graficos', 'Gráficos'],
              ['desempenho', 'Som/Perf.'],
            ] as Array<[TabKey, string]>
          ).map(([key, label]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setRebindingKey(null);
                  setRebindingPad(null);
                  setTab(key);
                }}
                className="py-1 text-[10px] font-mono-hud uppercase tracking-[0.1em] border cursor-pointer"
                style={{
                  backgroundColor: active ? 'rgba(22,52,40,0.92)' : 'rgba(30,15,17,0.8)',
                  borderColor: active ? '#7ae3b5' : 'rgba(201,59,66,0.38)',
                  color: active ? '#d6ffeb' : 'rgba(239,231,226,0.72)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Conteudo em 2 colunas compacto (cabe em 844x390 sem cortar sliders!) */}
        <div className="flex-1 overflow-y-auto px-2.5 py-1.5">
          {tab === 'controles' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
              <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1">
                <div className="font-mono-hud text-[9.5px] tracking-[0.16em] text-[#efe7e2]/55 uppercase pb-0.5">
                  Sensibilidade (Mouse e Touch)
                </div>
                <SliderRow
                  label="Mouse olhar"
                  value={options.sensibilidadeMouseOlhar}
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  format={(v) => `${v.toFixed(2)}×`}
                  onChange={(v) => onChange({ sensibilidadeMouseOlhar: v })}
                />
                <SliderRow
                  label="Mouse mirar"
                  value={options.sensibilidadeMouseMirar}
                  min={0.15}
                  max={2.5}
                  step={0.05}
                  format={(v) => `${v.toFixed(2)}×`}
                  onChange={(v) => onChange({ sensibilidadeMouseMirar: v })}
                />
                <SliderRow
                  label="Touch olhar"
                  value={options.sensibilidadeOlhar}
                  min={0.3}
                  max={2.5}
                  step={0.05}
                  format={(v) => `${v.toFixed(2)}×`}
                  onChange={(v) => onChange({ sensibilidadeOlhar: v })}
                />
                <SliderRow
                  label="Touch mirar"
                  value={options.sensibilidadeMirar}
                  min={0.2}
                  max={2.0}
                  step={0.05}
                  format={(v) => `${v.toFixed(2)}×`}
                  onChange={(v) => onChange({ sensibilidadeMirar: v })}
                />
              </div>

              <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1">
                <div className="font-mono-hud text-[9.5px] tracking-[0.16em] text-[#efe7e2]/55 uppercase pb-0.5">
                  Geral
                </div>
                <div className="flex items-center justify-between gap-2 py-1 border-b border-[#efe7e2]/10">
                  <span className="text-[11.5px] text-[#efe7e2]/92 tracking-wide uppercase">
                    Modo da mira
                  </span>
                  <div className="flex border border-[#efe7e2]/20 shrink-0">
                    {(['hold', 'toggle'] as const).map((m) => {
                      const active = options.miraModo === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => onChange({ miraModo: m })}
                          className="px-2 py-0.5 font-mono-hud text-[9.5px] uppercase cursor-pointer"
                          style={{
                            backgroundColor: active ? '#7ae3b5' : 'transparent',
                            color: active ? '#0b1914' : 'rgba(239,231,226,0.55)',
                            fontWeight: active ? 600 : 400,
                          }}
                        >
                          {m === 'hold' ? 'Segurar' : 'Travar'}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <ToggleRow
                  label="Inverter eixo Y"
                  value={options.inverterY}
                  onToggle={(v) => onChange({ inverterY: v })}
                />
                <ToggleRow
                  label="Correr automático"
                  value={options.correrAutomatico}
                  onToggle={(v) => onChange({ correrAutomatico: v })}
                />
                <ToggleRow
                  label="Vibração (se suportar)"
                  value={options.vibracao}
                  onToggle={(v) => onChange({ vibracao: v })}
                />
              </div>
            </div>
          )}

          {tab === 'touch' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
              <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1">
                <SliderRow
                  label="Tamanho botões"
                  value={options.tamanhoBotoes}
                  min={0.8}
                  max={1.3}
                  step={0.05}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onChange({ tamanhoBotoes: v })}
                />
                <SliderRow
                  label="Transparência"
                  value={options.opacidadeBotoes}
                  min={0.4}
                  max={1.0}
                  step={0.05}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onChange({ opacidadeBotoes: v })}
                />
              </div>
              <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1">
                <SliderRow
                  label="Posição horizontal"
                  value={options.posicaoBotoesX}
                  min={-40}
                  max={40}
                  step={4}
                  format={(v) => `${v > 0 ? '+' : ''}${v}px`}
                  onChange={(v) => onChange({ posicaoBotoesX: v })}
                />
                <SliderRow
                  label="Posição vertical"
                  value={options.posicaoBotoesY}
                  min={-20}
                  max={40}
                  step={4}
                  format={(v) => `${v > 0 ? '+' : ''}${v}px`}
                  onChange={(v) => onChange({ posicaoBotoesY: v })}
                />
                <ToggleRow
                  label="Tiro esquerdo"
                  value={options.botaoAtirarEsquerdo}
                  onToggle={(v) => onChange({ botaoAtirarEsquerdo: v })}
                />
              </div>
            </div>
          )}

          {tab === 'gamepad' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
              <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1">
                <div className="font-mono-hud text-[9.5px] tracking-[0.14em] uppercase pb-1 border-b border-[#efe7e2]/10 text-[#efe7e2]/75">
                  Status:{' '}
                  <span className={connectedGamepad ? 'text-[#7ae3b5]' : 'text-[#f2b8b5]'}>
                    {connectedGamepad ? connectedGamepad : 'Nenhum controle detectado'}
                  </span>
                </div>
                <SliderRow
                  label="Sensib. analógico"
                  value={options.gamepadSensibilidade}
                  min={0.4}
                  max={2.5}
                  step={0.05}
                  format={(v) => `${v.toFixed(2)}×`}
                  onChange={(v) => onChange({ gamepadSensibilidade: v })}
                />
                <SliderRow
                  label="Zona morta"
                  value={options.gamepadZonaMorta}
                  min={0.05}
                  max={0.4}
                  step={0.01}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onChange({ gamepadZonaMorta: v })}
                />
                <ToggleRow
                  label="Inverter Y controle"
                  value={options.gamepadInverterY}
                  onToggle={(v) => onChange({ gamepadInverterY: v })}
                />
              </div>

              <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1">
                <div className="font-mono-hud text-[9.5px] tracking-[0.14em] text-[#efe7e2]/55 uppercase pb-0.5">
                  Botões (clique e aperte no controle)
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                  {PAD_LABELS.map(([field, label]) => (
                    <button
                      key={field}
                      type="button"
                      onClick={() => {
                        setRebindingKey(null);
                        setRebindingPad(rebindingPad === field ? null : field);
                      }}
                      className="flex items-center justify-between px-1.5 py-1 bg-[#1e1415] border text-[9.5px] font-mono-hud uppercase cursor-pointer"
                      style={{
                        borderColor:
                          rebindingPad === field ? '#7ae3b5' : 'rgba(239,231,226,0.18)',
                        color: rebindingPad === field ? '#7ae3b5' : '#efe7e2',
                      }}
                    >
                      <span className="truncate">{label}</span>
                      <span className="text-[#a9dcc6] ml-1">
                        {rebindingPad === field
                          ? '...'
                          : formatGamepadButton(options.gamepadBindings[field])}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'teclas' && (
            <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1.5">
              <div className="font-mono-hud text-[9.5px] tracking-[0.14em] text-[#efe7e2]/65 uppercase pb-1">
                Clique numa ação e pressione a nova tecla (ESC cancela). Movimento fixo em WASD / Shift corre.
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {KEY_LABELS.map(([field, label]) => (
                  <button
                    key={field}
                    type="button"
                    onClick={() => {
                      setRebindingPad(null);
                      setRebindingKey(rebindingKey === field ? null : field);
                    }}
                    className="flex items-center justify-between gap-1 px-2 py-1.5 bg-[#1e1415] border font-mono-hud text-[10px] uppercase cursor-pointer"
                    style={{
                      borderColor:
                        rebindingKey === field ? '#7ae3b5' : 'rgba(239,231,226,0.2)',
                      color: rebindingKey === field ? '#7ae3b5' : '#efe7e2',
                    }}
                  >
                    <span className="truncate">{label}</span>
                    <span className="px-1 py-0.5 bg-black/55 border border-[#efe7e2]/15 text-[#a9dcc6] text-[9.5px]">
                      {rebindingKey === field ? '...' : formatKeyCode(options.keyBindings[field])}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'graficos' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
              <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1">
                <div className="flex items-center justify-between gap-2 py-1 border-b border-[#efe7e2]/10">
                  <span className="text-[11.5px] text-[#efe7e2]/92 tracking-wide uppercase">
                    Qualidade
                  </span>
                  <div className="flex border border-[#efe7e2]/20 shrink-0">
                    {(['baixa', 'media', 'alta'] as QualidadeGrafica[]).map((q) => {
                      const active = options.qualidade === q;
                      return (
                        <button
                          key={q}
                          type="button"
                          onClick={() => onChange({ qualidade: q })}
                          className="px-2 py-0.5 font-mono-hud text-[9.5px] uppercase cursor-pointer"
                          style={{
                            backgroundColor: active ? '#7ae3b5' : 'transparent',
                            color: active ? '#0b1914' : 'rgba(239,231,226,0.55)',
                            fontWeight: active ? 600 : 400,
                          }}
                        >
                          {q === 'media' ? 'Média' : q}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <SliderRow
                  label="Campo de visão (FOV)"
                  value={options.fov}
                  min={60}
                  max={95}
                  step={1}
                  format={(v) => `${Math.round(v)}°`}
                  onChange={(v) => onChange({ fov: v })}
                />
              </div>

              <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1">
                <ToggleRow
                  label="Balanço de câmera"
                  value={options.balancoCamera}
                  onToggle={(v) => onChange({ balancoCamera: v })}
                />
                <ToggleRow
                  label="Tremida ao dano"
                  value={options.tremidaDano}
                  onToggle={(v) => onChange({ tremidaDano: v })}
                />
                <ToggleRow
                  label="Partículas e névoa"
                  value={options.particulasENevoa}
                  onToggle={(v) => onChange({ particulasENevoa: v })}
                />
                <ToggleRow
                  label="Bloom leve"
                  value={options.bloomLeve}
                  onToggle={(v) => onChange({ bloomLeve: v })}
                />
              </div>
            </div>
          )}

          {tab === 'desempenho' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
              <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1">
                <div className="flex items-center justify-between gap-2 py-1 border-b border-[#efe7e2]/10">
                  <span className="text-[11.5px] text-[#efe7e2]/92 tracking-wide uppercase">
                    FPS alvo
                  </span>
                  <div className="flex border border-[#efe7e2]/20 shrink-0">
                    {([30, 60] as const).map((fps) => {
                      const active = options.fpsAlvo === fps;
                      return (
                        <button
                          key={fps}
                          type="button"
                          onClick={() => onChange({ fpsAlvo: fps })}
                          className="px-2.5 py-0.5 font-mono-hud text-[10px] cursor-pointer"
                          style={{
                            backgroundColor: active ? '#7ae3b5' : 'transparent',
                            color: active ? '#0b1914' : 'rgba(239,231,226,0.55)',
                            fontWeight: active ? 600 : 400,
                          }}
                        >
                          {fps}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 py-1">
                  <span className="text-[11.5px] text-[#efe7e2]/92 tracking-wide uppercase">
                    Resolução
                  </span>
                  <div className="flex border border-[#efe7e2]/20 shrink-0">
                    {(['540p', '720p', 'auto'] as ResolucaoAlvo[]).map((res) => {
                      const active = options.resolucao === res;
                      return (
                        <button
                          key={res}
                          type="button"
                          onClick={() => onChange({ resolucao: res })}
                          className="px-2 py-0.5 font-mono-hud text-[9.5px] uppercase cursor-pointer"
                          style={{
                            backgroundColor: active ? '#7ae3b5' : 'transparent',
                            color: active ? '#0b1914' : 'rgba(239,231,226,0.55)',
                            fontWeight: active ? 600 : 400,
                          }}
                        >
                          {res === 'auto' ? 'Auto' : res}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="bg-[#181011]/70 border border-[#efe7e2]/12 px-2.5 py-1">
                <ToggleRow
                  label="Desemp. automático"
                  value={options.desempenhoAutomatico}
                  onToggle={(v) => onChange({ desempenhoAutomatico: v })}
                />
                <ToggleRow
                  label="Áudio (síntese)"
                  value={!options.mutado}
                  onToggle={(v) => onChange({ mutado: !v })}
                />
                <SliderRow
                  label="Volume geral"
                  value={options.volumeAudio}
                  min={0}
                  max={1}
                  step={0.05}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onChange({ volumeAudio: v })}
                />
              </div>
            </div>
          )}
        </div>

        {/* Rodape compacto */}
        <div className="flex items-center justify-between px-2.5 py-1.5 border-t border-[#efe7e2]/15 shrink-0">
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="px-2.5 py-1 bg-[#241214] border border-[#c93b42]/45 text-[10px] font-mono-hud uppercase tracking-wider text-[#f2b8b5] cursor-pointer"
          >
            Restaurar padrão
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1 bg-[#1a3e30] hover:bg-[#22523f] border border-[#7ae3b5] text-[10.5px] font-mono-hud font-semibold tracking-[0.14em] uppercase text-[#dffef0] cursor-pointer"
          >
            Salvar alterações
          </button>
        </div>
      </div>
    </div>
  );
};
