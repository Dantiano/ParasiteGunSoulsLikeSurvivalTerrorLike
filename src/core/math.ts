/**
 * Colisao AABB no plano XZ com resolucao por penetracao minima,
 * evitando atravessar ou teleportar atraves de paredes.
 */

export interface BoxXZ {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  blocksLos?: boolean;
  height?: number;
}

export interface PosXZ {
  x: number;
  z: number;
}

export function resolveCircleAABB(pos: PosXZ, radius: number, box: BoxXZ): boolean {
  const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));

  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) return false;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    pos.x += (dx / dist) * overlap;
    pos.z += (dz / dist) * overlap;
    return true;
  }

  // Centro dentro da AABB: empurra pelo eixo de menor penetracao
  const penLeft = Math.abs(pos.x - box.minX);
  const penRight = Math.abs(box.maxX - pos.x);
  const penFront = Math.abs(pos.z - box.minZ);
  const penBack = Math.abs(box.maxZ - pos.z);
  const minPen = Math.min(penLeft, penRight, penFront, penBack);

  if (minPen === penLeft) {
    pos.x = box.minX - radius;
  } else if (minPen === penRight) {
    pos.x = box.maxX + radius;
  } else if (minPen === penFront) {
    pos.z = box.minZ - radius;
  } else {
    pos.z = box.maxZ + radius;
  }
  return true;
}

export function resolveArenaBounds(
  pos: PosXZ,
  radius: number,
  halfW: number,
  minZ: number,
  maxZ: number,
  colliders: readonly BoxXZ[],
): void {
  // Resolve obstaculos primeiro (2 passagens para cantos)
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      resolveCircleAABB(pos, radius, colliders[i]);
    }
    if (pos.x < -halfW + radius) pos.x = -halfW + radius;
    if (pos.x > halfW - radius) pos.x = halfW - radius;
    if (pos.z < minZ + radius) pos.z = minZ + radius;
    if (pos.z > maxZ - radius) pos.z = maxZ - radius;
  }
}

/**
 * Resolve separacao entre duas entidades circulares no plano XZ.
 */
export function resolveCirclePair(
  a: PosXZ,
  radiusA: number,
  b: PosXZ,
  radiusB: number,
  weightA = 0.5,
): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const minDist = radiusA + radiusB;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDist * minDist) return false;

  const dist = distSq > 1e-8 ? Math.sqrt(distSq) : 0.001;
  const nx = distSq > 1e-8 ? dx / dist : 1;
  const nz = distSq > 1e-8 ? dz / dist : 0;
  const overlap = minDist - dist;
  const weightB = 1 - weightA;

  a.x -= nx * overlap * weightA;
  a.z -= nz * overlap * weightA;
  b.x += nx * overlap * weightB;
  b.z += nz * overlap * weightB;
  return true;
}

/**
 * Intersecao raio 3D vs esfera (para hitscan preciso na cabeca ou corpo).
 * Retorna distancia t >= 0 ou -1 se nao acertar.
 */
export function intersectRaySphere(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
): number {
  const lx = ox - cx;
  const ly = oy - cy;
  const lz = oz - cz;
  const b = lx * dx + ly * dy + lz * dz;
  const c = lx * lx + ly * ly + lz * lz - radius * radius;
  if (c > 0 && b > 0) return -1;
  const disc = b * b - c;
  if (disc < 0) return -1;
  let t = -b - Math.sqrt(disc);
  if (t < 0) t = 0;
  return t;
}

/**
 * Intersecao raio 3D vs AABB no plano XZ (limitada por altura).
 * Retorna distancia t >= 0 ou -1.
 */
export function intersectRayBoxXZ(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  box: BoxXZ,
  maxDist = 50,
): number {
  const maxY = box.height ?? 5.4;
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-8) {
    if (ox < box.minX || ox > box.maxX) return -1;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - ox) * inv;
    let t2 = (box.maxX - ox) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < box.minZ || oz > box.maxZ) return -1;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - oz) * inv;
    let t2 = (box.maxZ - oz) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < 0 || oy > maxY) return -1;
  } else {
    const inv = 1 / dy;
    let t1 = (0 - oy) * inv;
    let t2 = (maxY - oy) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }

  return tmin >= 0 && tmin <= maxDist ? tmin : -1;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}
