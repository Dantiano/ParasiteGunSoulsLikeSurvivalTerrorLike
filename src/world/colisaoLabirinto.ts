/**
 * Colisao segura para o labirinto 8x8 (separacao por eixo + penetracao minima).
 * Resolve primeiro eixo X, depois eixo Z (soX -> soZ -> para) impedindo atravessar paredes.
 */
import { type BoxXZ, type PosXZ, resolveArenaBounds } from '../core/math';
import type { MazeFloorData } from './labirinto';

export interface MoveResult {
  x: number;
  z: number;
  hitX: boolean;
  hitZ: boolean;
}

/** Verifica se um circulo de raio r colide com alguma parede interna ou limite externo. */
export function collidesWithMaze(
  x: number,
  z: number,
  radius: number,
  maze: Pick<MazeFloorData, 'halfW' | 'minZ' | 'maxZ' | 'colliders'>,
): boolean {
  if (
    x < -maze.halfW + radius ||
    x > maze.halfW - radius ||
    z < maze.minZ + radius ||
    z > maze.maxZ - radius
  ) {
    return true;
  }
  const cols = maze.colliders;
  for (let i = 0; i < cols.length; i++) {
    const b: BoxXZ = cols[i];
    const cx = x < b.minX ? b.minX : x > b.maxX ? b.maxX : x;
    const cz = z < b.minZ ? b.minZ : z > b.maxZ ? b.maxZ : z;
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

/**
 * Desloca uma entidade circular usando separacao de eixos (soX -> soZ -> resolveArenaBounds).
 * Em passos grandes (ex.: esquiva), subdivide automaticamente para impedir tunneling.
 */
export function moveEntityInMaze(
  current: PosXZ,
  deltaX: number,
  deltaZ: number,
  radius: number,
  maze: Pick<MazeFloorData, 'halfW' | 'minZ' | 'maxZ' | 'colliders'>,
): MoveResult {
  const dist = Math.hypot(deltaX, deltaZ);
  const maxStep = Math.max(0.15, radius * 0.65);
  const steps = Math.max(1, Math.ceil(dist / maxStep));
  const sx = deltaX / steps;
  const sz = deltaZ / steps;

  const pos: PosXZ = { x: current.x, z: current.z };
  let hitX = false;
  let hitZ = false;

  for (let i = 0; i < steps; i++) {
    const candX = pos.x + sx;
    if (!collidesWithMaze(candX, pos.z, radius, maze)) {
      pos.x = candX;
    } else {
      hitX = true;
    }

    const candZ = pos.z + sz;
    if (!collidesWithMaze(pos.x, candZ, radius, maze)) {
      pos.z = candZ;
    } else {
      hitZ = true;
    }

    resolveArenaBounds(pos, radius, maze.halfW, maze.minZ, maze.maxZ, maze.colliders);
  }

  return { x: pos.x, z: pos.z, hitX, hitZ };
}
