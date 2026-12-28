/**
 * Gerador procedural de labirinto 8x8 (puro, deterministico por seed, zero React/Three.js).
 * Cria corredores em grade com loops estrategicos para permitir esquiva e flanqueio,
 * alem de converter paredes em colisores AABB XZ compativeis com pathfinding A*.
 */
import type { BoxXZ, PosXZ } from '../core/math';

export type DirFlag = 1 | 2 | 4 | 8;

export const DIR_N: DirFlag = 1; // z - 1
export const DIR_E: DirFlag = 2; // x + 1
export const DIR_S: DirFlag = 4; // z + 1
export const DIR_W: DirFlag = 8; // x - 1

export interface MazeCellPos {
  col: number;
  row: number;
}

export interface MazeWallSegment {
  x: number;
  z: number;
  width: number;
  depth: number;
  box: BoxXZ;
}

export interface MazeFloorData {
  readonly seed: number;
  readonly cols: number;
  readonly rows: number;
  readonly cellSize: number;
  readonly wallThickness: number;
  readonly wallHeight: number;
  readonly halfW: number;
  readonly minZ: number;
  readonly maxZ: number;
  /** Bitmask de passagens abertas por celula (DIR_N | DIR_E | DIR_S | DIR_W) */
  readonly passages: Uint8Array;
  readonly walls: MazeWallSegment[];
  readonly colliders: BoxXZ[];
  readonly spawnCell: MazeCellPos;
  readonly exitCell: MazeCellPos;
  readonly mutantSpawns: MazeCellPos[];
  readonly supplyCells: MazeCellPos[];
  readonly spawnWorld: PosXZ;
  readonly exitWorld: PosXZ;
}

export interface GenerateMazeOptions {
  cols?: number;
  rows?: number;
  cellSize?: number;
  wallThickness?: number;
  wallHeight?: number;
  /** Fracao de paredes internas extras abertas para criar loops (0..0.35) */
  loopChance?: number;
  mutantCount?: number;
  supplyCount?: number;
}

/** PRNG deterministico (Mulberry32) para reprodutibilidade nos testes e seeds. */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mazeCellToWorld(
  col: number,
  row: number,
  cols: number,
  rows: number,
  cellSize: number,
): PosXZ {
  const halfW = (cols * cellSize) / 2;
  const halfL = (rows * cellSize) / 2;
  return {
    x: -halfW + (col + 0.5) * cellSize,
    z: -halfL + (row + 0.5) * cellSize,
  };
}

export function worldToMazeCell(
  x: number,
  z: number,
  cols: number,
  rows: number,
  cellSize: number,
): MazeCellPos {
  const halfW = (cols * cellSize) / 2;
  const halfL = (rows * cellSize) / 2;
  const rawC = Math.floor((x + halfW) / cellSize);
  const rawR = Math.floor((z + halfL) / cellSize);
  return {
    col: Math.max(0, Math.min(cols - 1, rawC)),
    row: Math.max(0, Math.min(rows - 1, rawR)),
  };
}

export function bfsDistances(
  passages: Uint8Array,
  cols: number,
  rows: number,
  start: MazeCellPos,
): Int32Array {
  const dist = new Int32Array(cols * rows);
  dist.fill(-1);
  const startIdx = start.row * cols + start.col;
  dist[startIdx] = 0;
  const queue: number[] = [startIdx];

  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head];
    const col = idx % cols;
    const row = (idx - col) / cols;
    const mask = passages[idx];
    const nextDist = dist[idx] + 1;

    if ((mask & DIR_N) && row > 0) {
      const ni = (row - 1) * cols + col;
      if (dist[ni] === -1) {
        dist[ni] = nextDist;
        queue.push(ni);
      }
    }
    if ((mask & DIR_E) && col < cols - 1) {
      const ni = row * cols + (col + 1);
      if (dist[ni] === -1) {
        dist[ni] = nextDist;
        queue.push(ni);
      }
    }
    if ((mask & DIR_S) && row < rows - 1) {
      const ni = (row + 1) * cols + col;
      if (dist[ni] === -1) {
        dist[ni] = nextDist;
        queue.push(ni);
      }
    }
    if ((mask & DIR_W) && col > 0) {
      const ni = row * cols + (col - 1);
      if (dist[ni] === -1) {
        dist[ni] = nextDist;
        queue.push(ni);
      }
    }
  }

  return dist;
}

