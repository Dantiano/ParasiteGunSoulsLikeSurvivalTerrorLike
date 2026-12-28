/**
 * Mutante ex-funcionario do teatro (modelo low-poly inspirado no conceito 5c9259e5):
 * - Braco DIREITO anatomico gigante (lado esquerdo da tela quando o mutante olha para o jogador!)
 * - Jaqueta bordo rasgada com frisos dourados bem encaixados (sem z-fighting)
 * - Braco esquerdo humano encaixado no ombro da jaqueta
 * - Veias laranja-emissivas pulsantes e respiracao idle sutil.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MutantSim } from '../combat/rules';
import { makeGlowSpriteTexture } from '../core/engine';

function prep(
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

export class MutanteEntity {
  readonly group = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly leftArm: THREE.Group; // braco fino humano (x = +0.39)
  private readonly rightArm: THREE.Group; // braco gigante mutante (x = -0.46 = direita anatomica!)
  private readonly leftLeg: THREE.Mesh;
  private readonly rightLeg: THREE.Mesh;
  private readonly headGroup: THREE.Group;
  private readonly fleshMat: THREE.MeshStandardMaterial;
  private readonly jacketMat: THREE.MeshStandardMaterial;
  private readonly goldMat: THREE.MeshStandardMaterial;
  private readonly pantsMat: THREE.MeshStandardMaterial;
  private readonly veinMat: THREE.MeshBasicMaterial;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly telegraphRing: THREE.Mesh;
  private readonly telegraphRingMat: THREE.MeshBasicMaterial;
  private readonly veinGlow: THREE.Sprite;
  private readonly veinGlowMat: THREE.SpriteMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private gaitPhase = 0;

  x = 0;
  z = -4.2;
  yaw = 0;

  constructor() {
    this.group.name = 'mutante_lanterninha';

    this.fleshMat = new THREE.MeshStandardMaterial({
      color: 0x8f5b56,
      roughness: 0.46,
      metalness: 0.08,
      emissive: 0x260806,
      emissiveIntensity: 0.35,
    });
    this.jacketMat = new THREE.MeshStandardMaterial({
      color: 0x611924,
      roughness: 0.84,
      metalness: 0.06,
    });
    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xd4a64c,
      roughness: 0.34,
      metalness: 0.8,
    });
    this.pantsMat = new THREE.MeshStandardMaterial({
      color: 0x2b2527,
      roughness: 0.9,
      metalness: 0.04,
    });
    this.veinMat = new THREE.MeshBasicMaterial({ color: 0xff7b29 });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });

    // Sombra de contato falsa no chao
    const shadowGeo = new THREE.CircleGeometry(0.84, 14);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x050203,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.03;
    this.group.add(shadow);

    // Anel de aviso no chao quando prepara golpe
    const ringGeo = new THREE.RingGeometry(0.92, 1.16, 18);
    ringGeo.rotateX(-Math.PI / 2);
    this.telegraphRingMat = new THREE.MeshBasicMaterial({
      color: 0xff4b2b,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.telegraphRing = new THREE.Mesh(ringGeo, this.telegraphRingMat);
    this.telegraphRing.position.y = 0.04;
    this.group.add(this.telegraphRing);

    this.group.add(this.bodyPivot);

    // Pernas (calca escura rasgada + sapato)
    const legSeg = new THREE.CylinderGeometry(0.14, 0.1, 0.84, 6);
    const footSeg = new THREE.BoxGeometry(0.18, 0.11, 0.3);
    const legMerged = mergeGeometries(
      [prep(legSeg, 0, -0.42, 0), prep(footSeg, 0, -0.82, 0.06)],
      false,
    )!;
    legSeg.dispose();
    footSeg.dispose();

    this.leftLeg = new THREE.Mesh(legMerged, this.pantsMat);
    this.leftLeg.position.set(0.2, 0.88, 0);
    this.rightLeg = new THREE.Mesh(legMerged, this.pantsMat);
    this.rightLeg.position.set(-0.2, 0.88, 0);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Tronco: jaqueta bordo rasgada com ombro esquerdo fechado (1 draw call)
    const torsoBase = new THREE.CylinderGeometry(0.36, 0.25, 0.78, 7);
    const tailBase = new THREE.BoxGeometry(0.26, 0.32, 0.08);
    const shoulderCap = new THREE.SphereGeometry(0.15, 6, 5);
    const jacketMerged = mergeGeometries(
      [
        prep(torsoBase, 0.02, 1.3, 0.02, 0.12, 0, -0.05),
        prep(tailBase, -0.14, 0.9, -0.18, 0.22, 0.2, -0.1),
        prep(tailBase, 0.14, 0.92, -0.18, 0.22, -0.2, 0.1),
        // Cap do ombro esquerdo para o braco fino nunca parecer flutuando
        prep(shoulderCap, 0.36, 1.6, 0.05, 0, 0, 0, 1.1, 0.95, 1.0),
      ],
      false,
    )!;
    torsoBase.dispose();
    tailBase.dispose();
    shoulderCap.dispose();
    this.bodyPivot.add(new THREE.Mesh(jacketMerged, this.jacketMat));

    // Frisos dourados, dragona esquerda e botoes bem avancados no Z (sem z-fighting!)
    const stripGeo = new THREE.BoxGeometry(0.05, 0.036, 0.055);
    const goldParts: THREE.BufferGeometry[] = [
      // Dragona no ombro esquerdo (intacto)
      prep(stripGeo, 0.34, 1.69, 0.03, 0, 0, -0.22, 3.0, 1.1, 3.4),
      // Alamares horizontais bem destacados da curva do tronco
      prep(stripGeo, 0.04, 1.54, 0.39, 0.12, 0, 0, 5.4, 1.05, 1.0),
      prep(stripGeo, 0.04, 1.4, 0.38, 0.12, 0, 0, 4.9, 1.05, 1.0),
      prep(stripGeo, 0.04, 1.26, 0.36, 0.12, 0, 0, 4.4, 1.05, 1.0),
      prep(stripGeo, 0.04, 1.12, 0.32, 0.12, 0, 0, 3.9, 1.05, 1.0),
    ];
    stripGeo.dispose();
    const goldMerged = mergeGeometries(goldParts, false)!;
    goldParts.forEach((g) => g.dispose());
    this.bodyPivot.add(new THREE.Mesh(goldMerged, this.goldMat));

    // Peito/costelas expostas do lado direito mutado + pescoco inchado (1 draw call)
    const chestExp = new THREE.DodecahedronGeometry(0.24, 0);
    const fleshTorso = mergeGeometries(
      [
        prep(chestExp, -0.15, 1.46, 0.14, 0.2, -0.2, 0, 0.92, 1.1, 0.8),
        prep(chestExp, -0.08, 1.72, 0.02, 0, 0, 0, 0.78, 0.72, 0.78),
      ],
      false,
    )!;
    chestExp.dispose();
    this.bodyPivot.add(new THREE.Mesh(fleshTorso, this.fleshMat));

    // Pustulas/veias brilhantes no peito e ombro direito (1 draw call)
    const nodeGeo = new THREE.OctahedronGeometry(0.055, 0);
    const torsoVeins = mergeGeometries(
      [
        prep(nodeGeo, -0.14, 1.56, 0.29, 0, 0, 0, 1.0, 0.8, 0.6),
        prep(nodeGeo, -0.2, 1.42, 0.32, 0, 0, 0, 0.85, 1.2, 0.6),
        prep(nodeGeo, -0.05, 1.66, 0.24, 0, 0, 0, 0.72, 0.72, 0.72),
      ],
      false,
    )!;
    this.bodyPivot.add(new THREE.Mesh(torsoVeins, this.veinMat));

    // Cabeca humana mutada + mandibula aberta + olhos pequenos palidos
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0.0, 1.88, 0.18);
    const skullGeo = new THREE.DodecahedronGeometry(0.21, 0);
    const jawGeo = new THREE.BoxGeometry(0.18, 0.12, 0.18);
    const hairGeo = new THREE.BoxGeometry(0.28, 0.1, 0.26);
    const headSkinMerged = mergeGeometries(
      [
        prep(skullGeo, 0, 0.02, 0, 0.1, 0, -0.08, 0.88, 1.15, 1.0),
        prep(jawGeo, -0.01, -0.14, 0.06, 0.28, 0, -0.05),
      ],
      false,
    )!;
    const hairMesh = new THREE.Mesh(hairGeo, this.pantsMat);
    hairMesh.position.set(0.02, 0.19, -0.02);
    hairMesh.rotation.z = -0.08;
    const eyeGeo = new THREE.BoxGeometry(0.05, 0.036, 0.04);
    const eyeMerged = mergeGeometries(
      [prep(eyeGeo, -0.068, 0.06, 0.185), prep(eyeGeo, 0.068, 0.04, 0.185)],
      false,
    )!;
    skullGeo.dispose();
    jawGeo.dispose();
    eyeGeo.dispose();
    this.headGroup.add(
      new THREE.Mesh(headSkinMerged, this.fleshMat),
      hairMesh,
      new THREE.Mesh(eyeMerged, this.eyeMat),
    );
    this.bodyPivot.add(this.headGroup);

    // Braco ESQUERDO humano fino (+X) bem encaixado no ombro
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(0.38, 1.6, 0.05);
    const lSleeve = new THREE.CylinderGeometry(0.115, 0.09, 0.56, 6);
    lSleeve.translate(0, -0.25, 0);
    const lForearm = new THREE.CylinderGeometry(0.075, 0.055, 0.42, 6);
    lForearm.translate(0, -0.66, 0.04);
    this.leftArm.add(
      new THREE.Mesh(lSleeve, this.jacketMat),
      new THREE.Mesh(lForearm, this.fleshMat),
    );

    // Braco DIREITO anatomico GIGANTE mutante (-X = esquerda do espectador, igual ref 5c9259e5!)
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(-0.46, 1.64, 0.06);
    const rShoulder = new THREE.DodecahedronGeometry(0.29, 0);
    const rUpper = new THREE.CylinderGeometry(0.21, 0.17, 0.54, 7);
    const rFore = new THREE.CylinderGeometry(0.2, 0.16, 0.62, 7);
    const rPalm = new THREE.DodecahedronGeometry(0.22, 0);
    const clawCone = new THREE.ConeGeometry(0.055, 0.36, 4);
    const giantFleshMerged = mergeGeometries(
      [
        prep(rShoulder, -0.08, 0.02, 0.0, 0, 0, 0.15, 1.15, 1.0, 1.05),
        prep(rUpper, -0.14, -0.34, 0.02, 0.12, 0, 0.18),
        prep(rFore, -0.22, -0.78, 0.12, -0.22, 0, 0.1),
        prep(rPalm, -0.24, -1.12, 0.2, -0.15, 0, 0, 1.0, 1.0, 0.8),
      ],
      false,
    )!;
    const giantClawsMerged = mergeGeometries(
      [
        prep(clawCone, -0.12, -1.32, 0.3, Math.PI - 0.35, 0, -0.15),
        prep(clawCone, -0.24, -1.36, 0.34, Math.PI - 0.3),
        prep(clawCone, -0.36, -1.31, 0.28, Math.PI - 0.35, 0, 0.15),
      ],
      false,
    )!;
    const armVeinStrip = new THREE.BoxGeometry(0.048, 0.44, 0.048);
    const armVeinsMerged = mergeGeometries(
      [
        prep(armVeinStrip, -0.24, -0.35, 0.19, 0.1, 0, 0.22),
        prep(armVeinStrip, -0.32, -0.78, 0.26, -0.22, 0, -0.16),
        prep(nodeGeo, -0.2, -0.58, 0.22, 0, 0, 0, 1.3, 0.9, 0.6),
      ],
      false,
    )!;
    rShoulder.dispose();
    rUpper.dispose();
    rFore.dispose();
    rPalm.dispose();
    clawCone.dispose();
    armVeinStrip.dispose();
    nodeGeo.dispose();

    this.rightArm.add(
      new THREE.Mesh(giantFleshMerged, this.fleshMat),
      new THREE.Mesh(giantClawsMerged, this.goldMat),
      new THREE.Mesh(armVeinsMerged, this.veinMat),
    );

    // Bloom leve seletivo sobre a veia luminosa do braco mutante (1 draw call)
    const veinGlowTex = makeGlowSpriteTexture();
    this.veinGlowMat = new THREE.SpriteMaterial({
      map: veinGlowTex,
      color: 0xff7b29,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.veinGlow = new THREE.Sprite(this.veinGlowMat);
    this.veinGlow.position.set(-0.26, -0.58, 0.28);
    this.veinGlow.scale.set(0.95, 0.95, 1);
    this.rightArm.add(this.veinGlow);

    this.bodyPivot.add(this.leftArm, this.rightArm);

    this.disposables.push(
      veinGlowTex,
      this.veinGlowMat,
      this.fleshMat,
      this.jacketMat,
      this.goldMat,
      this.pantsMat,
      this.veinMat,
      this.eyeMat,
      shadowGeo,
      shadowMat,
      ringGeo,
      this.telegraphRingMat,
      legMerged,
      jacketMerged,
      goldMerged,
      fleshTorso,
      torsoVeins,
      headSkinMerged,
      hairGeo,
      eyeMerged,
      lSleeve,
      lForearm,
      giantFleshMerged,
      giantClawsMerged,
      armVeinsMerged,
    );

    this.syncTransform();
  }

  reset(): void {
    this.x = 0;
    this.z = -4.2;
    this.yaw = 0;
    this.gaitPhase = 0;
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.position.set(0, 0, 0);
    this.telegraphRingMat.opacity = 0;
    this.syncTransform();
  }

  syncTransform(): void {
    this.group.position.set(this.x, 0, this.z);
    this.group.rotation.y = this.yaw;
  }

  getHeadCenter(out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.x, 1.88, this.z);
  }

  getBodyCenter(out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.x, 1.18, this.z);
  }

  setBloomEnabled(enabled: boolean): void {
    this.veinGlow.visible = enabled;
  }

  updateVisuals(sim: MutantSim, moveDist: number, dt: number, elapsed: number): void {
    this.syncTransform();

    if (sim.hitFlash > 0) {
      this.fleshMat.emissive.setHex(0xffffff);
      this.fleshMat.emissiveIntensity = 1.4;
      this.veinMat.color.setHex(0xffffff);
      this.veinGlowMat.color.setHex(0xffffff);
      this.veinGlowMat.opacity = 0.72;
    } else if (sim.state === 'windup') {
      const pulse = 0.72 + Math.sin(elapsed * 32) * 0.45;
      this.fleshMat.emissive.setHex(0xff3c11);
      this.fleshMat.emissiveIntensity = pulse;
      this.veinMat.color.setHex(0xffc947);
      this.veinGlowMat.color.setHex(0xffb830);
      this.veinGlowMat.opacity = 0.62;
    } else {
      this.fleshMat.emissive.setHex(0x260806);
      this.fleshMat.emissiveIntensity = 0.35;
      const glow = 0.85 + Math.sin(elapsed * 4.5) * 0.15;
      this.veinMat.color.setRGB(1.0 * glow, 0.48 * glow, 0.16 * glow);
      this.veinGlowMat.color.setHex(0xff6b24);
      this.veinGlowMat.opacity = 0.34 * glow;
    }

    this.eyeMat.color.setHex(sim.state === 'windup' || sim.state === 'active' ? 0xff4526 : 0xffe4a8);

    if (sim.state === 'windup') {
      this.telegraphRingMat.opacity = 0.82;
      const sc = 1.0 + Math.sin(elapsed * 26) * 0.15;
      this.telegraphRing.scale.set(sc, sc, 1);
    } else if (sim.state === 'active') {
      this.telegraphRingMat.opacity = 0.94;
      this.telegraphRing.scale.set(1.55, 1.55, 1);
    } else {
      this.telegraphRingMat.opacity = Math.max(0, this.telegraphRingMat.opacity - dt * 5);
    }

    if (sim.state === 'ko') {
      this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, -Math.PI / 2, 7, dt);
      this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, 0.22, 7, dt);
      return;
    }

    if (sim.state === 'stagger') {
      this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, -0.35, 14, dt);
      this.rightArm.rotation.x = -0.8;
      this.leftArm.rotation.x = -0.3;
      return;
    }

    if (sim.state === 'windup') {
      this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, -0.2, 12, dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -2.55, 15, dt);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.7, 10, dt);
      this.headGroup.rotation.x = -0.22;
      return;
    }

    if (sim.state === 'active') {
      this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, 0.44, 22, dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.2, 24, dt);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.45, 16, dt);
      return;
    }

    if (sim.state === 'recover') {
      this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, 0.24, 8, dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.45, 8, dt);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.2, 8, dt);
      return;
    }

    // Passo manco caracteristico + respiracao pesada no idle
    this.gaitPhase += moveDist * 2.5 + dt * 1.4;
    const breath = Math.sin(elapsed * 2.1) * 0.025;
    this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, 0.14 + breath, 10, dt);
    this.bodyPivot.rotation.z = Math.sin(this.gaitPhase * 0.5) * 0.045;
    this.bodyPivot.position.y = Math.abs(Math.sin(this.gaitPhase)) * 0.065 + Math.abs(breath) * 0.35;
    const legSwing = moveDist > 0.001 ? Math.sin(this.gaitPhase) * 0.55 : Math.sin(elapsed * 2) * 0.04;
    this.leftLeg.rotation.x = legSwing;
    this.rightLeg.rotation.x = -legSwing;
    this.rightArm.rotation.x = -0.62 + Math.sin(this.gaitPhase * 0.8) * 0.22;
    this.leftArm.rotation.x = -0.32 - Math.sin(this.gaitPhase) * 0.18;
    this.headGroup.rotation.x = Math.sin(elapsed * 3.1) * 0.07;
    this.headGroup.rotation.z = -0.08 + Math.sin(this.gaitPhase * 0.5) * 0.08;
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
