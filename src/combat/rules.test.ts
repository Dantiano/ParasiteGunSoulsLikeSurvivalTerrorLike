import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDamageToMutant,
  applyDamageToPlayer,
  consumeShot,
  createMutantSim,
  createPlayerSim,
  createRunStats,
  startReload,
  tickMutantState,
  tickPlayerTimers,
  triggerDodge,
  triggerEnergyShot,
  triggerHeal,
} from './rules';
import { intersectRaySphere, resolveCircleAABB } from '../core/math';
import {
  applyRadialDeadzone,
  FASE1_BALANCE,
  formatGamepadButton,
  formatKeyCode,
} from '../core/config';

test('Iara morre em 4 golpes cheios do mutante (regra Souls-lite 3-4 golpes)', () => {
  const p = createPlayerSim();
  const s = createRunStats();
  for (let i = 0; i < 3; i++) {
    assert.equal(applyDamageToPlayer(p, FASE1_BALANCE.mutanteDano, s), true);
    assert.ok(p.vida > 0, `deve sobreviver ao golpe ${i + 1}`);
  }
  assert.equal(applyDamageToPlayer(p, FASE1_BALANCE.mutanteDano, s), true);
  assert.equal(p.vida, 0);
  assert.equal(s.damageTaken, FASE1_BALANCE.mutanteDano * 4);
});

test('Esquiva gasta ATP, concede i-frames e bloqueia dano durante invencibilidade', () => {
  const p = createPlayerSim();
  const s = createRunStats();
  assert.equal(triggerDodge(p, 1, 0, s), true);
  assert.equal(p.atp, FASE1_BALANCE.atpMax - FASE1_BALANCE.esquivaCustoAtp);
  assert.equal(applyDamageToPlayer(p, 30, s), false);
  assert.equal(p.vida, p.vidaMax);
  // Apos acabar i-frames, volta a tomar dano
  tickPlayerTimers(p, FASE1_BALANCE.esquivaIFrames + 0.05);
  assert.equal(applyDamageToPlayer(p, 30, s), true);
  assert.equal(p.vida, p.vidaMax - 30);
});

test('ATP gasta correndo e regenera somente apos atraso', () => {
  const p = createPlayerSim();
  p.sprinting = true;
  tickPlayerTimers(p, 1.0);
  assert.ok(p.atp < p.atpMax);
  const drained = p.atp;
  p.sprinting = false;
  tickPlayerTimers(p, 0.4);
  assert.equal(p.atp, drained, 'nao deve regenerar durante atpRegenDelay');
  tickPlayerTimers(p, 1.2);
  assert.ok(p.atp > drained, 'deve regenerar apos atraso');
});

test('Tiro gasta municao (nao ATP) e recarga lenta repoe o pente', () => {
  const p = createPlayerSim();
  const s = createRunStats();
  const atpAntes = p.atp;
  assert.equal(consumeShot(p, s), true);
  assert.equal(p.municao, FASE1_BALANCE.penteMax - 1);
  assert.equal(p.atp, atpAntes);
  assert.equal(startReload(p), true);
  assert.equal(consumeShot(p, s), false, 'nao deve atirar recarregando');
  tickPlayerTimers(p, FASE1_BALANCE.tempoRecarga + 0.05);
  assert.equal(p.reloading, false);
  assert.equal(p.municao, FASE1_BALANCE.penteMax);
  assert.equal(p.reserva, FASE1_BALANCE.reservaInicial - 1);
});

test('Cura Mitocondrial e Disparo de Energia respeitam ATP e cooldown', () => {
  const p = createPlayerSim();
  const s = createRunStats();
  p.vida = 50;
  assert.equal(triggerHeal(p, s), true);
  assert.equal(p.vida, 85);
  assert.equal(p.atp, 80);
  assert.equal(triggerHeal(p, s), false, 'cooldown ativo');

  assert.equal(triggerEnergyShot(p, s), true);
  assert.equal(p.atp, 52);
  assert.equal(triggerEnergyShot(p, s), false, 'cooldown ativo');
});

test('Mutante executa windup -> active -> recover e headshot causa stagger', () => {
  const m = createMutantSim();
  const s = createRunStats();
  const r1 = tickMutantState(m, 0.016, 1.8);
  assert.equal(r1.startedWindup, true);
  assert.equal(m.state, 'windup');
  tickMutantState(m, FASE1_BALANCE.mutanteTelegraph + 0.02, 1.8);
  assert.equal(m.state, 'active');
  const r3 = tickMutantState(m, 0.02, 1.8);
  assert.equal(r3.hitPlayer, true);

  const dmg = applyDamageToMutant(m, 18, true, false, s);
  assert.equal(dmg.dealt, Math.round(18 * FASE1_BALANCE.tiroMultHeadshot));
  assert.equal(m.state, 'stagger');
});

test('Colisao AABB XZ empurra pelo eixo de menor penetracao', () => {
  const pos = { x: 0.9, z: 0 };
  const hit = resolveCircleAABB(pos, 0.4, { minX: -1, maxX: 1, minZ: -1, maxZ: 1 });
  assert.equal(hit, true);
  assert.ok(Math.abs(pos.x - 1.4) < 0.001);
  assert.equal(pos.z, 0);
});

test('Raycast esfera detecta acerto frontal e erra fora do alvo', () => {
  const hit = intersectRaySphere(0, 1.6, 5, 0, 0, -1, 0, 1.6, 0, 0.3);
  assert.ok(hit > 4.5 && hit < 4.9);
  const miss = intersectRaySphere(0, 1.6, 5, 0.5, 0, -0.86, 0, 1.6, 0, 0.3);
  assert.equal(miss, -1);
});

test('Zona morta radial do gamepad zera drift e reescala suavemente', () => {
  const drift = applyRadialDeadzone(0.1, 0.08, 0.16);
  assert.equal(drift.mag, 0);
  assert.equal(drift.x, 0);
  assert.equal(drift.y, 0);

  const mid = applyRadialDeadzone(0.58, 0, 0.16);
  assert.ok(Math.abs(mid.mag - 0.5) < 0.01);
  assert.ok(Math.abs(mid.x - 0.5) < 0.01);

  const full = applyRadialDeadzone(1, 0, 0.16);
  assert.equal(full.mag, 1);
  assert.equal(full.x, 1);
});

test('Formatadores de tecla e botao de gamepad retornam rotulos legiveis', () => {
  assert.equal(formatKeyCode('KeyE'), 'E');
  assert.equal(formatKeyCode('Space'), 'ESPAÇO');
  assert.equal(formatKeyCode('Escape'), 'ESC');
  assert.equal(formatGamepadButton(0), 'A / ×');
  assert.equal(formatGamepadButton(7), 'RT / R2');
  assert.equal(formatGamepadButton(9), 'START');
});
