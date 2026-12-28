/**
 * Pool de particulas zero-GC em InstancedMesh (um unico draw call para todas as particulas).
 */
import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  gravity: number;
}

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export class ParticlePool {
  readonly mesh: THREE.InstancedMesh;
  private readonly slots: ParticleSlot[];
  private cursor = 0;
  private readonly capacity: number;
  private readonly geometry: THREE.BoxGeometry;
  private readonly material: THREE.MeshBasicMaterial;
  private dirty = false;

  constructor(capacity = 96) {
    this.capacity = capacity;
    this.geometry = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    this.material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, capacity);
    // Excecao intencional: particulas podem surgir em qualquer ponto da sala
    this.mesh.frustumCulled = false;
    this.mesh.name = 'particle_pool';

    this.slots = new Array(capacity);
    _scale.set(0, 0, 0);
    _mat4.compose(_pos, _quat, _scale);
    for (let i = 0; i < capacity; i++) {
      this.slots[i] = {
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 1,
        gravity: 9.8,
      };
      this.mesh.setMatrixAt(i, _mat4);
      this.mesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed = 3.6,
    scale = 1.0,
    gravity = 8.0,
    life = 0.42,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;

      const theta = Math.random() * Math.PI * 2;
      const elev = Math.random() * 0.9 - 0.15;
      const spd = speed * (0.4 + Math.random() * 0.85);
      slot.active = true;
      slot.life = life * (0.65 + Math.random() * 0.6);
      slot.maxLife = slot.life;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(theta) * spd;
      slot.vy = elev * spd + 1.2;
      slot.vz = Math.sin(theta) * spd;
      slot.scale = scale * (0.65 + Math.random() * 0.75);
      slot.gravity = gravity;

      this.mesh.setColorAt(this.cursor === 0 ? this.capacity - 1 : this.cursor - 1, _color.setHex(colorHex));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.dirty = true;
  }

  /**
   * Emite 1 particula ambiente leve (poeira no foco ou nevoa baixa) reaproveitando o mesmo pool.
   */
  emitAmbient(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    scale = 0.55,
    life = 2.6,
  ): void {
    const idx = this.cursor;
    const slot = this.slots[idx];
    this.cursor = (this.cursor + 1) % this.capacity;

    slot.active = true;
    slot.life = life;
    slot.maxLife = life;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.scale = scale;
    slot.gravity = 0;

    this.mesh.setColorAt(idx, _color.setHex(colorHex));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.dirty = true;
  }

  update(dt: number): void {
    let anyChanged = this.dirty;
    for (let i = 0; i < this.capacity; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      anyChanged = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        _pos.set(0, -100, 0);
        _scale.set(0, 0, 0);
        _mat4.compose(_pos, _quat, _scale);
        this.mesh.setMatrixAt(i, _mat4);
        continue;
      }
      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < 0.04) {
        s.y = 0.04;
        s.vy *= -0.35;
        s.vx *= 0.6;
        s.vz *= 0.6;
      }
      const k = (s.life / s.maxLife) * s.scale;
      _pos.set(s.x, s.y, s.z);
      _scale.set(k, k, k);
      _mat4.compose(_pos, _quat, _scale);
      this.mesh.setMatrixAt(i, _mat4);
    }
    if (anyChanged) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.dirty = false;
    }
  }

  clear(): void {
    _pos.set(0, -100, 0);
    _scale.set(0, 0, 0);
    _mat4.compose(_pos, _quat, _scale);
    for (let i = 0; i < this.capacity; i++) {
      this.slots[i].active = false;
      this.mesh.setMatrixAt(i, _mat4);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.dirty = false;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
