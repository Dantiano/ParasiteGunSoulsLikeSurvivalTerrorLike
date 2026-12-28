/**
 * Pathfinding A* com heuristica octil no plano XZ (desacoplado de React/Three.js).
 * Construido sobre a geometria real da arena (paredes + AABBs infladas pelo raio).
 */
import type { BoxXZ, PosXZ } from '../core/math';

export interface NavGrid {
  readonly cols: number;
  readonly rows: number;
  readonly cellSize: number;
  readonly originX: number;
  readonly originZ: number;
  readonly halfW: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly entityRadius: number;
  /** 0 = livre, 1 = bloqueada */
  readonly blocked: Uint8Array;
}

export interface GridCell {
  col: number;
  row: number;
}

export interface PathResult {
  /** Waypoints em coordenadas de mundo (exclui a celula inicial quando ha caminho). */
  waypoints: PosXZ[];
  /** Celulas percorridas pelo A* (inclui inicio e destino). */
  cells: GridCell[];
  /** True quando o objetivo caiu em celula bloqueada e foi ajustado para a mais proxima. */
  goalSnapped: boolean;
}

const SQRT2 = Math.SQRT2;
const DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
];

/** Distancia exata ponto-AABB no plano XZ < radius? */
export function pointInsideCollider(
  x: number,
  z: number,
  box: BoxXZ,
  margin = 0,
): boolean {
  const closestX = x < box.minX ? box.minX : x > box.maxX ? box.maxX : x;
  const closestZ = z < box.minZ ? box.minZ : z > box.maxZ ? box.maxZ : z;
  const dx = x - closestX;
  const dz = z - closestZ;
  if (margin <= 0) {
    return x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ;
  }
  return dx * dx + dz * dz < margin * margin;
}

/** Verifica se um ponto (x, z) esta dentro de alguma parede ou colisor. */
export function isPointBlocked(
  x: number,
  z: number,
  halfW: number,
  minZ: number,
  maxZ: number,
  colliders: readonly BoxXZ[],
  margin = 0,
): boolean {
  if (
    x <= -halfW + margin ||
    x >= halfW - margin ||
    z <= minZ + margin ||
    z >= maxZ - margin
  ) {
    return true;
  }
  for (let i = 0; i < colliders.length; i++) {
    if (pointInsideCollider(x, z, colliders[i], margin)) return true;
  }
  return false;
}

/**
 * Constroi a grade de navegacao XZ uma unica vez por sala.
 * Celula marcada como bloqueada quando seu centro viola paredes ou colisor com raio da entidade.
 */
export function buildNavGrid(
  halfW: number,
  minZ: number,
  maxZ: number,
  colliders: readonly BoxXZ[],
  cellSize = 0.5,
  entityRadius = 0.56,
): NavGrid {
  const width = halfW * 2;
  const length = maxZ - minZ;
  const cols = Math.max(1, Math.ceil(width / cellSize));
  const rows = Math.max(1, Math.ceil(length / cellSize));
  const originX = -halfW;
  const originZ = minZ;
  const blocked = new Uint8Array(cols * rows);

  for (let r = 0; r < rows; r++) {
    const cz = originZ + (r + 0.5) * cellSize;
    for (let c = 0; c < cols; c++) {
      const cx = originX + (c + 0.5) * cellSize;
      if (isPointBlocked(cx, cz, halfW, minZ, maxZ, colliders, entityRadius)) {
        blocked[r * cols + c] = 1;
      }
    }
  }

  return {
    cols,
    rows,
    cellSize,
    originX,
    originZ,
    halfW,
    minZ,
    maxZ,
    entityRadius,
    blocked,
  };
}

export function worldToCell(grid: NavGrid, x: number, z: number): GridCell {
  const rawC = Math.floor((x - grid.originX) / grid.cellSize);
  const rawR = Math.floor((z - grid.originZ) / grid.cellSize);
  const col = rawC < 0 ? 0 : rawC >= grid.cols ? grid.cols - 1 : rawC;
  const row = rawR < 0 ? 0 : rawR >= grid.rows ? grid.rows - 1 : rawR;
  return { col, row };
}

export function cellToWorld(grid: NavGrid, col: number, row: number): PosXZ {
  return {
    x: grid.originX + (col + 0.5) * grid.cellSize,
    z: grid.originZ + (row + 0.5) * grid.cellSize,
  };
}

export function isCellWalkable(grid: NavGrid, col: number, row: number): boolean {
  if (col < 0 || col >= grid.cols || row < 0 || row >= grid.rows) return false;
  return grid.blocked[row * grid.cols + col] === 0;
}

