import assert from 'node:assert/strict';
import test from 'node:test';
import { buildNavGrid, countPathSamplesInsideWalls, findPath } from '../ai/pathfinding';
import { collidesWithMaze, moveEntityInMaze } from './colisaoLabirinto';
import { bfsDistances, generateMazeFloor } from './labirinto';

test('labirinto 8x8 e deterministico por seed e 100% conexo do spawn ate saida e suprimentos', () => {
  const a = generateMazeFloor(2026);
  const b = generateMazeFloor(2026);
  assert.deepEqual(Array.from(a.passages), Array.from(b.passages));
  assert.equal(a.cols, 8);
  assert.equal(a.rows, 8);

  const dist = bfsDistances(a.passages, a.cols, a.rows, a.spawnCell);
  for (let i = 0; i < dist.length; i++) {
    assert.ok(dist[i] >= 0, `celula ${i} desconectada`);
  }
  assert.ok(dist[a.exitCell.row * a.cols + a.exitCell.col] >= 6);
  for (const s of a.supplyCells) {
    assert.ok(dist[s.row * a.cols + s.col] >= 2);
  }
});

test('pathfinding A* navega do spawn ate a saida do labirinto 8x8 com 0/12 amostras na parede', () => {
  const maze = generateMazeFloor(4242);
  const grid = buildNavGrid(maze.halfW, maze.minZ, maze.maxZ, maze.colliders, 0.7, 0.56);
  const res = findPath(
    grid,
    maze.spawnWorld.x,
    maze.spawnWorld.z,
    maze.exitWorld.x,
    maze.exitWorld.z,
  );
  assert.ok(res.waypoints.length >= 6, 'caminho deve ter multiplos waypoints');
  const inside = countPathSamplesInsideWalls(
    [maze.spawnWorld, ...res.waypoints],
    12,
    maze.halfW,
    maze.minZ,
    maze.maxZ,
    maze.colliders,
    0,
  );
  assert.equal(inside, 0);
});

test('colisao do labirinto impede atravessar paredes mesmo em passo longo (esquiva)', () => {
  const maze = generateMazeFloor(1337, { loopChance: 0 });
  const radius = 0.42;
  // Tenta atravessar a parede mais proxima com delta enorme (15 m)
  const w = maze.walls[0];
  const isVertical = w.depth > w.width;
  const start = isVertical ? { x: w.x - 1.2, z: w.z } : { x: w.x, z: w.z - 1.2 };
  const dx = isVertical ? 15 : 0;
  const dz = isVertical ? 0 : 15;

  const moved = moveEntityInMaze(start, dx, dz, radius, maze);
  assert.equal(collidesWithMaze(moved.x, moved.z, radius, maze), false);
  if (isVertical) {
    assert.ok(moved.x < w.box.minX, 'nao deve atravessar parede vertical');
    assert.equal(moved.hitX, true);
  } else {
    assert.ok(moved.z < w.box.minZ, 'nao deve atravessar parede horizontal');
    assert.equal(moved.hitZ, true);
  }
});
