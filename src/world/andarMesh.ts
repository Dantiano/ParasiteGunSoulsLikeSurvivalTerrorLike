/**
 * Construtor 3D leve de um andar do labirinto 8x8 via InstancedMesh + Trim Sheet unico.
 * Mantem o orcamento mobile (< 50 draw calls: apenas ~4 draw calls para o andar inteiro!)
 * e garante descarte total (dispose) para zero vazamento de memoria entre andares.
 */
import * as THREE from 'three';
import { makePs1RoughnessMap, makePs1Texture, makeTrimSheetTexture } from '../core/engine';
import type { MazeFloorData } from './labirinto';

export interface AndarMeshBundle {
  readonly group: THREE.Group;
  readonly drawCallCount: number;
  readonly wallCount: number;
  readonly disposableCount: number;
  dispose: () => void;
}

export function buildAndarMesh(maze: MazeFloorData): AndarMeshBundle {
  const group = new THREE.Group();
  group.name = `andar_labirinto_${maze.seed}`;
  const disposables: Array<{ dispose: () => void }> = [];

  const width = maze.cols * maze.cellSize;
  const length = maze.rows * maze.cellSize;

  const floorTex = makePs1Texture('concrete', maze.cols, maze.rows);
  const floorRough = makePs1RoughnessMap('concrete_wet', maze.cols, maze.rows);
  const trimTex = makeTrimSheetTexture();
  disposables.push(floorTex, floorRough, trimTex);

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    bumpMap: floorTex,
    bumpScale: 0.03,
    roughnessMap: floorRough,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.08,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    bumpMap: trimTex,
    bumpScale: 0.025,
    color: 0xd9cfc9,
    roughness: 0.88,
    metalness: 0.1,
  });
  const exitMat = new THREE.MeshBasicMaterial({
    color: 0x7ae3b5,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  disposables.push(floorMat, wallMat, exitMat);

  // 1) Piso (1 draw call)
  const floorGeo = new THREE.PlaneGeometry(width, length);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.name = 'andar_piso';
  group.add(floorMesh);
  disposables.push(floorGeo);

  // 2) Teto (1 draw call)
  const ceilGeo = new THREE.PlaneGeometry(width, length);
  ceilGeo.rotateX(Math.PI / 2);
  const ceilMesh = new THREE.Mesh(ceilGeo, wallMat);
  ceilMesh.position.y = maze.wallHeight;
  ceilMesh.name = 'andar_teto';
  group.add(ceilMesh);
  disposables.push(ceilGeo);

  // 3) Todas as paredes (internas + 4 externas) em 1 unico InstancedMesh (1 draw call!)
  const wallBox = new THREE.BoxGeometry(1, 1, 1);
  // Remapeia UV para tile (2, 1) = 'wall' no Trim Sheet 4x2
  const uv = wallBox.getAttribute('uv');
  const u0 = (2 + 0.04) / 4;
  const u1 = (2 + 0.96) / 4;
  const v0 = (1 + 0.04) / 2;
  const v1 = (1 + 0.96) / 2;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  }
  uv.needsUpdate = true;

  const totalWalls = maze.walls.length + 4;
  const wallInst = new THREE.InstancedMesh(wallBox, wallMat, totalWalls);
  wallInst.name = 'andar_paredes_instanced';

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();

  let wi = 0;
  for (const w of maze.walls) {
    pos.set(w.x, maze.wallHeight / 2, w.z);
    sc.set(w.width, maze.wallHeight, w.depth);
    m4.compose(pos, q, sc);
    wallInst.setMatrixAt(wi++, m4);
  }
  // 4 paredes externas
  const t = maze.wallThickness;
  const border: Array<[number, number, number, number]> = [
    [0, maze.minZ - t / 2, width + t * 2, t],
    [0, maze.maxZ + t / 2, width + t * 2, t],
    [-maze.halfW - t / 2, 0, t, length],
    [maze.halfW + t / 2, 0, t, length],
  ];
  for (const [bx, bz, bw, bd] of border) {
    pos.set(bx, maze.wallHeight / 2, bz);
    sc.set(bw, maze.wallHeight, bd);
    m4.compose(pos, q, sc);
    wallInst.setMatrixAt(wi++, m4);
  }
  wallInst.instanceMatrix.needsUpdate = true;
  wallInst.computeBoundingSphere();
  group.add(wallInst);
  disposables.push(wallBox);

  // 4) Marcador de saida (1 draw call)
  const exitGeo = new THREE.RingGeometry(0.65, 1.05, 16);
  exitGeo.rotateX(-Math.PI / 2);
  const exitMesh = new THREE.Mesh(exitGeo, exitMat);
  exitMesh.position.set(maze.exitWorld.x, 0.04, maze.exitWorld.z);
  exitMesh.name = 'andar_saida';
  group.add(exitMesh);
  disposables.push(exitGeo);

  // Matrizes estaticas congeladas e frustum culling explicito
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      obj.frustumCulled = true;
      if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
    }
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });

  let disposed = false;
  return {
    group,
    drawCallCount: 4, // piso + teto + todas paredes instanced + marcador de saida
    wallCount: totalWalls,
    disposableCount: disposables.length,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      for (const d of disposables) d.dispose();
      group.clear();
    },
  };
}
