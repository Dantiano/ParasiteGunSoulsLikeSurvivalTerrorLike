import assert from 'node:assert/strict';
import test from 'node:test';
import { FASE1_BALANCE } from '../core/config';
import {
  estimateUpgradedTtkSec,
  FINAL_BOSS_FLOOR,
  getFloorSpec,
  MID_BOSS_FLOOR,
  PATROL_UNLOCK_FLOOR,
} from './progressao';

test('andar 1 preserva exatamente os parametros da Fase 1', () => {
  const f1 = getFloorSpec(1);
  assert.equal(f1.enemyHp, FASE1_BALANCE.mutanteVidaMax);
  assert.equal(f1.enemyDamage, FASE1_BALANCE.mutanteDano);
  assert.equal(f1.enemySpeed, FASE1_BALANCE.mutanteVelPerseguir);
  assert.equal(f1.patrolUnlocked, false);
  assert.deepEqual(f1.archetypes, ['lanterninha']);
});

test('Patrulheiro desbloqueia exatamente no andar 4 e chefes nos andares 5 e 10', () => {
  assert.equal(getFloorSpec(PATROL_UNLOCK_FLOOR - 1).patrolUnlocked, false);
  assert.equal(getFloorSpec(PATROL_UNLOCK_FLOOR).patrolUnlocked, true);
  assert.ok(getFloorSpec(PATROL_UNLOCK_FLOOR).archetypes.includes('patrulheiro'));
  assert.equal(getFloorSpec(MID_BOSS_FLOOR).isBossFloor, true);
  assert.equal(getFloorSpec(FINAL_BOSS_FLOOR).isBossFloor, true);
  assert.deepEqual(getFloorSpec(FINAL_BOSS_FLOOR).archetypes, ['nucleo']);
});

test('curva de HP mantem TTK acima de 2.5s mesmo com arma maximizada (+75%)', () => {
  const f1 = getFloorSpec(1);
  const f5 = getFloorSpec(5);
  const f10 = getFloorSpec(10);
  assert.ok(f5.enemyHp > f1.enemyHp * 2);
  assert.ok(f10.enemyHp > f5.enemyHp * 1.5);
  assert.ok(estimateUpgradedTtkSec(10, 1.75) >= 2.5, 'TTK do andar 10 nao pode colapsar');
  assert.ok(f10.enemySpeed > f1.enemySpeed);
});
