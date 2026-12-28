/**
 * Configuracao central da Fase 1 (valores editaveis pelo autor)
 * e opcoes persistidas do jogador.
 */

export type MiraModo = 'hold' | 'toggle';
export type QualidadeGrafica = 'baixa' | 'media' | 'alta';
export type ResolucaoAlvo = '540p' | '720p' | 'auto';
export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export type InputDeviceType = 'touch' | 'kbm' | 'gamepad';

export interface KeyBindings {
  dodge: string;
  reload: string;
  interact: string;
  energy: string;
  heal: string;
  ads: string;
  fire: string;
  pause: string;
}

export interface GamepadBindings {
  fire: number;
  ads: number;
  interact: number;
  dodge: number;
  reload: number;
  heal: number;
  energy: number;
  pause: number;
}

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  dodge: 'Space',
  reload: 'KeyR',
  interact: 'KeyE',
  energy: 'KeyQ',
  heal: 'KeyF',
  ads: 'KeyV',
  fire: 'KeyJ',
  pause: 'KeyP',
};

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  fire: 7, // RT / R2
  ads: 6, // LT / L2
  interact: 0, // A / Cross
  dodge: 1, // B / Circle
  reload: 2, // X / Square
  heal: 4, // LB / L1
  energy: 5, // RB / R1
  pause: 9, // Start / Options
};

export interface GameOptions {
  // Controles Touch (mantem chaves legadas para compatibilidade)
  sensibilidadeOlhar: number;
  sensibilidadeMirar: number;
  miraModo: MiraModo;
  inverterY: boolean;
  tamanhoBotoes: number;
  posicaoBotoesX: number; // px offset (-40..40)
  posicaoBotoesY: number; // px offset (-20..40)
  opacidadeBotoes: number; // 0.4..1.0
  botaoAtirarEsquerdo: boolean;
  correrAutomatico: boolean;
  // Teclado e Mouse (sensibilidade separada do touch)
  sensibilidadeMouseOlhar: number;
  sensibilidadeMouseMirar: number;
  // Gamepad Bluetooth / USB
  gamepadSensibilidade: number;
  gamepadInverterY: boolean;
  gamepadZonaMorta: number;
  // Feedback haptico opcional (somente quando suportado)
  vibracao: boolean;
  // Remapeamento
  keyBindings: KeyBindings;
  gamepadBindings: GamepadBindings;
  // Graficos
  qualidade: QualidadeGrafica;
  fov: number;
  balancoCamera: boolean;
  tremidaDano: boolean;
  particulasENevoa: boolean;
  bloomLeve: boolean;
  // Desempenho
  fpsAlvo: 30 | 60;
  resolucao: ResolucaoAlvo;
  desempenhoAutomatico: boolean;
  // Audio
  mutado: boolean;
  volumeAudio: number;
}

export const DEFAULT_OPTIONS: GameOptions = {
  sensibilidadeOlhar: 1.0,
  sensibilidadeMirar: 0.55,
  miraModo: 'hold',
  inverterY: false,
  tamanhoBotoes: 1.0,
  posicaoBotoesX: 0,
  posicaoBotoesY: 0,
  opacidadeBotoes: 0.9,
  botaoAtirarEsquerdo: false,
  correrAutomatico: false,
  sensibilidadeMouseOlhar: 1.0,
  sensibilidadeMouseMirar: 0.55,
  gamepadSensibilidade: 1.25,
  gamepadInverterY: false,
  gamepadZonaMorta: 0.16,
  vibracao: true,
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
  gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
  qualidade: 'media',
  fov: 72,
  balancoCamera: true,
  tremidaDano: true,
  particulasENevoa: true,
  bloomLeve: true,
  fpsAlvo: 60,
  resolucao: 'auto',
  desempenhoAutomatico: true,
  mutado: false,
  volumeAudio: 0.75,
};

const OPTIONS_STORAGE_KEY = 'mito_eve_options_v1';
const BEST_TIME_STORAGE_KEY = 'mito_eve_best_time_f1_v1';

