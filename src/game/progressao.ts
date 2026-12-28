/**
 * Progressao por andar (1..10) da Torre Vermelha (puro, sem React/Three.js).
 * Garante curva tensa ate o andar 10 (TTK nunca colapsa no fim da run)
 * e desbloqueia Patrulheiro no andar 4, chefe intermediario no 5 e Ato 3 no 10.
 */
import { FASE1_BALANCE } from '../core/config';

export type EnemyArchetype = 'lanterninha' | 'patrulheiro' | 'sindica_prototipo' | 'nucleo';

export interface FloorSpec {
  readonly floor: number;
  readonly act: 1 | 2 | 3;
  readonly isBossFloor: boolean;
  readonly enemyHp: number;
  readonly enemyDamage: number;
  readonly enemySpeed: number;
  readonly activeEnemies: number;
  readonly patrolUnlocked: boolean;
  readonly archetypes: readonly EnemyArchetype[];
  readonly supplyBoxes: number;
  readonly dnaReward: number;
  /** TTK estimado (segundos) mirando corpo com pistola base e cadencia padrao */
  readonly estimatedBaseTtkSec: number;
}

export const MAX_FLOORS = 10;
export const PATROL_UNLOCK_FLOOR = 4;
export const MID_BOSS_FLOOR = 5;
export const FINAL_BOSS_FLOOR = 10;

export function getFloorSpec(rawFloor: number): FloorSpec {
  const floor = Math.max(1, Math.min(MAX_FLOORS, Math.round(rawFloor)));
  const act: 1 | 2 | 3 = floor <= 3 ? 1 : floor <= 7 ? 2 : 3;
  const isBossFloor = floor === MID_BOSS_FLOOR || floor === FINAL_BOSS_FLOOR;

  // Escala progressiva (andar 1 = exatamente FASE1_BALANCE)
  const step = floor - 1;
  const bossMult = floor === FINAL_BOSS_FLOOR ? 1.55 : floor === MID_BOSS_FLOOR ? 1.32 : 1.0;
  const enemyHp = Math.round(FASE1_BALANCE.mutanteVidaMax * (1 + step * 0.24) * bossMult);
  const enemyDamage = Math.round(FASE1_BALANCE.mutanteDano * (1 + step * 0.06));
  const enemySpeed = Number((FASE1_BALANCE.mutanteVelPerseguir + Math.min(0.85, step * 0.09)).toFixed(2));
  const patrolUnlocked = floor >= PATROL_UNLOCK_FLOOR;

  const activeEnemies =
    floor === FINAL_BOSS_FLOOR
      ? 1
      : floor === MID_BOSS_FLOOR
        ? 1
        : floor <= 2
          ? 1
          : floor <= 6
            ? 2
            : 3;

  const archetypes: EnemyArchetype[] =
    floor === FINAL_BOSS_FLOOR
      ? ['nucleo']
      : floor === MID_BOSS_FLOOR
        ? ['sindica_prototipo']
        : patrolUnlocked
          ? ['lanterninha', 'patrulheiro']
          : ['lanterninha'];

  const supplyBoxes = isBossFloor ? 3 : floor >= 6 ? 2 : 2;
  const dnaReward = isBossFloor ? 65 + floor * 10 : 25 + floor * 8;

  const shotsToKill = Math.ceil(enemyHp / FASE1_BALANCE.tiroDano);
  const estimatedBaseTtkSec = Number(
    (Math.max(0, shotsToKill - 1) * FASE1_BALANCE.cadenciaTiro).toFixed(2),
  );

  return {
    floor,
    act,
    isBossFloor,
    enemyHp,
    enemyDamage,
    enemySpeed,
    activeEnemies,
    patrolUnlocked,
    archetypes,
    supplyBoxes,
    dnaReward,
    estimatedBaseTtkSec,
  };
}

/**
 * Calcula TTK estimado considerando bonus de dano de arma (upgrade) para validar
 * que o jogo nao volta a 0,375 s no fim da run.
 */
export function estimateUpgradedTtkSec(floor: number, weaponDamageMult: number): number {
  const spec = getFloorSpec(floor);
  const effDmg = FASE1_BALANCE.tiroDano * Math.max(1, weaponDamageMult);
  const shots = Math.ceil(spec.enemyHp / effDmg);
  return Number((Math.max(0, shots - 1) * FASE1_BALANCE.cadenciaTiro).toFixed(2));
}