/** Distancia octil (admissivel e consistente para grade 8-conectada). */
export function octileDistance(
  c1: number,
  r1: number,
  c2: number,
  r2: number,
): number {
  const dx = Math.abs(c1 - c2);
  const dz = Math.abs(r1 - r2);
  return dx > dz ? dx + (SQRT2 - 1) * dz : dz + (SQRT2 - 1) * dx;
}

/** Busca a celula caminhavel mais proxima (por distancia euclidiana ao quadrado). */
export function findNearestWalkable(
  grid: NavGrid,
  col: number,
  row: number,
  maxRadius = 10,
): GridCell | null {
  if (isCellWalkable(grid, col, row)) return { col, row };

  let bestCol = -1;
  let bestRow = -1;
  let bestDistSq = Infinity;

  for (let rad = 1; rad <= maxRadius; rad++) {
    let foundInRing = false;
    const minC = Math.max(0, col - rad);
    const maxC = Math.min(grid.cols - 1, col + rad);
    const minR = Math.max(0, row - rad);
    const maxR = Math.min(grid.rows - 1, row + rad);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (Math.abs(c - col) !== rad && Math.abs(r - row) !== rad) continue;
        if (!isCellWalkable(grid, c, r)) continue;
        const dSq = (c - col) * (c - col) + (r - row) * (r - row);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestCol = c;
          bestRow = r;
          foundInRing = true;
        }
      }
    }
    if (foundInRing && bestDistSq <= rad * rad) break;
  }

  return bestCol >= 0 ? { col: bestCol, row: bestRow } : null;
}

/**
 * Min-heap simples sobre indices de celula para evitar ordenacoes O(N log N) a cada passo.
 */
class MinHeap {
  private nodes: number[] = [];
  private scores: number[] = [];

  get size(): number {
    return this.nodes.length;
  }

  push(node: number, fScore: number): void {
    this.nodes.push(node);
    this.scores.push(fScore);
    this.siftUp(this.nodes.length - 1);
  }

  pop(): number {
    const top = this.nodes[0];
    const lastNode = this.nodes.pop()!;
    const lastScore = this.scores.pop()!;
    if (this.nodes.length > 0) {
      this.nodes[0] = lastNode;
      this.scores[0] = lastScore;
      this.siftDown(0);
    }
    return top;
  }

  private siftUp(idx: number): void {
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.scores[idx] >= this.scores[parent]) break;
      this.swap(idx, parent);
      idx = parent;
    }
  }

  private siftDown(idx: number): void {
    const len = this.nodes.length;
    while (true) {
      const left = (idx << 1) + 1;
      const right = left + 1;
      let smallest = idx;
      if (left < len && this.scores[left] < this.scores[smallest]) smallest = left;
      if (right < len && this.scores[right] < this.scores[smallest]) smallest = right;
      if (smallest === idx) break;
      this.swap(idx, smallest);
      idx = smallest;
    }
  }

  private swap(a: number, b: number): void {
    const tn = this.nodes[a];
    this.nodes[a] = this.nodes[b];
    this.nodes[b] = tn;
    const ts = this.scores[a];
    this.scores[a] = this.scores[b];
    this.scores[b] = ts;
  }
}

/**
 * Executa A* octil entre (startX, startZ) e (goalX, goalZ).
 * Impede corte diagonal de quinas (exige os dois vizinhos ortogonais livres).
 */
