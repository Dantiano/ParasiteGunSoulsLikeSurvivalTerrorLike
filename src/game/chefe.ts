/**
 * Maquina de estados pura dos chefes dos andares 5 (Prototipo da Sindica) e 10 (Nucleo Vermelho).
 * Controla fases, janelas de vulnerabilidade e interrupcao (stagger), sem React/Three.js.
 */
import { FINAL_BOSS_FLOOR, getFloorSpec, MID_BOSS_FLOOR } from './progressao';

export type BossId = 'sindica_prototipo' | 'nucleo';
export type BossPattern = 'chase' | 'window_open' | 'sweep_windup' | 'sweep_active' | 'stagger' | 'defeated';

export interface BossSim {
  readonly id: BossId;
  readonly floor: number;
  readonly name: string;
  readonly maxHp: number;
  hp: number;
  phase: 1 | 2 | 3;
  pattern: BossPattern;
  patternTimer: number;
  /** Multiplicador de dano recebido (2.0 durante janela vulneravel). */
  damageMult: number;
  /** Quantas vezes o chefe entrou em stagger nesta luta. */
  staggerCount: number;
}

export function createBossForFloor(floor: number): BossSim | null {
  if (floor !== MID_BOSS_FLOOR && floor !== FINAL_BOSS_FLOOR) return null;
  const spec = getFloorSpec(floor);
  const isFinal = floor === FINAL_BOSS_FLOOR;
  return {
    id: isFinal ? 'nucleo' : 'sindica_prototipo',
    floor,
    name: isFinal ? 'NÚCLEO VERMELHO' : 'PROTÓTIPO DA SÍNDICA',
    maxHp: spec.enemyHp,
    hp: spec.enemyHp,
    phase: 1,
    pattern: 'chase',
    patternTimer: isFinal ? 3.2 : 3.8,
    damageMult: 1.0,
    staggerCount: 0,
  };
}

export function updateBossPhase(boss: BossSim): void {
  const ratio = boss.hp / boss.maxHp;
  if (ratio <= 0.35) boss.phase = 3;
  else if (ratio <= 0.7) boss.phase = 2;
  else boss.phase = 1;
}

export function tickBossState(boss: BossSim, dt: number): void {
  if (boss.pattern === 'defeated') return;
  boss.patternTimer -= dt;
  if (boss.patternTimer > 0) return;

  const speedUp = boss.phase === 3 ? 0.72 : boss.phase === 2 ? 0.85 : 1.0;

  if (boss.pattern === 'chase') {
    boss.pattern = 'sweep_windup';
    boss.patternTimer = 0.65 * speedUp;
    boss.damageMult = 1.25;
  } else if (boss.pattern === 'sweep_windup') {
    boss.pattern = 'sweep_active';
    boss.patternTimer = 0.22;
    boss.damageMult = 1.0;
  } else if (boss.pattern === 'sweep_active') {
    boss.pattern = 'window_open';
    boss.patternTimer = (boss.id === 'nucleo' ? 2.1 : 2.5) * speedUp;
    boss.damageMult = 2.0; // janela clara de punicao
  } else if (boss.pattern === 'window_open' || boss.pattern === 'stagger') {
    boss.pattern = 'chase';
    boss.patternTimer = 3.0 * speedUp;
    boss.damageMult = 1.0;
  }
}

export function applyBossDamage(
  boss: BossSim,
  baseDamage: number,
  isEnergyInterrupt = false,
): { applied: number; defeated: boolean } {
  if (boss.pattern === 'defeated') return { applied: 0, defeated: true };
  const applied = Math.max(1, Math.round(baseDamage * boss.damageMult));
  boss.hp = Math.max(0, boss.hp - applied);
  updateBossPhase(boss);

  if (boss.hp === 0) {
    boss.pattern = 'defeated';
    boss.damageMult = 0;
    return { applied, defeated: true };
  }

  if (isEnergyInterrupt && boss.pattern !== 'stagger') {
    boss.pattern = 'stagger';
    boss.patternTimer = 1.2;
    boss.damageMult = 1.65;
    boss.staggerCount += 1;
  }
  return { applied, defeated: false };
}
