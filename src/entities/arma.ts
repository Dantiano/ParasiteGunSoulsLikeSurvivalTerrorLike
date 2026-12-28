/**
 * Viewmodel em primeira pessoa da pistola de servico 9mm de Iara (ref 6edcc6ac / ce6c1b19):
 * - Duas maos enluvadas + manga da jaqueta + relogio discreto no pulso esquerdo
 * - Animacoes procedurais: respiracao idle, recuo com ferrolho deslizante (blowback),
 *   inclinacao ao correr, recarga com carregador removivel e alinhamento ADS firme.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makePs1RoughnessMap, makePs1Texture } from '../core/engine';

function prep(
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

export class ArmaViewmodel {
  readonly group = new THREE.Group();
  private readonly slideMesh: THREE.Mesh;
  private readonly magMesh: THREE.Mesh;
  private readonly muzzleMesh: THREE.Mesh;
  private readonly energyMesh: THREE.Mesh;
  private readonly atpStripMat: THREE.MeshBasicMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private recoil = 0;
  private muzzleTimer = 0;
  private energyTimer = 0;
  private bobPhase = 0;
  private idlePhase = 0;
  private adsBlend = 0;
  private sprintBlend = 0;

  constructor() {
    this.group.name = 'pistola_iara';

    const gunMetalTex = makePs1Texture('metal', 1, 1);
    const gunRoughTex = makePs1RoughnessMap('metal_worn', 1, 1);
    const frameMat = new THREE.MeshStandardMaterial({
      map: gunMetalTex,
      bumpMap: gunMetalTex,
      bumpScale: 0.015,
      roughnessMap: gunRoughTex,
      color: 0x5c585a,
      roughness: 0.88,
      metalness: 0.56,
    });
    const slideMat = new THREE.MeshStandardMaterial({
      map: gunMetalTex,
      bumpMap: gunMetalTex,
      bumpScale: 0.012,
      roughnessMap: gunRoughTex,
      color: 0xaab0b8,
      roughness: 0.54,
      metalness: 0.88,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0x8a6350,
      roughness: 0.92,
      metalness: 0.02,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: 0x211d1c,
      roughness: 0.9,
      metalness: 0.06,
    });
    this.atpStripMat = new THREE.MeshBasicMaterial({ color: 0x6ec4a7 });

    // Armacao + empunhadura + guarda-mato (1 draw call)
    const frameBase = new THREE.BoxGeometry(0.046, 0.04, 0.24);
    const barrelTip = new THREE.CylinderGeometry(0.014, 0.015, 0.045, 7);
    const gripBase = new THREE.BoxGeometry(0.042, 0.135, 0.062);
    const guardBot = new THREE.BoxGeometry(0.014, 0.01, 0.068);
    const bodyMerged = mergeGeometries(
      [
        prep(frameBase, 0, 0.002, -0.062),
        prep(barrelTip, 0, 0.032, -0.195, Math.PI / 2),
        prep(gripBase, 0, -0.072, 0.032, 0.22),
        prep(guardBot, 0, -0.034, -0.02),
      ],
      false,
    )!;
    frameBase.dispose();
    barrelTip.dispose();
    gripBase.dispose();
    guardBot.dispose();
    this.group.add(new THREE.Mesh(bodyMerged, frameMat));

    // Carregador removivel (anima na recarga!)
    const magGeo = new THREE.BoxGeometry(0.034, 0.11, 0.046);
    magGeo.rotateX(0.22);
    this.magMesh = new THREE.Mesh(magGeo, frameMat);
    this.magMesh.position.set(0, -0.088, 0.038);
    this.group.add(this.magMesh);

    // Ferrolho deslizante + alca/massa de mira (anima blowback no tiro!)
    const slideBase = new THREE.BoxGeometry(0.048, 0.04, 0.25);
    const sightFront = new THREE.BoxGeometry(0.009, 0.014, 0.012);
    const sightRear = new THREE.BoxGeometry(0.011, 0.014, 0.012);
    const slideMerged = mergeGeometries(
      [
        prep(slideBase, 0, 0.034, -0.068),
        prep(sightFront, 0, 0.06, -0.18),
        prep(sightRear, -0.015, 0.06, 0.04),
        prep(sightRear, 0.015, 0.06, 0.04),
      ],
      false,
    )!;
    slideBase.dispose();
    sightFront.dispose();
    sightRear.dispose();
    this.slideMesh = new THREE.Mesh(slideMerged, slideMat);
    this.group.add(this.slideMesh);

    // Duas maos segurando a pistola (mao direita empunhando + mao esquerda de apoio + dedos/dedao)
    const rPalm = new THREE.BoxGeometry(0.056, 0.095, 0.085);
    const rThumb = new THREE.BoxGeometry(0.022, 0.026, 0.058);
    const lPalm = new THREE.BoxGeometry(0.048, 0.082, 0.092);
    const lFingers = new THREE.BoxGeometry(0.052, 0.032, 0.065);
    const lThumb = new THREE.BoxGeometry(0.02, 0.024, 0.068);
    const handsMerged = mergeGeometries(
      [
        // Mao direita firme atras do cabo
        prep(rPalm, 0.022, -0.065, 0.042, 0.2, 0, -0.08),
        prep(rThumb, -0.016, -0.018, 0.024, 0.08, 0.14),
        // Mao esquerda envolvendo o lado esquerdo e sob o guarda-mato (ref 6edcc6ac)
        prep(lPalm, -0.036, -0.072, 0.012, 0.22, 0.22, 0.12),
        prep(lFingers, 0.008, -0.082, -0.012, 0.1, 0, 0),
        prep(lThumb, -0.03, -0.008, -0.038, 0.04, 0.08),
      ],
      false,
    )!;
    rPalm.dispose();
    rThumb.dispose();
    lPalm.dispose();
    lFingers.dispose();
    lThumb.dispose();
    this.group.add(new THREE.Mesh(handsMerged, skinMat));

    // Mangas da jaqueta de couro de Iara + punho (1 draw call)
    const rSleeve = new THREE.BoxGeometry(0.076, 0.082, 0.24);
    const lSleeve = new THREE.BoxGeometry(0.078, 0.08, 0.26);
    const sleevesMerged = mergeGeometries(
      [
        prep(rSleeve, 0.058, -0.115, 0.165, 0.22, -0.22, 0),
        prep(lSleeve, -0.085, -0.12, 0.145, 0.24, 0.36, 0.1),
      ],
      false,
    )!;
    rSleeve.dispose();
    lSleeve.dispose();
    this.group.add(new THREE.Mesh(sleevesMerged, sleeveMat));

    // Tira diegetica discreta de ATP no topo traseiro do cabo/slide
    const stripGeo = new THREE.BoxGeometry(0.05, 0.008, 0.06);
    const strip = new THREE.Mesh(stripGeo, this.atpStripMat);
    strip.position.set(0, 0.022, -0.025);

    // Clarao de tiro compacto
    const flashGeo = new THREE.OctahedronGeometry(0.052, 0);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.92,
    });
    this.muzzleMesh = new THREE.Mesh(flashGeo, flashMat);
    this.muzzleMesh.position.set(0, 0.032, -0.24);
    this.muzzleMesh.visible = false;

    // Pulso de energia compacto
    const energyGeo = new THREE.TorusGeometry(0.048, 0.008, 6, 12);
    const energyMat = new THREE.MeshBasicMaterial({
      color: 0x56f0ff,
      transparent: true,
      opacity: 0.85,
    });
    this.energyMesh = new THREE.Mesh(energyGeo, energyMat);
    this.energyMesh.position.set(0, 0.032, -0.28);
    this.energyMesh.visible = false;

    this.group.add(strip, this.muzzleMesh, this.energyMesh);
    this.group.position.set(0.18, -0.19, -0.4);

    this.disposables.push(
      gunMetalTex,
      gunRoughTex,
      frameMat,
      slideMat,
      skinMat,
      sleeveMat,
      this.atpStripMat,
      bodyMerged,
      magGeo,
      slideMerged,
      handsMerged,
      sleevesMerged,
      stripGeo,
      flashGeo,
      flashMat,
      energyGeo,
      energyMat,
    );
  }

  triggerFire(): void {
    this.recoil = 1.0;
    this.muzzleTimer = 0.055;
    this.muzzleMesh.visible = true;
    this.muzzleMesh.rotation.z = Math.random() * Math.PI;
  }

  triggerEnergy(): void {
    this.recoil = 1.25;
    this.energyTimer = 0.16;
    this.energyMesh.visible = true;
    this.energyMesh.scale.set(0.6, 0.6, 0.6);
  }

  update(
    dt: number,
    aiming: boolean,
    reloading: boolean,
    reloadProgress: number,
    movingSpeed: number,
    atpRatio: number,
    enableBob: boolean,
    aspect = 1.0,
  ): void {
    const targetAds = aiming && !reloading ? 1 : 0;
    const targetSprint = movingSpeed > 4.4 && !aiming && !reloading ? 1 : 0;
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, targetAds, 14, dt);
    this.sprintBlend = THREE.MathUtils.damp(this.sprintBlend, targetSprint, 9, dt);
    this.recoil = Math.max(0, this.recoil - dt * 5.8);
    this.idlePhase += dt * 1.45;

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleMesh.visible = false;
    }
    if (this.energyTimer > 0) {
      this.energyTimer -= dt;
      const sc = 0.6 + (1 - Math.max(0, this.energyTimer) / 0.16) * 1.1;
      this.energyMesh.scale.set(sc, sc, sc);
      if (this.energyTimer <= 0) this.energyMesh.visible = false;
    }

    if (movingSpeed > 0.2 && enableBob) {
      this.bobPhase += dt * (4.5 + movingSpeed * 1.5);
    }
    const bobAmp = enableBob ? (aiming ? 0.0022 : 0.009) * Math.min(1, movingSpeed / 3.0) : 0;
    const bobX = Math.cos(this.bobPhase) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp * 1.1;

    // Respiracao idle sutil (reduzida no ADS)
    const idleAmp = aiming ? 0.0009 : 0.0032;
    const idleX = Math.sin(this.idlePhase * 0.7) * idleAmp;
    const idleY = Math.sin(this.idlePhase) * idleAmp;

    // Posicao segura em retrato (evita colidir com cluster de botoes em 412x915)
    const hipX = aspect < 0.78 ? 0.03 : aspect < 1.1 ? 0.11 : 0.19;
    const hipY = aspect < 0.78 ? -0.145 : -0.18;
    const hipZ = aspect < 0.78 ? -0.45 : -0.4;

    const baseX = THREE.MathUtils.lerp(hipX, 0.0, this.adsBlend);
    const baseY = THREE.MathUtils.lerp(hipY, -0.095, this.adsBlend);
    const baseZ = THREE.MathUtils.lerp(hipZ, -0.31, this.adsBlend);

    // Animacao procedural de recarga (baixa arma + ejeta e reinsere carregador)
    const reloadDip = reloading ? Math.sin(reloadProgress * Math.PI) : 0;
    let magDrop = 0;
    if (reloading) {
      if (reloadProgress < 0.35) magDrop = reloadProgress / 0.35;
      else if (reloadProgress < 0.65) magDrop = 1.0;
      else magDrop = Math.max(0, 1 - (reloadProgress - 0.65) / 0.35);
    }
    this.magMesh.position.y = -0.088 - magDrop * 0.16;
    this.magMesh.position.z = 0.038 + magDrop * 0.032;

    // Blowback do ferrolho ao atirar
    this.slideMesh.position.z = this.recoil * 0.045;

    this.group.position.set(
      baseX + bobX + idleX - this.sprintBlend * 0.04,
      baseY - bobY + idleY - reloadDip * 0.11 - this.sprintBlend * 0.055 - this.recoil * 0.01,
      baseZ + this.recoil * 0.055,
    );
    this.group.rotation.set(
      this.recoil * 0.2 - reloadDip * 0.48 - this.sprintBlend * 0.24,
      this.sprintBlend * 0.35,
      reloadDip * 0.36 - this.sprintBlend * 0.18,
    );

    this.atpStripMat.color.setHex(atpRatio < 0.24 ? 0xc95a3b : 0x6ec4a7);
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