export function findPath(
  grid: NavGrid,
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number,
): PathResult {
  const rawStart = worldToCell(grid, startX, startZ);
  const rawGoal = worldToCell(grid, goalX, goalZ);

  const start = findNearestWalkable(grid, rawStart.col, rawStart.row);
  const goal = findNearestWalkable(grid, rawGoal.col, rawGoal.row);
  const goalSnapped = !goal || goal.col !== rawGoal.col || goal.row !== rawGoal.row;

  if (!start || !goal) {
    return { waypoints: [], cells: [], goalSnapped };
  }

  const startIdx = start.row * grid.cols + start.col;
  const goalIdx = goal.row * grid.cols + goal.col;

  if (startIdx === goalIdx) {
    return {
      waypoints: [cellToWorld(grid, goal.col, goal.row)],
      cells: [goal],
      goalSnapped,
    };
  }

  const total = grid.cols * grid.rows;
  const gScore = new Float32Array(total);
  gScore.fill(Infinity);
  const cameFrom = new Int32Array(total);
  cameFrom.fill(-1);
  const closed = new Uint8Array(total);

  gScore[startIdx] = 0;
  const open = new MinHeap();
  open.push(startIdx, octileDistance(start.col, start.row, goal.col, goal.row));

  let found = false;
  let closestIdx = startIdx;
  let closestH = octileDistance(start.col, start.row, goal.col, goal.row);

  while (open.size > 0) {
    const current = open.pop();
    if (closed[current]) continue;
    if (current === goalIdx) {
      found = true;
      break;
    }
    closed[current] = 1;

    const cc = current % grid.cols;
    const cr = (current - cc) / grid.cols;
    const hHere = octileDistance(cc, cr, goal.col, goal.row);
    if (hHere < closestH) {
      closestH = hHere;
      closestIdx = current;
    }

    const baseG = gScore[current];

    for (let i = 0; i < DIRS.length; i++) {
      const dc = DIRS[i][0];
      const dr = DIRS[i][1];
      const cost = DIRS[i][2];
      const nc = cc + dc;
      const nr = cr + dr;

      if (!isCellWalkable(grid, nc, nr)) continue;

      // Impede corte diagonal de quina
      if (dc !== 0 && dr !== 0) {
        if (!isCellWalkable(grid, cc + dc, cr) || !isCellWalkable(grid, cc, cr + dr)) {
          continue;
        }
      }

      const nextIdx = nr * grid.cols + nc;
      if (closed[nextIdx]) continue;

      const tentativeG = baseG + cost;
      if (tentativeG < gScore[nextIdx]) {
        cameFrom[nextIdx] = current;
        gScore[nextIdx] = tentativeG;
        const f = tentativeG + octileDistance(nc, nr, goal.col, goal.row);
        open.push(nextIdx, f);
      }
    }
  }

  const endIdx = found ? goalIdx : closestIdx;
  const cells: GridCell[] = [];
  let trace = endIdx;
  while (trace !== -1) {
    const col = trace % grid.cols;
    const row = (trace - col) / grid.cols;
    cells.push({ col, row });
    if (trace === startIdx) break;
    trace = cameFrom[trace];
  }
  cells.reverse();

  const waypoints: PosXZ[] = [];
  for (let i = 1; i < cells.length; i++) {
    waypoints.push(cellToWorld(grid, cells[i].col, cells[i].row));
  }

  return { waypoints, cells, goalSnapped };
}

/**
 * Amostra N pontos igualmente espaçados ao longo de um caminho em mundo
 * e conta quantos caem dentro de parede/colisor.
 */
export function countPathSamplesInsideWalls(
  points: readonly PosXZ[],
  samples: number,
  halfW: number,
  minZ: number,
  maxZ: number,
  colliders: readonly BoxXZ[],
  margin = 0,
): number {
  if (points.length === 0 || samples <= 0) return 0;
  if (points.length === 1) {
    return isPointBlocked(points[0].x, points[0].z, halfW, minZ, maxZ, colliders, margin)
      ? samples
      : 0;
  }

  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    segLens.push(len);
    totalLen += len;
  }

  if (totalLen < 1e-6) {
    return isPointBlocked(points[0].x, points[0].z, halfW, minZ, maxZ, colliders, margin)
      ? samples
      : 0;
  }

  let insideCount = 0;
  for (let s = 0; s < samples; s++) {
    const targetDist = samples === 1 ? totalLen * 0.5 : (s / (samples - 1)) * totalLen;
    let acc = 0;
    let px = points[points.length - 1].x;
    let pz = points[points.length - 1].z;

    for (let i = 0; i < segLens.length; i++) {
      const len = segLens[i];
      if (targetDist <= acc + len || i === segLens.length - 1) {
        const t = len > 1e-6 ? Math.max(0, Math.min(1, (targetDist - acc) / len)) : 0;
        px = points[i].x + (points[i + 1].x - points[i].x) * t;
        pz = points[i].z + (points[i + 1].z - points[i].z) * t;
        break;
      }
      acc += len;
    }

    if (isPointBlocked(px, pz, halfW, minZ, maxZ, colliders, margin)) {
      insideCount++;
    }
  }

  return insideCount;
}

/**
 * Testa linha de visao livre entre dois pontos XZ contra todos os colisores (ignora blocosLos para navegacao fisica).
 */
export function hasClearWalkSegment(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  colliders: readonly BoxXZ[],
  margin: number,
): boolean {
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(dist / 0.25));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    for (let j = 0; j < colliders.length; j++) {
      if (pointInsideCollider(x, z, colliders[j], margin)) return false;
    }
  }
  return true;
}