export function loadOptions(): GameOptions {
  try {
    const raw = localStorage.getItem(OPTIONS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_OPTIONS,
        keyBindings: { ...DEFAULT_KEY_BINDINGS },
        gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
      };
    }
    const parsed = JSON.parse(raw) as Partial<GameOptions>;
    const rawKeys = (parsed.keyBindings ?? {}) as Partial<KeyBindings>;
    const rawPad = (parsed.gamepadBindings ?? {}) as Partial<GamepadBindings>;
    return {
      ...DEFAULT_OPTIONS,
      ...parsed,
      sensibilidadeOlhar: clampNum(parsed.sensibilidadeOlhar, 0.3, 2.5, DEFAULT_OPTIONS.sensibilidadeOlhar),
      sensibilidadeMirar: clampNum(parsed.sensibilidadeMirar, 0.2, 2.0, DEFAULT_OPTIONS.sensibilidadeMirar),
      miraModo: parsed.miraModo === 'toggle' ? 'toggle' : 'hold',
      inverterY: Boolean(parsed.inverterY),
      tamanhoBotoes: clampNum(parsed.tamanhoBotoes, 0.8, 1.3, DEFAULT_OPTIONS.tamanhoBotoes),
      posicaoBotoesX: clampNum(parsed.posicaoBotoesX, -40, 40, DEFAULT_OPTIONS.posicaoBotoesX),
      posicaoBotoesY: clampNum(parsed.posicaoBotoesY, -20, 40, DEFAULT_OPTIONS.posicaoBotoesY),
      opacidadeBotoes: clampNum(parsed.opacidadeBotoes, 0.4, 1.0, DEFAULT_OPTIONS.opacidadeBotoes),
      botaoAtirarEsquerdo: Boolean(parsed.botaoAtirarEsquerdo),
      correrAutomatico: Boolean(parsed.correrAutomatico),
      sensibilidadeMouseOlhar: clampNum(
        parsed.sensibilidadeMouseOlhar,
        0.2,
        3.0,
        DEFAULT_OPTIONS.sensibilidadeMouseOlhar,
      ),
      sensibilidadeMouseMirar: clampNum(
        parsed.sensibilidadeMouseMirar,
        0.15,
        2.5,
        DEFAULT_OPTIONS.sensibilidadeMouseMirar,
      ),
      gamepadSensibilidade: clampNum(
        parsed.gamepadSensibilidade,
        0.4,
        2.5,
        DEFAULT_OPTIONS.gamepadSensibilidade,
      ),
      gamepadInverterY: Boolean(parsed.gamepadInverterY),
      gamepadZonaMorta: clampNum(
        parsed.gamepadZonaMorta,
        0.05,
        0.4,
        DEFAULT_OPTIONS.gamepadZonaMorta,
      ),
      vibracao: parsed.vibracao ?? DEFAULT_OPTIONS.vibracao,
      keyBindings: {
        dodge: typeof rawKeys.dodge === 'string' && rawKeys.dodge ? rawKeys.dodge : DEFAULT_KEY_BINDINGS.dodge,
        reload: typeof rawKeys.reload === 'string' && rawKeys.reload ? rawKeys.reload : DEFAULT_KEY_BINDINGS.reload,
        interact:
          typeof rawKeys.interact === 'string' && rawKeys.interact
            ? rawKeys.interact
            : DEFAULT_KEY_BINDINGS.interact,
        energy: typeof rawKeys.energy === 'string' && rawKeys.energy ? rawKeys.energy : DEFAULT_KEY_BINDINGS.energy,
        heal: typeof rawKeys.heal === 'string' && rawKeys.heal ? rawKeys.heal : DEFAULT_KEY_BINDINGS.heal,
        ads: typeof rawKeys.ads === 'string' && rawKeys.ads ? rawKeys.ads : DEFAULT_KEY_BINDINGS.ads,
        fire: typeof rawKeys.fire === 'string' && rawKeys.fire ? rawKeys.fire : DEFAULT_KEY_BINDINGS.fire,
        pause: typeof rawKeys.pause === 'string' && rawKeys.pause ? rawKeys.pause : DEFAULT_KEY_BINDINGS.pause,
      },
      gamepadBindings: {
        fire: clampInt(rawPad.fire, 0, 17, DEFAULT_GAMEPAD_BINDINGS.fire),
        ads: clampInt(rawPad.ads, 0, 17, DEFAULT_GAMEPAD_BINDINGS.ads),
        interact: clampInt(rawPad.interact, 0, 17, DEFAULT_GAMEPAD_BINDINGS.interact),
        dodge: clampInt(rawPad.dodge, 0, 17, DEFAULT_GAMEPAD_BINDINGS.dodge),
        reload: clampInt(rawPad.reload, 0, 17, DEFAULT_GAMEPAD_BINDINGS.reload),
        heal: clampInt(rawPad.heal, 0, 17, DEFAULT_GAMEPAD_BINDINGS.heal),
        energy: clampInt(rawPad.energy, 0, 17, DEFAULT_GAMEPAD_BINDINGS.energy),
        pause: clampInt(rawPad.pause, 0, 17, DEFAULT_GAMEPAD_BINDINGS.pause),
      },
      qualidade:
        parsed.qualidade === 'baixa' || parsed.qualidade === 'alta' ? parsed.qualidade : 'media',
      fov: clampNum(parsed.fov, 60, 95, DEFAULT_OPTIONS.fov),
      balancoCamera: parsed.balancoCamera ?? DEFAULT_OPTIONS.balancoCamera,
      tremidaDano: parsed.tremidaDano ?? DEFAULT_OPTIONS.tremidaDano,
      particulasENevoa: parsed.particulasENevoa ?? DEFAULT_OPTIONS.particulasENevoa,
      bloomLeve: parsed.bloomLeve ?? DEFAULT_OPTIONS.bloomLeve,
      fpsAlvo: parsed.fpsAlvo === 30 ? 30 : 60,
      resolucao:
        parsed.resolucao === '540p' || parsed.resolucao === '720p' ? parsed.resolucao : 'auto',
      desempenhoAutomatico: parsed.desempenhoAutomatico ?? DEFAULT_OPTIONS.desempenhoAutomatico,
      mutado: Boolean(parsed.mutado),
      volumeAudio: clampNum(parsed.volumeAudio, 0, 1, DEFAULT_OPTIONS.volumeAudio),
    };
  } catch {
    return {
      ...DEFAULT_OPTIONS,
      keyBindings: { ...DEFAULT_KEY_BINDINGS },
      gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
    };
  }
}