/** Gera um labirinto 8x8 totalmente conexo com loops e colisores AABB reais. */
export function generateMazeFloor(
  seed: number,
  options: GenerateMazeOptions = {},
): MazeFloorData {
  const cols = options.cols ?? 8;
  const rows = options.rows ?? 8;
  const cellSize = options.cellSize ?? 4.2;
  const wallThickness = options.wallThickness ?? 0.42;
  const wallHeight = options.wallHeight ?? 4.6;
  const loopChance = Math.max(0, Math.min(0.35, options.loopChance ?? 0.2));
  const mutantCount = Math.max(1, Math.min(6, options.mutantCount ?? 2));
  const supplyCount = Math.max(1, Math.min(4, options.supplyCount ?? 2));

  const halfW = (cols * cellSize) / 2;
  const halfL = (rows * cellSize) / 2;
  const minZ = -halfL;
  const maxZ = halfL;

  const rng = createRng(seed);
  const passages = new Uint8Array(cols * rows);
  const visited = new Uint8Array(cols * rows);

  // Recursive backtracker iterativo (sem risco de estourar call stack)
  const spawnCell: MazeCellPos = { col: Math.floor(cols / 2), row: rows - 1 };
  const startIdx = spawnCell.row * cols + spawnCell.col;
  visited[startIdx] = 1;
  const stack: number[] = [startIdx];

  const dirDefs: ReadonlyArray<readonly [number, number, DirFlag, DirFlag]> = [
    [0, -1, DIR_N, DIR_S],
    [1, 0, DIR_E, DIR_W],
    [0, 1, DIR_S, DIR_N],
    [-1, 0, DIR_W, DIR_E],
  ];

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const col = curr % cols;
    const row = (curr - col) / cols;

    const candidates: Array<[number, DirFlag, DirFlag]> = [];
    for (let i = 0; i < dirDefs.length; i++) {
      const [dc, dr, outFlag, inFlag] = dirDefs[i];
      const nc = col + dc;
      const nr = row + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const ni = nr * cols + nc;
      if (!visited[ni]) candidates.push([ni, outFlag, inFlag]);
    }

    if (candidates.length === 0) {
      stack.pop();
      continue;
    }

    const pick = candidates[Math.floor(rng() * candidates.length)];
    const [nextIdx, outFlag, inFlag] = pick;
    passages[curr] |= outFlag;
    passages[nextIdx] |= inFlag;
    visited[nextIdx] = 1;
    stack.push(nextIdx);
  }

  // Abre alguns loops extras para combate com esquiva/contorno (evita beco sem saida injusto)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (c < cols - 1 && !(passages[idx] & DIR_E) && rng() < loopChance) {
        passages[idx] |= DIR_E;
        passages[idx + 1] |= DIR_W;
      }
      if (r < rows - 1 && !(passages[idx] & DIR_S) && rng() < loopChance) {
        passages[idx] |= DIR_S;
        passages[idx + cols] |= DIR_N;
      }
    }
  }

  // Escolhe saida na celula mais distante do spawn (BFS)
  const dist = bfsDistances(passages, cols, rows, spawnCell);
  let exitIdx = 0;
  let maxDist = -1;
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] > maxDist) {
      maxDist = dist[i];
      exitIdx = i;
    }
  }
  const exitCell: MazeCellPos = { col: exitIdx % cols, row: Math.floor(exitIdx / cols) };

  // Coleta spawns de mutantes (dist >= 3 do spawn) e caixas de suprimento (dist >= 2)
  const farCells: number[] = [];
  const midCells: number[] = [];
  for (let i = 0; i < dist.length; i++) {
    if (i === startIdx || i === exitIdx) continue;
    if (dist[i] >= 3) farCells.push(i);
    if (dist[i] >= 2) midCells.push(i);
  }

  const pickCells = (pool: number[], count: number, used: Set<number>): MazeCellPos[] => {
    const out: MazeCellPos[] = [];
    const copy = pool.filter((idx) => !used.has(idx));
    for (let i = 0; i < count && copy.length > 0; i++) {
      const k = Math.floor(rng() * copy.length);
      const chosen = copy.splice(k, 1)[0];
      used.add(chosen);
      out.push({ col: chosen % cols, row: Math.floor(chosen / cols) });
    }
    return out;
  };

  const used = new Set<number>([startIdx, exitIdx]);
  const mutantSpawns = pickCells(farCells.length >= mutantCount ? farCells : midCells, mutantCount, used);
  const supplyCells = pickCells(midCells, supplyCount, used);

  // Constroi segmentos de parede interna (bordas externas sao tratadas por halfW/minZ/maxZ)
  const walls: MazeWallSegment[] = [];
  const colliders: BoxXZ[] = [];

  const pushWall = (x: number, z: number, width: number, depth: number) => {
    const box: BoxXZ = {
      minX: x - width / 2,
      maxX: x + width / 2,
      minZ: z - depth / 2,
      maxZ: z + depth / 2,
      blocksLos: true,
      height: wallHeight,
    };
    walls.push({ x, z, width, depth, box });
    colliders.push(box);
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const center = mazeCellToWorld(c, r, cols, rows, cellSize);

      // Parede leste (entre c e c+1)
      if (c < cols - 1 && !(passages[idx] & DIR_E)) {
        pushWall(center.x + cellSize / 2, center.z, wallThickness, cellSize + wallThickness * 0.5);
      }
      // Parede sul (entre r e r+1)
      if (r < rows - 1 && !(passages[idx] & DIR_S)) {
        pushWall(center.x, center.z + cellSize / 2, cellSize + wallThickness * 0.5, wallThickness);
      }
    }
  }

  return {
    seed,
    cols,
    rows,
    cellSize,
    wallThickness,
    wallHeight,
    halfW,
    minZ,
    maxZ,
    passages,
    walls,
    colliders,
    spawnCell,
    exitCell,
    mutantSpawns,
    supplyCells,
    spawnWorld: mazeCellToWorld(spawnCell.col, spawnCell.row, cols, rows, cellSize),
    exitWorld: mazeCellToWorld(exitCell.col, exitCell.row, cols, rows, cellSize),
  };
}
