/**
 * Engine Three.js leve para mobile/WebView:
 * - Zero sombras dinamicas
 * - Maximo 1 luz dinamica
 * - Texturas procedurais estilo PS1 (NearestFilter)
 * - Resolucao interna dinamica (540p / 720p / auto)
 * - Deteccao real de software WebGL (SwiftShader/llvmpipe) com afterDraw()
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GameOptions } from './config';

export function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Color Grade unificado de terror cientifico (vermelho escuro, preto,
 * verde hospitalar sujo e luz amarela fraca) aplicado a todas as salas.
 */
export const COLOR_GRADE = {
  backgroundHex: 0x0b080a,
  fogHex: 0x0f1311,
  fogDensity: 0.056,
  hemiSkyHex: 0x76948c, // verde hospitalar frio/sujo vindo do teto
  hemiGroundHex: 0x2c0e11, // vermelho escuro / sangue seco vindo do piso
  hemiIntensity: 1.0,
  flashlightHex: 0xffe09c, // luz amarela fraca da lanterna
  flashlightIntensity: 4.1,
  envIntensity: 0.42, // reduz brilho lavado do RoomEnvironment neutro
  exposure: 1.15,
} as const;

export class RenderEngine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly isSoftwareGl: boolean;
  readonly hemiLight: THREE.HemisphereLight;
  readonly dynamicLight: THREE.PointLight; // Unica luz dinamica permitida!
  private readonly fogObj: THREE.FogExp2;
  private pmremTex: THREE.Texture | null = null;
  private dynamicScale = 1.0;
  private currentPixelRatio = 1.0;
  private frameId = 0;
  private activeWidth = 1;
  private activeHeight = 1;

  constructor(container: HTMLElement, options: GameOptions) {
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && options.qualidade === 'alta',
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = COLOR_GRADE.exposure;
    // Regra travada: sem sombras dinamicas
    this.renderer.shadowMap.enabled = false;
    this.renderer.setClearColor(COLOR_GRADE.backgroundHex, 1);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLOR_GRADE.backgroundHex);
    this.fogObj = new THREE.FogExp2(COLOR_GRADE.fogHex, COLOR_GRADE.fogDensity);
    this.scene.fog = options.particulasENevoa ? this.fogObj : null;

    // Environment map procedural atenuado para nao lavar o metal na paleta de terror
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmremTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.pmremTex;
    this.scene.environmentIntensity = COLOR_GRADE.envIntensity;
    pmrem.dispose();

    // Contraste verde hospitalar (teto) vs vermelho escuro (piso) sem sombras
    this.hemiLight = new THREE.HemisphereLight(
      COLOR_GRADE.hemiSkyHex,
      COLOR_GRADE.hemiGroundHex,
      COLOR_GRADE.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    // UNICA luz dinamica permitida (lanterna amarela fraca + brilho de disparo/energia)
    this.dynamicLight = new THREE.PointLight(
      COLOR_GRADE.flashlightHex,
      COLOR_GRADE.flashlightIntensity,
      22,
      1.35,
    );
    this.dynamicLight.position.set(0, 2.2, 6);
    this.scene.add(this.dynamicLight);

    this.camera = new THREE.PerspectiveCamera(options.fov, 16 / 9, 0.08, 42);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight, options);
  }

  applyOptions(options: GameOptions): void {
    this.scene.fog = options.particulasENevoa ? this.fogObj : null;
    this.camera.fov = options.fov;
    this.camera.updateProjectionMatrix();
    this.updatePixelRatio(options);
  }

  resize(width: number, height: number, options: GameOptions): void {
    this.activeWidth = Math.max(1, width);
    this.activeHeight = Math.max(1, height);
    this.camera.aspect = this.activeWidth / this.activeHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.activeWidth, this.activeHeight, false);
    this.updatePixelRatio(options);
  }

  adaptResolution(smoothedFps: number, options: GameOptions): void {
    if (this.isSoftwareGl || !options.desempenhoAutomatico || options.resolucao !== 'auto') {
      return;
    }
    const target = options.fpsAlvo;
    if (smoothedFps < target * 0.84) {
      this.dynamicScale = Math.max(0.55, this.dynamicScale - 0.06);
      this.updatePixelRatio(options);
    } else if (smoothedFps > target * 0.96 && this.dynamicScale < 1.0) {
      this.dynamicScale = Math.min(1.0, this.dynamicScale + 0.03);
      this.updatePixelRatio(options);
    }
  }

  private updatePixelRatio(options: GameOptions): void {
    if (this.isSoftwareGl) {
      this.currentPixelRatio = 1.0;
      this.renderer.setPixelRatio(1);
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const shortSide = Math.min(this.activeWidth, this.activeHeight);
    let pr = dpr;

    if (options.resolucao === '540p') {
      pr = Math.min(dpr, Math.max(0.5, 540 / shortSide));
    } else if (options.resolucao === '720p') {
      pr = Math.min(dpr, Math.max(0.65, 720 / shortSide));
    } else {
      const qualCap = options.qualidade === 'baixa' ? 0.72 : options.qualidade === 'media' ? 0.9 : 1.0;
      pr = Math.min(dpr, Math.max(0.55, dpr * qualCap * this.dynamicScale));
    }

    this.currentPixelRatio = Number(pr.toFixed(2));
    this.renderer.setPixelRatio(this.currentPixelRatio);
  }

  getInternalResolutionLabel(): string {
    const w = Math.round(this.activeWidth * this.currentPixelRatio);
    const h = Math.round(this.activeHeight * this.currentPixelRatio);
    return `${w}x${h}`;
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Agenda o proximo frame com fenceSync em software WebGL para nao travar o browser headless.
   */
  scheduleNext(cb: () => void): void {
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(cb, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
        return;
      }
      this.frameId = window.setTimeout(cb, 90);
      return;
    }
    this.frameId = requestAnimationFrame(cb);
  }

  cancelLoop(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  dispose(): void {
    this.cancelLoop();
    this.pmremTex?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/**
 * Gerador procedural de texturas PS1 (64x64 NearestFilter, zero 404).
 */
export type Ps1TextureKind =
  | 'concrete'
  | 'wall'
  | 'curtain'
  | 'wood'
  | 'organic'
  | 'ceiling'
  | 'metal'
  | 'fabric';

export function makePs1Texture(
  kind: Ps1TextureKind,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hash = (x: number, y: number, seed: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };

  if (kind === 'concrete') {
    ctx.fillStyle = '#312c2b';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const v = hash(x, y, 1);
        const damp = hash(Math.floor(x / 8), Math.floor(y / 8), 11);
        const dark = damp > 0.68 ? -10 : 0;
        const c = Math.max(16, Math.floor(38 + v * 28 + dark));
        ctx.fillStyle = damp > 0.72 ? `rgb(${c},${c + 4},${c + 1})` : `rgb(${c + 5},${c},${c})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Linhas de rejunte do piso + sujeira
    ctx.fillStyle = 'rgba(10,6,8,0.72)';
    ctx.fillRect(0, 0, size, 2);
    ctx.fillRect(0, 32, size, 2);
    ctx.fillRect(0, 0, 2, size);
    ctx.fillRect(32, 0, 2, size);
  } else if (kind === 'wall') {
    ctx.fillStyle = '#3a2b2b';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      const band = y > 44 ? -12 : y < 8 ? -8 : 0;
      for (let x = 0; x < size; x += 2) {
        const v = hash(x, y, 2);
        const mold = hash(Math.floor(x / 6), Math.floor(y / 6), 19);
        const r = Math.max(14, Math.floor(58 + v * 26 + band - (mold > 0.74 ? 8 : 0)));
        const g = Math.max(14, Math.floor(42 + v * 18 + band + (mold > 0.74 ? 8 : 0)));
        const b = Math.max(12, Math.floor(42 + v * 16 + band));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Mancha de infiltracao / ferrugem
    ctx.fillStyle = 'rgba(72,22,18,0.52)';
    ctx.fillRect(14, 0, 6, 30);
    ctx.fillRect(46, 8, 4, 24);
    ctx.fillStyle = 'rgba(26,40,32,0.34)';
    ctx.fillRect(28, 38, 12, 26);
  } else if (kind === 'ceiling') {
    ctx.fillStyle = '#241c1e';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const v = hash(x, y, 7);
        const stain = hash(Math.floor(x / 10), Math.floor(y / 10), 23);
        const drop = stain > 0.65 ? -8 : 0;
        const r = Math.max(10, Math.floor(38 + v * 22 + drop));
        const g = Math.max(12, Math.floor(32 + v * 18 + drop + (stain > 0.78 ? 5 : 0)));
        const b = Math.max(12, Math.floor(32 + v * 18 + drop));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Juntas das placas do teto
    ctx.fillStyle = 'rgba(8,5,7,0.72)';
    ctx.fillRect(0, 0, size, 2);
    ctx.fillRect(0, 0, 2, size);
  } else if (kind === 'metal') {
    ctx.fillStyle = '#474345';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      const brush = Math.floor(hash(0, y, 31) * 14 - 7);
      for (let x = 0; x < size; x += 2) {
        const v = hash(x, y, 33);
        const rust = hash(Math.floor(x / 8), Math.floor(y / 8), 37);
        if (rust > 0.8) {
          ctx.fillStyle = `rgb(${Math.floor(86 + v * 26)},${Math.floor(42 + v * 14)},${Math.floor(28 + v * 10)})`;
        } else {
          const c = Math.max(24, Math.min(118, Math.floor(66 + v * 20 + brush)));
          ctx.fillStyle = `rgb(${c},${c + 1},${c + 4})`;
        }
        ctx.fillRect(x, y, 2, 2);
      }
    }
  } else if (kind === 'fabric') {
    ctx.fillStyle = '#4b1a1f';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const v = hash(x, y, 41);
        const weave = (x + y) % 4 === 0 ? 6 : -4;
        const r = Math.max(22, Math.floor(72 + v * 24 + weave));
        const g = Math.max(10, Math.floor(22 + v * 12));
        const b = Math.max(12, Math.floor(26 + v * 14));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  } else if (kind === 'curtain') {
    for (let x = 0; x < size; x++) {
      const fold = Math.sin((x / size) * Math.PI * 6) * 0.5 + 0.5;
      const r = Math.floor(62 + fold * 78);
      const g = Math.floor(14 + fold * 16);
      const b = Math.floor(18 + fold * 20);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, 0, 1, size);
    }
    ctx.fillStyle = 'rgba(18,4,6,0.35)';
    for (let y = 0; y < size; y += 4) {
      ctx.fillRect(0, y, size, 1);
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = '#3b241d';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? '#472c22' : '#352019';
      ctx.fillRect(0, y, size, 7);
      ctx.fillStyle = '#1b0f0c';
      ctx.fillRect(0, y + 7, size, 1);
      for (let x = 0; x < size; x += 2) {
        if (hash(x, y, 4) > 0.65) {
          ctx.fillStyle = 'rgba(20,10,8,0.28)';
          ctx.fillRect(x, y, 6, 2);
        }
      }
    }
  } else {
    ctx.fillStyle = '#4e151d';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const v = hash(x, y, 5);
        const r = Math.floor(72 + v * 65);
        const g = Math.floor(16 + v * 28);
        const b = Math.floor(24 + v * 28);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function makeSignTexture(line1: string, line2: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = fg;
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, 128, 35, 224);
  ctx.font = 'bold 17px monospace';
  ctx.fillText(line2, 128, 66, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Gera roughnessMap 64x64 leve (escala de cinza: preto = liso/molhado, branco = fosco).
 */
export function makePs1RoughnessMap(
  kind: 'concrete_wet' | 'wall_damp' | 'metal_worn',
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hash = (x: number, y: number, seed: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const v = hash(x, y, 61);
      const patch = hash(Math.floor(x / 8), Math.floor(y / 8), 73);
      let g = 215;
      if (kind === 'concrete_wet') {
        // Pocas umidas mais reflexivas no chao (sem usar reflexo caro de tela!)
        g = patch > 0.72 ? Math.floor(72 + v * 36) : Math.floor(205 + v * 38);
      } else if (kind === 'wall_damp') {
        // Faixas verticais de infiltracao ligeiramente menos foscas
        g = patch > 0.68 || x === 14 || x === 16 ? Math.floor(132 + v * 42) : Math.floor(218 + v * 30);
      } else {
        // Metal gasto com riscos brilhantes (ferrolho/vigas)
        const streak = hash(0, y, 89);
        g = streak > 0.7 ? Math.floor(58 + v * 42) : Math.floor(110 + v * 75);
      }
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Textura radial 64x64 para bloom seletivo aditivo (zero EffectComposer / zero passes extras).
 */
export function makeGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.88)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.34)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.08)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Trim Sheet unico 256x128 (grade 4x2 de 64x64) para teto, madeira, cortina,
 * tecido das poltronas e metal — reduz draw calls e trocas de textura no celular.
 * Indices: (0,0)=ceiling, (1,0)=wood, (2,0)=curtain, (3,0)=fabric, (0,1)=metal, (1,1)=concrete
 */
export function makeTrimSheetTexture(): THREE.CanvasTexture {
  const tile = 64;
  const cols = 4;
  const rows = 2;
  const canvas = document.createElement('canvas');
  canvas.width = tile * cols;
  canvas.height = tile * rows;
  const ctx = canvas.getContext('2d')!;

  const layout: Array<[Ps1TextureKind, number, number]> = [
    ['ceiling', 0, 0],
    ['wood', 1, 0],
    ['curtain', 2, 0],
    ['fabric', 3, 0],
    ['metal', 0, 1],
    ['concrete', 1, 1],
    ['wall', 2, 1],
    ['organic', 3, 1],
  ];

  for (const [kind, col, row] of layout) {
    const sub = makePs1Texture(kind, 1, 1);
    const srcCanvas = sub.image as HTMLCanvasElement;
    // CanvasTexture Y=0 no Three.js fica em baixo, entao desenhamos na linha espelhada
    const dy = (rows - 1 - row) * tile;
    ctx.drawImage(srcCanvas, col * tile, dy, tile, tile);
    sub.dispose();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