export function saveOptions(opts: GameOptions): void {
  try {
    localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(opts));
  } catch {
    // ignore storage quota errors
  }
}

export function loadBestTime(): number | null {
  try {
    const raw = localStorage.getItem(BEST_TIME_STORAGE_KEY);
    if (!raw) return null;
    const val = Number(raw);
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

export function saveBestTime(seconds: number): void {
  try {
    const prev = loadBestTime();
    if (prev === null || seconds < prev) {
      localStorage.setItem(BEST_TIME_STORAGE_KEY, seconds.toFixed(2));
    }
  } catch {
    // ignore
  }
}

export function applyRadialDeadzone(
  x: number,
  y: number,
  deadzone: number,
): { x: number; y: number; mag: number } {
  const dz = Math.max(0, Math.min(0.85, deadzone));
  const mag = Math.hypot(x, y);
  if (mag <= dz || mag < 1e-6) {
    return { x: 0, y: 0, mag: 0 };
  }
  const scaled = Math.min(1, (mag - dz) / (1 - dz));
  return { x: (x / mag) * scaled, y: (y / mag) * scaled, mag: scaled };
}

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'ESPAÇO';
  if (code === 'Escape') return 'ESC';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  return code.toUpperCase();
}

export function formatGamepadButton(index: number): string {
  const labels: Record<number, string> = {
    0: 'A / ×',
    1: 'B / ○',
    2: 'X / □',
    3: 'Y / △',
    4: 'LB / L1',
    5: 'RB / R1',
    6: 'LT / L2',
    7: 'RT / R2',
    8: 'SELECT',
    9: 'START',
    10: 'L3',
    11: 'R3',
    12: 'D↑',
    13: 'D↓',
    14: 'D←',
    15: 'D→',
  };
  return labels[index] ?? `BTN ${index}`;
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, Math.round(v)));
}

/**
 * Parametros de balanceamento da Fase 1 (valores padrao Souls-lite provisorios).
 * Os 4 valores base vieram do ESTADO.md: tiro=18, cura=+35/20 ATP, energia=52/28 ATP.
 */
export const FASE1_BALANCE = {
  // Sala do teatro (andar -1 da Torre Vermelha / Delegacia 14)
  salaLargura: 16,
  salaComprimento: 22,
  salaAltura: 5.4,
  palcoZ: -6.2, // palco de z = -11 ate -6.2
  palcoAltura: 0.65,

  // Iara
  iaraVidaMax: 100,
  iaraRaio: 0.42,
  iaraAlturaOlhos: 1.62,
  velAndar: 3.3,
  velCorrer: 5.8,
  velMirando: 2.1,

  // ATP (barra unica: correr, esquivar e poderes)
  atpMax: 100,
  atpRegenPorSeg: 12,
  atpRegenDelay: 1.05,
  custoCorrerAtpPorSeg: 19,

  // Esquiva com invencibilidade curta (i-frames)
  esquivaCustoAtp: 24,
  esquivaDuracao: 0.34,
  esquivaIFrames: 0.25,
  esquivaVelocidade: 11.8,
  esquivaCooldown: 0.55,

  // Pistola de servico 9mm (pente curto, recarga lenta e vulneravel)
  tiroDano: 18,
  tiroMultHeadshot: 1.75,
  penteMax: 8,
  reservaInicial: 24,
  cadenciaTiro: 0.36,
  tempoRecarga: 1.9,
  spreadQuadril: 0.015,
  spreadMira: 0.0025,
  adsFovDelta: 14,

  // Poderes (tempo real, sem ATB)
  curaVida: 35,
  curaCustoAtp: 20,
  curaCooldown: 9.5,
  energiaDano: 52,
  energiaCustoAtp: 28,
  energiaCooldown: 5.0,

  // Mutante mitocondrial (1 na Fase 1, rapido e perigoso)
  mutanteVidaMax: 180,
  mutanteRaio: 0.56,
  mutanteDano: 30, // 4 golpes para matar Iara de 100 HP (100->70->40->10->0)
  mutanteVelPerseguir: 3.55,
  mutanteAlcanceAtaque: 2.25,
  mutanteAlcanceAcerto: 2.65,
  mutanteTelegraph: 0.52,
  mutanteAtivo: 0.16,
  mutanteRecuperacao: 0.72,
  mutanteStagger: 0.28,
  mutanteKoDuracao: 0.9,

  // Coleta de municao no teatro
  caixaMunicaoQtd: 6,
  caixaRaioColeta: 1.05,
} as const;
