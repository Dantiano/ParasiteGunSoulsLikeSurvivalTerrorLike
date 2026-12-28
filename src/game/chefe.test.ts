import assert from 'node:assert/strict';
import test from 'node:test';
import { FINAL_BOSS_FLOOR, MID_BOSS_FLOOR } from './progressao';
import { applyBossDamage, createBossForFloor, tickBossState } from './chefe';

test('andares comuns nao criam chefe; andares 5 e 10 criam os chefes corretos', () => {
  assert.equal(createBossForFloor(1), null);
  assert.equal(createBossForFloor(4), null);
  const mid = createBossForFloor(MID_BOSS_FLOOR);
  const fin = createBossForFloor(FINAL_BOSS_FLOOR);
  assert.ok(mid && mid.id === 'sindica_prototipo');
  assert.ok(fin && fin.id === 'nucleo');
  assert.ok(fin.maxHp > mid.maxHp);
});

test('chefe percorre ciclo chase -> windup -> active -> window_open (2x dano) e pode ser derrotado', () => {
  const boss = createBossForFloor(FINAL_BOSS_FLOOR)!;
  assert.equal(boss.pattern, 'chase');
  tickBossState(boss, 3.5);
  assert.equal(boss.pattern, 'sweep_windup');
  tickBossState(boss, 0.7);
  assert.equal(boss.pattern, 'sweep_active');
  tickBossState(boss, 0.25);
  assert.equal(boss.pattern, 'window_open');
  assert.equal(boss.damageMult, 2.0);

  const hit = applyBossDamage(boss, 50, true);
  assert.equal(hit.applied, 100);
  assert.equal(boss.pattern, 'stagger');
  assert.equal(boss.staggerCount, 1);

  const kill = applyBossDamage(boss, boss.hp * 2);
  assert.equal(kill.defeated, true);
  assert.equal(boss.pattern, 'defeated');
});
