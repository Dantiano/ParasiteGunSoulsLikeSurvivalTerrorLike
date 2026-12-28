import assert from 'node:assert/strict';
import test from 'node:test';
import { FASE1_BALANCE } from '../core/config';
import type { BoxXZ } from '../core/math';
import {
  buildNavGrid,
  countPathSamplesInsideWalls,
  findPath,
  hasClearWalkSegment,
  isCellWalkable,
  octileDistance,
  worldToCell,
} from './pathfinding';

// Exatos colisores do TeatroSubsolo (4 pilares + 4 blocos de poltronas)
const pHalf = 0.44;
const TEATRO_HALF_W = FASE1_BALANCE.salaLargura / 2;
const TEATRO_MIN_Z = FASE1_BALANCE.palcoZ;
const TEATRO_MAX_Z = FASE1_BALANCE.salaComprimento / 2;
const MUTANTE_R = FASE1_BALANCE.mutanteRaio;

const TEATRO_COLLIDERS: readonly BoxXZ[] = [
  { minX: -4.6 - pHalf, maxX: -4.6 + pHalf, minZ: -2.2 - pHalf, maxZ: -2.2 + pHalf, blocksLos: true, height: 5.4 },
  { minX: 4.6 - pHalf, maxX: 4.6 + pHalf, minZ: -2.2 - pHalf, maxZ: -2.2 + pHalf, blocksLos: true, height: 5.4 },
  { minX: -4.6 - pHalf, maxX: -4.6 + pHalf, minZ: 3.8 - pHalf, maxZ: 3.8 + pHalf, blocksLos: true, height: 5.4 },
  { minX: 4.6 - pHalf, maxX: 4.6 + pHalf, minZ: 3.8 - pHalf, maxZ: 3.8 + pHalf, blocksLos: true, height: 5.4 },
  { minX: -7.3, maxX: -2.75, minZ: -0.78, maxZ: 1.78, blocksLos: false, height: 0.9 },
  { minX: 2.75, maxX: 7.3, minZ: -0.78, maxZ: 1.78, blocksLos: false, height: 0.9 },
  { minX: -7.3, maxX: -2.75, minZ: 5.2, maxZ: 7.58, blocksLos: false, height: 0.9 },
  { minX: 2.75, maxX: 7.3, minZ: 5.2, maxZ: 7.58, blocksLos: false, height: 0.9 },
];

test('grade do teatro bloqueia pilares e poltronas e mantem corredor central aberto', () => {
  const grid = buildNavGrid(TEATRO_HALF_W, TEATRO_MIN_Z, TEATRO_MAX_Z, TEATRO_COLLIDERS, 0.5, MUTANTE_R);

  // Corredor central livre
  const aisle = worldToCell(grid, 0, 2.0);
  assert.equal(isCellWalkable(grid, aisle.col, aisle.row), true);

  // Dentro de pilar e poltrona bloqueados
  const pillar = worldToCell(grid, -4.6, -2.2);
  assert.equal(isCellWalkable(grid, pillar.col, pillar.row), false);

  const seat = worldToCell(grid, -5.0, 0.5);
  assert.equal(isCellWalkable(grid, seat.col, seat.row), false);

  // Vao traseiro entre poltrona (1.78) e pilar (3.36) continua navegavel (z ~ 2.55)
  const gap = worldToCell(grid, -5.0, 2.55);
  assert.equal(isCellWalkable(grid, gap.col, gap.row), true);
});

