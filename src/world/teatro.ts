/**
 * Delegacia 14 — 02h40 — Andar -1: Teatro no Subsolo da Torre Vermelha.
 * Fenda dramatica no palco revelando a silhueta + farol pulsante da Torre Vermelha,
 * ceu noturno com halo carmesim, fita policial listrada ancorada, cortinas drapeadas
 * e refletor real no teto ancorando o feixe de luz (zero luzes dinamicas extras!).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FASE1_BALANCE } from '../core/config';
import {
  makeGlowSpriteTexture,
  makePs1RoughnessMap,
  makePs1Texture,
  makeSignTexture,
  makeTrimSheetTexture,
} from '../core/engine';
import type { BoxXZ } from '../core/math';

export interface AmmoPickup {
  id: number;
  x: number;
  z: number;
  amount: number;
  active: boolean;
  mesh: THREE.Group;
}

function prepForMerge(
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

/**
 * Remapeia UVs [0..1] para um tile (col, row) dentro do Trim Sheet 4x2 (com padding anti-bleed).
 */
function remapTrimTile(
  geo: THREE.BufferGeometry,
  col: number,
  row: number,
  cols = 4,
  rows = 2,
): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv');
  if (!uv) return geo;
  const pad = 0.04;
  const u0 = (col + pad) / cols;
  const u1 = (col + 1 - pad) / cols;
  const v0 = (row + pad) / rows;
  const v1 = (row + 1 - pad) / rows;
  const du = u1 - u0;
  const dv = v1 - v0;
  for (let i = 0; i < uv.count; i++) {
    const u = Math.max(0, Math.min(1, uv.getX(i)));
    const v = Math.max(0, Math.min(1, uv.getY(i)));
    uv.setXY(i, u0 + u * du, v0 + v * dv);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Light baking em vertex colors (calculado 1 vez ao montar a sala, custo zero por frame).
 * Soma foco do palco, fluorescentes verde-hospitalar e emergencia vermelha + queda nos cantos.
 */
function bakeStaticVertexLight(
  geo: THREE.BufferGeometry,
  halfW: number,
  minZ: number,
  maxZ: number,
  wallHeight: number,
): void {
  const pos = geo.getAttribute('position');
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Base ambiente escura com leve escurecimento de cantos/rodapes
    const cornerDist = Math.min(halfW - Math.abs(x), Math.min(z - minZ, maxZ - z));
    const edgeAO = 0.56 + 0.44 * Math.min(1, Math.max(0, cornerDist / 2.6));
    const vertAO = y < 0.8 ? 0.68 + 0.32 * (y / 0.8) : 1.0;
    const base = edgeAO * vertAO;

    let r = 0.58 * base;
    let g = 0.58 * base;
    let b = 0.58 * base;

    // 1) Foco amarelado quente do palco (-0.2, 0.2, -4.5)
    const dSpot = Math.hypot(x + 0.2, (y - 0.5) * 0.45, z + 4.5);
    const spot = Math.max(0, 1 - dSpot / 5.4);
    r += spot * spot * 0.72;
    g += spot * spot * 0.58;
    b += spot * spot * 0.34;

    // 2) Fluorescente verde-hospitalar nos dois pontos do teto (-2.1 e +2.1, z=-1.6)
    const dF1 = Math.hypot(x + 2.1, (y - wallHeight) * 0.6, z + 1.6);
    const dF2 = Math.hypot(x - 2.1, (y - wallHeight) * 0.6, z + 1.6);
    const fluor = Math.max(Math.max(0, 1 - dF1 / 7.2), Math.max(0, 1 - dF2 / 7.2));
    r += fluor * 0.22;
    g += fluor * 0.4;
    b += fluor * 0.33;

    // 3) Wash vermelho suave das luzes de emergencia laterais (x=+-7.8, y=2.75, z=-3.6)
    const dE1 = Math.hypot(x + halfW, y - 2.75, z + 3.6);
    const dE2 = Math.hypot(x - halfW, y - 2.75, z + 3.6);
    const emerg = Math.max(Math.max(0, 1 - dE1 / 6.2), Math.max(0, 1 - dE2 / 6.2));
    r += emerg * emerg * 0.82;
    g += emerg * emerg * 0.1;
    b += emerg * emerg * 0.12;

    colors[i * 3] = Math.min(1.35, r);
    colors[i * 3 + 1] = Math.min(1.25, g);
    colors[i * 3 + 2] = Math.min(1.25, b);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function makeHazardTapeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d4ad2c';
  ctx.fillRect(0, 0, 128, 16);
  ctx.fillStyle = '#14100d';
  for (let x = -16; x < 144; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 11, 0);
    ctx.lineTo(x + 3, 16);
    ctx.lineTo(x - 8, 16);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTowerSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, '#130e1c');
  grad.addColorStop(0.55, '#2b1320');
  grad.addColorStop(1.0, '#5a1622');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);
  // Halo avermelhado atras da Torre Vermelha
  const rad = ctx.createRadialGradient(68, 34, 4, 68, 38, 42);
  rad.addColorStop(0.0, 'rgba(255, 52, 62, 0.72)');
  rad.addColorStop(0.5, 'rgba(180, 26, 38, 0.34)');
  rad.addColorStop(1.0, 'rgba(25, 10, 18, 0.0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class TeatroSubsolo {
  readonly group = new THREE.Group();
  readonly colliders: BoxXZ[] = [];
  readonly pickups: AmmoPickup[] = [];
  readonly halfW = FASE1_BALANCE.salaLargura / 2;
  readonly minZ = -FASE1_BALANCE.salaComprimento / 2;
  readonly maxZ = FASE1_BALANCE.salaComprimento / 2;
  readonly stageZ = FASE1_BALANCE.palcoZ;

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly organicMat: THREE.MeshStandardMaterial;
  private readonly footlightMat: THREE.MeshBasicMaterial;
  private readonly towerBeaconMat: THREE.MeshBasicMaterial;
  private readonly fluorescentMat: THREE.MeshBasicMaterial;
  private readonly emergencyMat: THREE.MeshBasicMaterial;
  private readonly bloomHalos: THREE.InstancedMesh;

  constructor() {
    this.group.name = 'teatro_subsolo';
    const W = FASE1_BALANCE.salaLargura;
    const L = FASE1_BALANCE.salaComprimento;
    const H = FASE1_BALANCE.salaAltura;

    const floorTex = makePs1Texture('concrete', 4, 6);
    const wallTex = makePs1Texture('wall', 4, 1.5);
    const trimTex = makeTrimSheetTexture();
    const organicTex = makePs1Texture('organic', 2, 2);
    const tapeTex = makeHazardTapeTexture();
    const skyTex = makeTowerSkyTexture();
    const signTex = makeSignTexture('SAIDA', 'ANDAR -1 · D14', '#1d0709', '#ff4d52');

    const floorRoughTex = makePs1RoughnessMap('concrete_wet', 4, 6);
    const wallRoughTex = makePs1RoughnessMap('wall_damp', 4, 1.5);

    this.disposables.push(
      floorTex,
      wallTex,
      trimTex,
      organicTex,
      floorRoughTex,
      wallRoughTex,
      tapeTex,
      skyTex,
      signTex,
    );

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      bumpMap: floorTex,
      bumpScale: 0.032,
      roughnessMap: floorRoughTex,
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.08,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      bumpMap: wallTex,
      bumpScale: 0.048,
      roughnessMap: wallRoughTex,
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.08,
    });
    // Trim Sheet unico (teto + palco + cortinas + metal + poltronas em 1 unico draw call!)
    const trimMat = new THREE.MeshStandardMaterial({
      map: trimTex,
      bumpMap: trimTex,
      bumpScale: 0.025,
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.14,
    });
    const tapeMat = new THREE.MeshBasicMaterial({ map: tapeTex, side: THREE.DoubleSide });
    this.organicMat = new THREE.MeshStandardMaterial({
      map: organicTex,
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.14,
      emissive: 0x6e0e1a,
      emissiveIntensity: 0.62,
    });
    this.footlightMat = new THREE.MeshBasicMaterial({ color: 0xffa65e });
    this.fluorescentMat = new THREE.MeshBasicMaterial({ color: 0xc2f0dc });
    this.emergencyMat = new THREE.MeshBasicMaterial({ color: 0xff2b34 });
    const exitSignMat = new THREE.MeshBasicMaterial({ map: signTex });
    this.towerBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff363e, fog: false });
    const towerBodyMat = new THREE.MeshBasicMaterial({ color: 0x1a080c, fog: false });
    const nightSkyMat = new THREE.MeshBasicMaterial({ map: skyTex, fog: false });
    const beamConeMat = new THREE.MeshBasicMaterial({
      color: 0xffe4ad,
      transparent: true,
      opacity: 0.045,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.disposables.push(
      floorMat,
      wallMat,
      trimMat,
      tapeMat,
      this.organicMat,
      this.footlightMat,
      this.fluorescentMat,
      this.emergencyMat,
      exitSignMat,
      this.towerBeaconMat,
      towerBodyMat,
      nightSkyMat,
      beamConeMat,
    );

    // Piso subdividido levemente para receber o light baking em vertexColors (calculado 1x)
    const floorGeo = new THREE.PlaneGeometry(W, L, 10, 12);
    floorGeo.rotateX(-Math.PI / 2);
    bakeStaticVertexLight(floorGeo, this.halfW, this.minZ, this.maxZ, H);
    this.group.add(new THREE.Mesh(floorGeo, floorMat));
    this.disposables.push(floorGeo);

    // Acumulador unico do Trim Sheet (teto, palco, cortinas, metal e poltronas = 1 draw call!)
    const trimParts: THREE.BufferGeometry[] = [];

    // Teto -> tile (0, 0)
    const ceilGeo = new THREE.PlaneGeometry(W, L);
    trimParts.push(remapTrimTile(prepForMerge(ceilGeo, 0, H, 0, Math.PI / 2), 0, 0));
    ceilGeo.dispose();

    // Palco de madeira -> tile (1, 0)
    const stageDepth = this.stageZ - this.minZ;
    const stageGeo = new THREE.BoxGeometry(W - 0.6, FASE1_BALANCE.palcoAltura, stageDepth);
    trimParts.push(
      remapTrimTile(
        prepForMerge(stageGeo, 0, FASE1_BALANCE.palcoAltura / 2, this.minZ + stageDepth / 2),
        1,
        0,
      ),
    );
    stageGeo.dispose();

    // Paredes laterais + fundo sul + moldura da FENDA mais alta + pilares (1 draw call!)
    const endWallBase = new THREE.PlaneGeometry(W, H, 6, 3);
    const sideWallBase = new THREE.PlaneGeometry(L, H, 8, 3);
    const northSlabW = new THREE.BoxGeometry(4.4, H, 0.3);
    const northLintel = new THREE.BoxGeometry(W, 0.85, 0.3);
    const northSill = new THREE.BoxGeometry(W, 1.05, 0.3);
    const pHalf = 0.44;
    const pillarBase = new THREE.BoxGeometry(pHalf * 2, H, pHalf * 2);
    const pillarPositions: Array<[number, number]> = [
      [-4.6, -2.2],
      [4.6, -2.2],
      [-4.6, 3.8],
      [4.6, 3.8],
    ];
    const wallParts: THREE.BufferGeometry[] = [
      prepForMerge(endWallBase, 0, H / 2, this.maxZ, 0, Math.PI),
      prepForMerge(sideWallBase, -this.halfW, H / 2, 0, 0, Math.PI / 2),
      prepForMerge(sideWallBase, this.halfW, H / 2, 0, 0, -Math.PI / 2),
      // Abertura larga e alta (y = 1.05 ate 4.55) enquadrando a Torre inteira!
      prepForMerge(northSlabW, -5.8, H / 2, this.minZ),
      prepForMerge(northSlabW, 5.8, H / 2, this.minZ),
      prepForMerge(northLintel, 0, H - 0.425, this.minZ),
      prepForMerge(northSill, 0, 0.525, this.minZ),
    ];
    for (const [px, pz] of pillarPositions) {
      wallParts.push(prepForMerge(pillarBase, px, H / 2, pz));
      this.colliders.push({
        minX: px - pHalf,
        maxX: px + pHalf,
        minZ: pz - pHalf,
        maxZ: pz + pHalf,
        blocksLos: true,
        height: H,
      });
    }
    const mergedWalls = mergeGeometries(wallParts, false)!;
    bakeStaticVertexLight(mergedWalls, this.halfW, this.minZ, this.maxZ, H);
    this.group.add(new THREE.Mesh(mergedWalls, wallMat));
    endWallBase.dispose();
    sideWallBase.dispose();
    northSlabW.dispose();
    northLintel.dispose();
    northSill.dispose();
    pillarBase.dispose();
    wallParts.forEach((g) => g.dispose());
    this.disposables.push(mergedWalls);

    // Fundo noturno com halo carmesim + silhueta da Torre Vermelha e farol VISIVEIS dentro da fenda!
    const skyGeo = new THREE.PlaneGeometry(11.0, 5.2);
    const skyPlane = new THREE.Mesh(skyGeo, nightSkyMat);
    skyPlane.position.set(0, 2.75, this.minZ - 3.2);
    this.group.add(skyPlane);

    const spireBase = new THREE.BoxGeometry(1.15, 2.45, 0.5);
    const spireMid = new THREE.BoxGeometry(0.84, 0.85, 0.45);
    const spireCrown = new THREE.CylinderGeometry(0.28, 0.44, 0.55, 6);
    const spireAntenna = new THREE.CylinderGeometry(0.035, 0.06, 0.5, 5);
    const towerMerged = mergeGeometries(
      [
        prepForMerge(spireBase, 0, 1.55, 0),
        prepForMerge(spireMid, 0, 3.1, 0),
        prepForMerge(spireCrown, 0, 3.72, 0),
        prepForMerge(spireAntenna, 0, 4.15, 0),
      ],
      false,
    )!;
    spireBase.dispose();
    spireMid.dispose();
    spireCrown.dispose();
    spireAntenna.dispose();
    const towerMesh = new THREE.Mesh(towerMerged, towerBodyMat);
    towerMesh.position.set(0.32, 0, this.minZ - 2.35);
    this.group.add(towerMesh);

    const beaconGeo = new THREE.OctahedronGeometry(0.24, 0);
    const winGeo = new THREE.BoxGeometry(0.18, 0.09, 0.1);
    const beaconsMerged = mergeGeometries(
      [
        // Farol principal no topo (bem abaixo do lintel y=4.55!)
        prepForMerge(beaconGeo, 0.32, 3.92, this.minZ - 2.05),
        // Janelas vermelhas alinhadas a Torre
        prepForMerge(winGeo, 0.12, 3.22, this.minZ - 2.05),
        prepForMerge(winGeo, 0.52, 3.22, this.minZ - 2.05),
        prepForMerge(winGeo, 0.06, 2.55, this.minZ - 2.05),
        prepForMerge(winGeo, 0.58, 2.55, this.minZ - 2.05),
        prepForMerge(winGeo, 0.32, 2.02, this.minZ - 2.05),
      ],
      false,
    )!;
    beaconGeo.dispose();
    winGeo.dispose();
    this.group.add(new THREE.Mesh(beaconsMerged, this.towerBeaconMat));
    this.disposables.push(skyGeo, towerMerged, beaconsMerged);

    // Cortinas vermelhas com pregas drapeadas nas laterais + passadeira -> tile (2, 0) do Trim Sheet
    const drapeCyl = new THREE.CylinderGeometry(0.34, 0.42, H - 0.3, 6);
    const sideBack = new THREE.BoxGeometry(1.75, H - 0.3, 0.25);
    const topCurtainBase = new THREE.BoxGeometry(W - 0.4, 0.72, 0.45);
    const runnerBase = new THREE.PlaneGeometry(2.6, L - 5.4);
    const curtainParts: THREE.BufferGeometry[] = [
      prepForMerge(sideBack, -this.halfW + 1.25, H / 2 + 0.15, this.stageZ + 0.18),
      prepForMerge(drapeCyl, -5.85, H / 2 + 0.15, this.stageZ + 0.34, 0, 0, -0.05),
      prepForMerge(drapeCyl, -5.15, H / 2 + 0.15, this.stageZ + 0.28, 0, 0, -0.03),
      prepForMerge(drapeCyl, -4.45, H / 2 + 0.15, this.stageZ + 0.38, 0, 0, 0.04),
      prepForMerge(sideBack, this.halfW - 1.25, H / 2 + 0.15, this.stageZ + 0.18),
      prepForMerge(drapeCyl, 5.85, H / 2 + 0.15, this.stageZ + 0.34, 0, 0, 0.05),
      prepForMerge(drapeCyl, 5.15, H / 2 + 0.15, this.stageZ + 0.28, 0, 0, 0.03),
      prepForMerge(drapeCyl, 4.45, H / 2 + 0.15, this.stageZ + 0.38, 0, 0, -0.04),
      prepForMerge(topCurtainBase, 0, H - 0.36, this.stageZ + 0.32),
      prepForMerge(runnerBase, 0, 0.02, 2.2, -Math.PI / 2),
    ];
    for (const part of curtainParts) trimParts.push(remapTrimTile(part, 2, 0));
    drapeCyl.dispose();
    sideBack.dispose();
    topCurtainBase.dispose();
    runnerBase.dispose();

    // Vigas, grades da fenda, refletor, calhas, bases de pilares e porta -> tile (0, 1) do Trim Sheet
    const beamBase = new THREE.BoxGeometry(W - 0.2, 0.26, 0.34);
    const baseBase = new THREE.BoxGeometry(pHalf * 2 + 0.18, 0.28, pHalf * 2 + 0.18);
    const doorBase = new THREE.BoxGeometry(2.1, 2.75, 0.18);
    const barBase = new THREE.BoxGeometry(0.08, 3.6, 0.08);
    const lampHousing = new THREE.CylinderGeometry(0.18, 0.28, 0.38, 6);
    const metalParts: THREE.BufferGeometry[] = [
      prepForMerge(beamBase, 0, H - 0.72, this.stageZ + 0.65),
      prepForMerge(beamBase, 0, H - 0.18, -1.6),
      prepForMerge(beamBase, 0, H - 0.18, 2.2),
      prepForMerge(beamBase, 0, H - 0.18, 6.2),
      prepForMerge(doorBase, 0, 1.375, this.maxZ - 0.08),
      prepForMerge(barBase, -2.5, 2.75, this.minZ + 0.04, 0, 0, 0.07),
      prepForMerge(barBase, 2.65, 2.7, this.minZ + 0.04, 0, 0, -0.08),
      prepForMerge(barBase, 0, 3.9, this.minZ + 0.04, 0, 0, Math.PI / 2 - 0.03, 1, 2.05, 1),
      prepForMerge(lampHousing, -0.65, H - 0.96, this.stageZ + 0.75, 0.22, 0, -0.18),
      prepForMerge(lampHousing, -2.1, H - 0.34, -1.6, 0, 0, Math.PI / 2, 0.42, 4.9, 0.72),
      prepForMerge(lampHousing, 2.1, H - 0.34, -1.6, 0, 0, Math.PI / 2, 0.42, 4.9, 0.72),
      prepForMerge(baseBase, -this.halfW + 0.08, 2.75, -3.6, 0, 0, Math.PI / 2, 0.28, 0.2, 0.48),
      prepForMerge(baseBase, this.halfW - 0.08, 2.75, -3.6, 0, 0, Math.PI / 2, 0.28, 0.2, 0.48),
    ];
    for (const [px, pz] of pillarPositions) {
      metalParts.push(prepForMerge(baseBase, px, 0.14, pz));
    }
    for (const part of metalParts) trimParts.push(remapTrimTile(part, 0, 1));
    beamBase.dispose();
    baseBase.dispose();
    doorBase.dispose();
    barBase.dispose();
    lampHousing.dispose();

    // Tubos fluorescentes hospitalares (1 draw call, fora da barra do chefe!)
    const tubeGeo = new THREE.BoxGeometry(1.65, 0.06, 0.13);
    const tubeMerged = mergeGeometries(
      [
        prepForMerge(tubeGeo, -2.1, H - 0.41, -1.6),
        prepForMerge(tubeGeo, 2.1, H - 0.41, -1.6),
      ],
      false,
    )!;
    tubeGeo.dispose();
    this.group.add(new THREE.Mesh(tubeMerged, this.fluorescentMat));
    this.disposables.push(tubeMerged);

    // Luzes de emergencia vermelhas visiveis nos cantos frontais (1 draw call)
    const emergGeo = new THREE.BoxGeometry(0.1, 0.22, 0.42);
    const emergMerged = mergeGeometries(
      [
        prepForMerge(emergGeo, -this.halfW + 0.14, 2.75, -3.6),
        prepForMerge(emergGeo, this.halfW - 0.14, 2.75, -3.6),
      ],
      false,
    )!;
    emergGeo.dispose();
    this.group.add(new THREE.Mesh(emergMerged, this.emergencyMat));
    this.disposables.push(emergMerged);

    // Fita policial listrada ancorada entre cada pilar e a parede lateral (sem flutuar!)
    const tapeSeg = new THREE.PlaneGeometry(3.12, 0.095);
    const tapeMerged = mergeGeometries(
      [
        prepForMerge(tapeSeg, -6.48, 1.24, -2.2, 0, 0, -0.06),
        prepForMerge(tapeSeg, -6.48, 1.05, -2.2, 0, 0, 0.05),
        prepForMerge(tapeSeg, 6.48, 1.26, -2.2, 0, 0, 0.07),
        prepForMerge(tapeSeg, 6.48, 1.04, -2.2, 0, 0, -0.04),
        prepForMerge(tapeSeg, -6.48, 1.22, 3.8, 0, 0, 0.05),
        prepForMerge(tapeSeg, 6.48, 1.2, 3.8, 0, 0, -0.05),
      ],
      false,
    )!;
    tapeSeg.dispose();
    this.group.add(new THREE.Mesh(tapeMerged, tapeMat));
    this.disposables.push(tapeMerged);

    // Feixe sutil de holofote ANCORADO na boca do refletor (x=-0.65, y=4.42, z=-5.45)
    const coneGeo = new THREE.CylinderGeometry(0.18, 1.9, 4.1, 10, 1, true);
    const beamCone = new THREE.Mesh(coneGeo, beamConeMat);
    beamCone.position.set(-0.22, 2.38, -4.95);
    beamCone.rotation.set(0.22, 0, 0.16);
    this.group.add(beamCone);
    this.disposables.push(coneGeo);

    // Letreiro SAIDA sobre a porta sul
    const signGeo = new THREE.PlaneGeometry(1.4, 0.52);
    const exitSign = new THREE.Mesh(signGeo, exitSignMat);
    exitSign.rotation.y = Math.PI;
    exitSign.position.set(0, 3.15, this.maxZ - 0.12);
    this.group.add(exitSign);
    this.disposables.push(signGeo);

    // Luzes de ribalta emissivas (InstancedMesh = 1 draw call)
    const footGeo = new THREE.BoxGeometry(0.45, 0.12, 0.18);
    const footInst = new THREE.InstancedMesh(footGeo, this.footlightMat, 6);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 6; i++) {
      m4.makeTranslation(-5.0 + i * 2.0, FASE1_BALANCE.palcoAltura + 0.06, this.stageZ - 0.2);
      footInst.setMatrixAt(i, m4);
    }
    footInst.instanceMatrix.needsUpdate = true;
    footInst.computeBoundingSphere();
    this.group.add(footInst);
    this.disposables.push(footGeo);

    // Fileiras laterais de poltronas -> tile (3, 0) do Trim Sheet unico!
    const seatGeo = new THREE.BoxGeometry(0.62, 0.72, 0.56);
    const seatCoords: Array<[number, number]> = [];
    for (const rowZ of [-0.4, 1.4, 5.6, 7.2]) {
      for (const sx of [-6.8, -5.8, -3.2, 3.2, 5.8, 6.8]) {
        if (Math.abs(sx) > 4.0 && Math.abs(sx) < 5.2) continue;
        seatCoords.push([sx, rowZ]);
      }
    }
    seatCoords.forEach(([sx, sz], i) => {
      const rotY = ((i * 7) % 5 - 2) * 0.04;
      trimParts.push(remapTrimTile(prepForMerge(seatGeo, sx, 0.36, sz, 0, rotY), 3, 0));
    });
    seatGeo.dispose();

    // Batch final do Trim Sheet: teto + palco + cortinas + metal + poltronas em 1 unico draw call!
    const mergedTrim = mergeGeometries(trimParts, false)!;
    const trimMesh = new THREE.Mesh(mergedTrim, trimMat);
    trimMesh.name = 'teatro_trim_sheet';
    this.group.add(trimMesh);
    trimParts.forEach((g) => g.dispose());
    this.disposables.push(mergedTrim);

    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();

    // AO falso e barato (1 draw call): rodapes, frente do palco e sombras sob poltronas
    const aoMat = new THREE.MeshBasicMaterial({
      color: 0x050203,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const aoFloorStripX = new THREE.PlaneGeometry(W, 0.75);
    const aoFloorStripZ = new THREE.PlaneGeometry(0.75, L);
    const aoSeatRect = new THREE.PlaneGeometry(4.8, 2.75);
    const aoMerged = mergeGeometries(
      [
        // Rodape escuro no encontro piso-parede e frente do palco
        prepForMerge(aoFloorStripX, 0, 0.014, this.stageZ + 0.38, -Math.PI / 2),
        prepForMerge(aoFloorStripX, 0, 0.014, this.maxZ - 0.38, -Math.PI / 2),
        prepForMerge(aoFloorStripZ, -this.halfW + 0.38, 0.014, 0, -Math.PI / 2),
        prepForMerge(aoFloorStripZ, this.halfW - 0.38, 0.014, 0, -Math.PI / 2),
        // Sob os 4 blocos de poltronas
        prepForMerge(aoSeatRect, -5.02, 0.013, 0.5, -Math.PI / 2),
        prepForMerge(aoSeatRect, 5.02, 0.013, 0.5, -Math.PI / 2),
        prepForMerge(aoSeatRect, -5.02, 0.013, 6.39, -Math.PI / 2),
        prepForMerge(aoSeatRect, 5.02, 0.013, 6.39, -Math.PI / 2),
      ],
      false,
    )!;
    aoFloorStripX.dispose();
    aoFloorStripZ.dispose();
    aoSeatRect.dispose();
    this.group.add(new THREE.Mesh(aoMerged, aoMat));
    this.disposables.push(aoMerged, aoMat);

    this.colliders.push(
      { minX: -7.3, maxX: -2.75, minZ: -0.78, maxZ: 1.78, blocksLos: false, height: 0.9 },
      { minX: 2.75, maxX: 7.3, minZ: -0.78, maxZ: 1.78, blocksLos: false, height: 0.9 },
      { minX: -7.3, maxX: -2.75, minZ: 5.2, maxZ: 7.58, blocksLos: false, height: 0.9 },
      { minX: 2.75, maxX: 7.3, minZ: 5.2, maxZ: 7.58, blocksLos: false, height: 0.9 },
    );

    // Crescimentos organicos ancorados no chao/palco/paredes
    const nodeGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const nodeData: Array<[number, number, number, number, number]> = [
      [-6.5, 0.95, -6.3, 1.35, 0.9],
      [-5.6, 0.85, -6.1, 0.9, 0.75],
      [6.2, 1.0, -6.3, 1.4, 1.05],
      [5.3, 0.82, -6.1, 0.85, 0.7],
      [-7.75, 0.45, -2.5, 1.15, 1.35],
      [7.75, 0.48, -1.2, 1.2, 1.4],
      [-2.35, 0.25, -6.05, 0.7, 0.65],
      [2.5, 0.28, -6.05, 0.8, 0.72],
    ];
    const nodeInst = new THREE.InstancedMesh(nodeGeo, this.organicMat, nodeData.length);
    nodeData.forEach(([x, y, z, sx, sy], i) => {
      pos.set(x, y, z);
      q.setFromEuler(new THREE.Euler(i * 0.35, i * 0.85, i * 0.2));
      sc.set(sx, sy, sx * 0.85);
      m4.compose(pos, q, sc);
      nodeInst.setMatrixAt(i, m4);
    });
    nodeInst.instanceMatrix.needsUpdate = true;
    nodeInst.computeBoundingSphere();
    this.group.add(nodeInst);
    this.disposables.push(nodeGeo);

    // Duas caixas de municao (+6 cada)
    this.createAmmoPickup(0, -6.1, 3.8);
    this.createAmmoPickup(1, 6.1, -2.2);

    // Bloom leve seletivo (1 draw call via InstancedMesh aditivo, ZERO post-processing!)
    const glowTex = makeGlowSpriteTexture();
    const glowGeo = new THREE.PlaneGeometry(1, 1);
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const haloData: Array<[number, number, number, number, number, number, number]> = [
      // x, y, z, rx, ry, scaleX, scaleY (color via setColorAt)
      [-2.1, H - 0.56, -1.6, 0, 0, 3.4, 1.5], // fluorescente esq
      [2.1, H - 0.56, -1.6, 0, 0, 3.4, 1.5], // fluorescente dir
      [-this.halfW + 0.19, 2.75, -3.6, 0, Math.PI / 2, 1.8, 1.4], // emergencia esq
      [this.halfW - 0.19, 2.75, -3.6, 0, -Math.PI / 2, 1.8, 1.4], // emergencia dir
      [0.32, 3.92, this.minZ - 1.9, 0, 0, 2.1, 2.1], // farol da Torre Vermelha
    ];
    const haloColors = [0x8ee6c6, 0x8ee6c6, 0xff2b34, 0xff2b34, 0xff3038];
    this.bloomHalos = new THREE.InstancedMesh(glowGeo, glowMat, haloData.length);
    this.bloomHalos.name = 'bloom_halos_teatro';
    const colTmp = new THREE.Color();
    haloData.forEach(([x, y, z, rx, ry, sx, sy], i) => {
      pos.set(x, y, z);
      q.setFromEuler(new THREE.Euler(rx, ry, 0));
      sc.set(sx, sy, 1);
      m4.compose(pos, q, sc);
      this.bloomHalos.setMatrixAt(i, m4);
      this.bloomHalos.setColorAt(i, colTmp.setHex(haloColors[i]));
    });
    this.bloomHalos.instanceMatrix.needsUpdate = true;
    if (this.bloomHalos.instanceColor) this.bloomHalos.instanceColor.needsUpdate = true;
    this.bloomHalos.computeBoundingSphere();
    this.group.add(this.bloomHalos);
    this.disposables.push(glowTex, glowGeo, glowMat);

    // Item 11: frustum culling explicito + matrizes estaticas congeladas (zero recomputo/frame)
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.frustumCulled = true;
        if (obj.geometry && !obj.geometry.boundingSphere) {
          obj.geometry.computeBoundingSphere();
        }
      }
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
  }

  setBloomEnabled(enabled: boolean): void {
    this.bloomHalos.visible = enabled;
  }

  private createAmmoPickup(id: number, x: number, z: number): void {
    const g = new THREE.Group();
    const boxGeo = new THREE.BoxGeometry(0.42, 0.24, 0.3);
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0xd9a13b,
      roughness: 0.48,
      metalness: 0.35,
      emissive: 0x6b470c,
      emissiveIntensity: 0.65,
    });
    const ringGeo = new THREE.CircleGeometry(0.48, 12);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf5be58,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    const box = new THREE.Mesh(boxGeo, boxMat);
    box.position.y = 0.14;
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.025;
    g.add(box, ring);
    g.position.set(x, 0, z);
    this.group.add(g);
    this.disposables.push(boxGeo, boxMat, ringGeo, ringMat);

    this.pickups.push({
      id,
      x,
      z,
      amount: FASE1_BALANCE.caixaMunicaoQtd,
      active: true,
      mesh: g,
    });
  }

  resetPickups(): void {
    for (const p of this.pickups) {
      p.active = true;
      p.mesh.visible = true;
    }
  }

  updateAmbient(elapsed: number): void {
    this.organicMat.emissiveIntensity = 0.46 + Math.sin(elapsed * 2.2) * 0.2;
    const flicker = Math.sin(elapsed * 19.0) * Math.sin(elapsed * 7.3) > 0.72 ? 0.55 : 1.0;
    this.footlightMat.color.setRGB(1.0 * flicker, 0.62 * flicker, 0.32 * flicker);
    // Fluorescente hospitalar falhando com surtos irregulares
    const fluorBad =
      Math.sin(elapsed * 23.0) * Math.sin(elapsed * 4.7) > 0.78 ? 0.28 : 0.94 + Math.sin(elapsed * 41.0) * 0.04;
    this.fluorescentMat.color.setRGB(0.74 * fluorBad, 0.96 * fluorBad, 0.86 * fluorBad);
    // Luz de emergencia vermelha pulsando devagar
    const emergPulse = 0.52 + Math.sin(elapsed * 2.8) * 0.48;
    this.emergencyMat.color.setRGB(1.0 * emergPulse, 0.14 * emergPulse, 0.18 * emergPulse);
    const beaconPulse = 0.68 + Math.sin(elapsed * 2.4) * 0.32;
    this.towerBeaconMat.color.setRGB(1.0 * beaconPulse, 0.15 * beaconPulse, 0.18 * beaconPulse);
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