test('desvia de obstaculo com 0/12 amostras dentro de paredes e caminho de 5-9 celulas', () => {
  const grid = buildNavGrid(TEATRO_HALF_W, TEATRO_MIN_Z, TEATRO_MAX_Z, TEATRO_COLLIDERS, 0.5, MUTANTE_R);

  // Contorna o pilar [-4.6, 3.8] pelo lado
  const aroundPillar = findPath(grid, -4.6, 2.55, -2.0, 4.4);
  assert.ok(aroundPillar.cells.length >= 5 && aroundPillar.cells.length <= 9, `esperava 5-9 celulas, recebeu ${aroundPillar.cells.length}`);
  assert.equal(
    countPathSamplesInsideWalls(
      aroundPillar.waypoints,
      12,
      TEATRO_HALF_W,
      TEATRO_MIN_Z,
      TEATRO_MAX_Z,
      TEATRO_COLLIDERS,
      MUTANTE_R * 0.9,
    ),
    0,
  );

  // Contorna a fileira traseira de poltronas [-7.3..-2.75, 5.2..7.58]
  const cases: Array<[number, number, number, number]> = [
    [0, -4.2, -5.0, 8.6], // palco -> atras das poltronas traseiras esquerda
    [-5.8, -3.5, 5.8, 8.8], // canto noroeste -> canto sudeste
    [5.8, 2.55, -5.8, 2.55], // atravessando entre fileiras pelo corredor central
    [-5.0, 2.55, -5.0, 8.6], // logo acima da poltrona traseira -> logo abaixo (linha reta bloqueada!)
  ];

  for (const [sx, sz, gx, gz] of cases) {
    const res = findPath(grid, sx, sz, gx, gz);
    assert.ok(res.waypoints.length >= 4, `caminho curto demais para (${sx},${sz})->(${gx},${gz})`);
    const inside = countPathSamplesInsideWalls(
      res.waypoints,
      12,
      TEATRO_HALF_W,
      TEATRO_MIN_Z,
      TEATRO_MAX_Z,
      TEATRO_COLLIDERS,
      0,
    );
    assert.equal(inside, 0, `amostra dentro de parede em (${sx},${sz})->(${gx},${gz})`);
  }

  // Confirma que a linha reta entre (-5.0, 2.55) e (-5.0, 8.6) realmente e bloqueada
  assert.equal(hasClearWalkSegment(-5.0, 2.55, -5.0, 8.6, TEATRO_COLLIDERS, MUTANTE_R), false);
  const detour = findPath(grid, -5.0, 2.55, -5.0, 8.6);
  const minAbsXOnMiddle = Math.min(
    ...detour.waypoints.filter((p) => p.z > 5.2 && p.z < 7.58).map((p) => Math.abs(p.x)),
  );
  // Deve passar pelo corredor central (|x| <= 2.2) ao inves de furar a poltrona
  assert.ok(minAbsXOnMiddle < 2.3, `esperava desvio pelo corredor central, obteve |x|=${minAbsXOnMiddle}`);
});

test('impede corte diagonal de quinas', () => {
  // Parede diagonal bloqueada em (2,1) e (1,2) -> nao pode ir de (1,1) para (2,2) na diagonal
  const wallBox: BoxXZ = { minX: -8, maxX: 0, minZ: -8, maxZ: 0 };
  const wallBox2: BoxXZ = { minX: 0, maxX: 8, minZ: 0, maxZ: 8 };
  const grid = buildNavGrid(8, -8, 8, [wallBox, wallBox2], 1.0, 0.1);
  // Verifica heuristica octil basica
  assert.ok(Math.abs(octileDistance(0, 0, 3, 4) - (1 + 3 * Math.SQRT2)) < 1e-6);

  const res = findPath(grid, -1.5, 1.5, 1.5, -1.5);
  assert.equal(
    countPathSamplesInsideWalls(res.waypoints, 12, 8, -8, 8, [wallBox, wallBox2], 0),
    0,
  );
});

test('ajusta destino bloqueado para celula livre mais proxima sem travar', () => {
  const grid = buildNavGrid(TEATRO_HALF_W, TEATRO_MIN_Z, TEATRO_MAX_Z, TEATRO_COLLIDERS, 0.5, MUTANTE_R);
  // Player dentro da faixa colada na parede/poltrona (raio do jogador 0.42 < mutante 0.56)
  const res = findPath(grid, 0, -4.2, -5.0, 6.2);
  assert.equal(res.goalSnapped, true);
  assert.ok(res.waypoints.length > 0);
  const inside = countPathSamplesInsideWalls(
    res.waypoints,
    12,
    TEATRO_HALF_W,
    TEATRO_MIN_Z,
    TEATRO_MAX_Z,
    TEATRO_COLLIDERS,
    0,
  );
  assert.equal(inside, 0);
});

test('desempenho do A* abaixo de 1ms por consulta em media', () => {
  const grid = buildNavGrid(TEATRO_HALF_W, TEATRO_MIN_Z, TEATRO_MAX_Z, TEATRO_COLLIDERS, 0.5, MUTANTE_R);
  const t0 = performance.now();
  for (let i = 0; i < 100; i++) {
    findPath(grid, -6.0, -4.5, 5.5, 8.8);
  }
  const avgMs = (performance.now() - t0) / 100;
  assert.ok(avgMs < 1.0, `A* lento demais: ${avgMs.toFixed(3)}ms`);
});
