/**
 * Orquestrador principal da Fase 1: une RenderEngine, TeatroSubsolo, MutanteEntity,
 * ArmaViewmodel, ParticlePool, ProceduralAudio, InputHub e regras puras de combate.
 */
import * as THREE from 'three';
import {
  buildNavGrid,
  countPathSamplesInsideWalls,
  findPath,
  hasClearWalkSegment,
  type NavGrid,
} from '../ai/pathfinding';
import { ProceduralAudio } from '../core/audio';
import {
  FASE1_BALANCE,
  type GameOptions,
  type GamePhase,
  type InputDeviceType,
  loadBestTime,
  loadOptions,
  saveBestTime,
  saveOptions,
} from '../core/config';
import { COLOR_GRADE, RenderEngine } from '../core/engine';
import {
  clamp,
  damp,
  intersectRayBoxXZ,
  intersectRaySphere,
  type PosXZ,
  resolveArenaBounds,
  resolveCirclePair,
} from '../core/math';
import { ParticlePool } from '../core/pool';
import { ArmaViewmodel } from '../entities/arma';
import { MutanteEntity } from '../entities/mutante';
import { InputHub } from '../input/input';
import { TeatroSubsolo } from '../world/teatro';
import { generateMazeFloor, type MazeFloorData } from '../world/labirinto';
import { buildAndarMesh, type AndarMeshBundle } from '../world/andarMesh';
import { moveEntityInMaze } from '../world/colisaoLabirinto';
import {
  applyDamageToMutant,
  applyDamageToPlayer,
  consumeShot,
  createMutantSim,
  createPlayerSim,
  createRunStats,
  type MutantSim,
  type PlayerSim,
  type RunStats,
  startReload,
  tickMutantState,
  tickPlayerTimers,
  triggerDodge,
  triggerEnergyShot,
  triggerHeal,
} from './rules';

export interface HudSnapshot {
  phase: GamePhase;
  vida: number;
  vidaMax: number;
  atp: number;
  atpMax: number;
  municao: number;
  penteMax: number;
  reserva: number;
  reloading: boolean;
  reloadProgress: number;
  aiming: boolean;
  sprinting: boolean;
  dodging: boolean;
  hurtFlash: number;
  healCooldown: number;
  energyCooldown: number;
  dodgeCooldown: number;
  monstroVida: number;
  monstroVidaMax: number;
  monstroEstado: string;
  monstroDist: number;
  hitmarkerKind: 'none' | 'body' | 'head' | 'energy';
  ammoNotice: string;
  activeDevice: InputDeviceType;
  connectedGamepad: string | null;
  pointerLocked: boolean;
  canInteract: boolean;
  interactLabel: string;
  stats: RunStats;
  bestTime: number | null;
  fps: number;
  drawCalls: number;
  triangulos: number;
}

const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _headCenter = new THREE.Vector3();
const _bodyCenter = new THREE.Vector3();
const _playerPos = { x: 0, z: 7.4 };
const _mutantPos = { x: 0, z: -4.2 };

export class GameController {
  readonly engine: RenderEngine;
  readonly teatro: TeatroSubsolo;
  private maze: MazeFloorData | null = null;
  private andarMesh: AndarMeshBundle | null = null;
  private labirintoAtivo = false;
  readonly navGrid: NavGrid;
  readonly mutante: MutanteEntity;
  readonly arma: ArmaViewmodel;
  readonly particles: ParticlePool;
  readonly audio: ProceduralAudio;
  readonly input: InputHub;

  private options: GameOptions;
  private phase: GamePhase = 'title';
  private player: PlayerSim = createPlayerSim();
  private mutant: MutantSim = createMutantSim();
  private stats: RunStats = createRunStats();
  private bestTime: number | null = loadBestTime();

  private yaw = 0;
  private pitch = 0;
  private currentFov: number;
  private bobTime = 0;
  private lastStepIdx = 0;
  private trauma = 0;
  private hitstopTimer = 0;
  private lightFlashTimer = 0;
  private lightFlashColor = 0xffb36b;
  private hitmarkerTimer = 0;
  private hitmarkerKind: 'none' | 'body' | 'head' | 'energy' = 'none';
  private ammoNoticeTimer = 0;
  private ammoNotice = '';
  private adsToggled = false;
  private elapsed = 0;
  private endDelayTimer = 0;
  private pendingEndPhase: 'victory' | 'defeat' | null = null;
  private mutantPath: PosXZ[] = [];
  private mutantPathIdx = 0;
  private repathTimer = 0;
  private lastGoalX = 0;
  private lastGoalZ = 0;
  private lastMutantSpeed = 0;
  private ambientDustTimer = 0;

  private lastFrameMs = 0;
  private smoothedFps = 60;
  private adaptTimer = 0;
  private hudEmitTimer = 0;
  private running = true;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onOptionsUpdate: (opts: GameOptions) => void;
  private readonly resizeObserver: ResizeObserver;
  private readonly container: HTMLElement;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onOptionsUpdate: (opts: GameOptions) => void,
    autoStart = false,
  ) {
    this.container = container;
    this.options = loadOptions();
    this.currentFov = this.options.fov;
    this.onHudUpdate = onHudUpdate;
    this.onOptionsUpdate = onOptionsUpdate;

    this.engine = new RenderEngine(container, this.options);
    this.teatro = new TeatroSubsolo();
    this.maze = generateMazeFloor(42, { mutantCount: 2, supplyCount: 2 });
    this.andarMesh = buildAndarMesh(this.maze);
    this.engine.scene.add(this.andarMesh.group);
    this.andarMesh.group.visible = false;
    this.navGrid = buildNavGrid(
      this.teatro.halfW,
      this.teatro.stageZ,
      this.teatro.maxZ,
      this.teatro.colliders,
      0.5,
      FASE1_BALANCE.mutanteRaio,
    );
    this.engine.scene.add(this.teatro.group);

    this.mutante = new MutanteEntity();
    this.teatro.setBloomEnabled(this.options.bloomLeve);
    this.mutante.setBloomEnabled(this.options.bloomLeve);
    this.engine.scene.add(this.mutante.group);

    this.arma = new ArmaViewmodel();
    this.engine.camera.add(this.arma.group);
    this.arma.group.visible = false;

    this.particles = new ParticlePool(96);
    this.engine.scene.add(this.particles.mesh);

    this.audio = new ProceduralAudio();
    this.audio.setVolume(this.options.volumeAudio);
    this.audio.setMuted(this.options.mutado);

    this.input = new InputHub(container, {
      onPauseKey: () => this.togglePause(),
      onMuteKey: () => this.toggleMute(),
      onStartKey: () => {
        if (this.phase === 'title' || this.phase === 'victory' || this.phase === 'defeat') {
          this.startRun();
        }
      },
      onUserGesture: () => this.audio.unlock(),
      onDeviceChange: () => this.emitHud(true),
      onPointerLockChange: () => this.emitHud(true),
    });
    this.input.setOptions(this.options);

    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      this.engine.resize(entry.contentRect.width, entry.contentRect.height, this.options);
      this.engine.render();
    });
    this.resizeObserver.observe(container);

    this.exposeDebugHook();
    this.setPhase(autoStart ? 'playing' : 'title');
    if (autoStart) this.resetEntities();
    else this.syncCamera(0);
    this.emitHud(true);

    this.lastFrameMs = performance.now();
    this.loop();
  }

  private exposeDebugHook(): void {
    // Usar arrow functions para nunca perder o `this` (regra do PROTOCOLO.md)
    const hook = {
      estado: () => this.phase,
      vida: () => this.player.vida,
      vidaMax: () => this.player.vidaMax,
      atp: () => Number(this.player.atp.toFixed(1)),
      atpMax: () => this.player.atpMax,
      municao: () => this.player.municao,
      reserva: () => this.player.reserva,
      recarregando: () => this.player.reloading,
      monstroVida: () => this.mutant.vida,
      monstroVidaMax: () => this.mutant.vidaMax,
      monstroEstado: () => this.mutant.state,
      drawCalls: () => this.engine.renderer.info.render.calls,
      triangulos: () => this.engine.renderer.info.render.triangles,
      fps: () => Math.round(this.smoothedFps),
      resolucaoInterna: () => this.engine.getInternalResolutionLabel(),
      playerPos: () => ({ x: Number(_playerPos.x.toFixed(2)), z: Number(_playerPos.z.toFixed(2)), yaw: Number(this.yaw.toFixed(3)), pitch: Number(this.pitch.toFixed(3)) }),
      monstroPos: () => ({ x: Number(this.mutante.x.toFixed(2)), z: Number(this.mutante.z.toFixed(2)) }),
      monstroCaminho: () =>
        this.mutantPath.map((p) => ({ x: Number(p.x.toFixed(2)), z: Number(p.z.toFixed(2)) })),
      monstroCaminhoLen: () => this.mutantPath.length,
      monstroVelocidade: () => Number(this.lastMutantSpeed.toFixed(2)),
      monstroVelocidadeAlvo: () => FASE1_BALANCE.mutanteVelPerseguir,
      monstroAmostrasNaParede: (amostras = 12) =>
        countPathSamplesInsideWalls(
          this.mutantPath,
          amostras,
          this.teatro.halfW,
          this.teatro.stageZ,
          this.teatro.maxZ,
          this.teatro.colliders,
          0,
        ),
      recalcularCaminho: () => this.updateMutantPath(true),
      forcarMutantePos: (x: number, z: number) => {
        this.mutante.x = x;
        this.mutante.z = z;
        resolveArenaBounds(
          this.mutante,
          FASE1_BALANCE.mutanteRaio,
          this.teatro.halfW,
          this.teatro.stageZ,
          this.teatro.maxZ,
          this.teatro.colliders,
        );
        this.repathTimer = 0;
      },
      opcoes: () => ({ ...this.options }),
      activeDevice: () => this.input.getActiveDevice(),
      connectedGamepad: () => this.input.getConnectedGamepad(),
      pointerLocked: () => this.input.isPointerLocked(),
      alternarLabirinto: () => this.alternarLabirinto(),
      iniciar: () => this.startRun(),
      pausar: () => this.togglePause(),
      interagir: () => this.input.triggerInteract(),
      mirarNoMutante: (cabeca = false) => {
        const dx = this.mutante.x - _playerPos.x;
        const dz = this.mutante.z - _playerPos.z;
        const distXZ = Math.hypot(dx, dz);
        const targetY = cabeca ? 1.86 : 1.2;
        const dy = targetY - FASE1_BALANCE.iaraAlturaOlhos;
        this.yaw = Math.atan2(-dx, -dz);
        this.pitch = clamp(Math.atan2(dy, distXZ), -1.0, 1.0);
        this.syncCamera(0);
      },
      atirar: () => this.fireWeapon(),
      poderEnergia: () => this.castEnergy(),
      curar: () => this.castHeal(),
      esquivar: () => this.input.triggerDodge(),
      recarregar: () => this.input.triggerReload(),
      forcarDanoJogador: (qtd: number) => {
        applyDamageToPlayer(this.player, qtd, this.stats);
        if (this.player.vida <= 0) {
          this.pendingEndPhase = 'defeat';
          this.endDelayTimer = 0.05;
        }
        this.emitHud(true);
      },
      moverJogador: (x: number, z: number) => {
        _playerPos.x = x;
        _playerPos.z = z;
        resolveArenaBounds(
          _playerPos,
          FASE1_BALANCE.iaraRaio,
          this.teatro.halfW,
          this.teatro.stageZ,
          this.teatro.maxZ,
          this.teatro.colliders,
        );
      },
    };
    (window as unknown as { __mito: typeof hook }).__mito = hook;
  }

  getOptions(): GameOptions {
    return { ...this.options };
  }

  updateOptions(partial: Partial<GameOptions>): void {
    this.options = {
      ...this.options,
      ...partial,
      keyBindings: partial.keyBindings
        ? { ...this.options.keyBindings, ...partial.keyBindings }
        : this.options.keyBindings,
      gamepadBindings: partial.gamepadBindings
        ? { ...this.options.gamepadBindings, ...partial.gamepadBindings }
        : this.options.gamepadBindings,
    };
    saveOptions(this.options);
    this.input.setOptions(this.options);
    this.engine.applyOptions(this.options);
    this.teatro.setBloomEnabled(this.options.bloomLeve);
    this.mutante.setBloomEnabled(this.options.bloomLeve);
    this.audio.setVolume(this.options.volumeAudio);
    this.audio.setMuted(this.options.mutado);
    if (this.options.miraModo === 'hold') {
      this.adsToggled = false;
    }
    this.onOptionsUpdate({ ...this.options });
    this.emitHud(true);
  }

  toggleMute(): void {
    this.updateOptions({ mutado: !this.options.mutado });
  }

  startRun(): void {
    this.audio.unlock();
    this.resetEntities();
    this.input.clearAll();
    this.setPhase('playing');
    this.audio.setDroneActive(true);
    this.emitHud(true);
  }

  returnToTitle(): void {
    this.input.exitPointerLock();
    this.input.clearAll();
    this.audio.setDroneActive(false);
    this.arma.group.visible = false;
    this.setPhase('title');
    this.emitHud(true);
  }

  togglePause(): void {
    if (this.phase === 'playing') {
      this.input.exitPointerLock();
      this.input.clearAll();
      this.audio.setDroneActive(false);
      this.setPhase('paused');
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.input.clearAll();
      this.audio.setDroneActive(true);
      this.setPhase('playing');
      this.emitHud(true);
    }
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state =
      phase === 'victory' || phase === 'defeat' ? 'gameover' : phase;
    document.body.dataset.outcome = phase === 'victory' || phase === 'defeat' ? phase : '';
    this.arma.group.visible = phase === 'playing' || phase === 'paused';
  }

  alternarLabirinto(): void {
    this.labirintoAtivo = !this.labirintoAtivo;
    if (this.andarMesh) this.andarMesh.group.visible = this.labirintoAtivo;
    this.teatro.group.visible = !this.labirintoAtivo;
    this.repathTimer = 0;
    this.emitHud(true);
  }

  private resetEntities(): void {
    this.player = createPlayerSim();
    this.mutant = createMutantSim();
    this.stats = createRunStats();
    _playerPos.x = 0;
    _playerPos.z = 7.4;
    this.yaw = 0;
    this.pitch = -0.02;
    this.currentFov = this.options.fov;
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerKind = 'none';
    this.ammoNoticeTimer = 0;
    this.ammoNotice = '';
    this.adsToggled = false;
    this.pendingEndPhase = null;
    this.endDelayTimer = 0;
    this.mutante.reset();
    _mutantPos.x = this.mutante.x;
    _mutantPos.z = this.mutante.z;
    this.mutantPath = [];
    this.mutantPathIdx = 0;
    this.repathTimer = 0;
    this.lastGoalX = _playerPos.x;
    this.lastGoalZ = _playerPos.z;
    this.lastMutantSpeed = 0;
    this.teatro.resetPickups();
    this.particles.clear();
    this.syncCamera(0);
  }

  private loop = (): void => {
    if (!this.running) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = clamp(rawDt > 0 ? rawDt : 0.016, 0.001, 0.05);

    if (rawDt > 0.002 && rawDt < 0.5) {
      this.smoothedFps = this.smoothedFps * 0.9 + (1 / rawDt) * 0.1;
    }

    this.adaptTimer += dt;
    if (this.adaptTimer >= 1.2) {
      this.adaptTimer = 0;
      this.engine.adaptResolution(this.smoothedFps, this.options);
    }

    this.elapsed += dt;
    this.teatro.updateAmbient(this.elapsed);

    if (this.phase === 'title') {
      this.updateTitleCamera(dt);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
    }

    if (this.options.particulasENevoa) {
      this.ambientDustTimer -= dt;
      if (this.ambientDustTimer <= 0) {
        this.ambientDustTimer = 0.22;
        // Poeira flutuando no cone do refletor do palco
        this.particles.emitAmbient(
          -1.1 + Math.random() * 1.8,
          1.2 + Math.random() * 2.5,
          -5.4 + Math.random() * 1.3,
          (Math.random() - 0.5) * 0.14,
          -0.08 - Math.random() * 0.08,
          (Math.random() - 0.5) * 0.12,
          0xe9d29c,
          0.42,
          2.8,
        );
        // Nevoa baixa sutil junto ao palco
        if (Math.random() > 0.4) {
          this.particles.emitAmbient(
            (Math.random() - 0.5) * 9.0,
            0.14 + Math.random() * 0.22,
            -5.8 + Math.random() * 4.5,
            (Math.random() - 0.5) * 0.22,
            0.03,
            0.08 + Math.random() * 0.12,
            0x728a80,
            1.75,
            2.4,
          );
        }
      }
    }
    this.particles.update(dt);
    this.engine.render();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.085) {
      this.hudEmitTimer = 0;
      this.emitHud(false);
    }

    this.engine.scheduleNext(this.loop);
  };

  private updateTitleCamera(dt: number): void {
    // Camera panoramica lenta pelo corredor central olhando o palco e o mutante parado
    const sway = Math.sin(this.elapsed * 0.28) * 1.45;
    this.engine.camera.position.set(sway, 1.95 + Math.sin(this.elapsed * 0.5) * 0.08, 6.8);
    this.engine.camera.lookAt(0, 1.45, -4.8);
    this.engine.dynamicLight.color.setHex(COLOR_GRADE.flashlightHex);
    this.engine.dynamicLight.intensity =
      COLOR_GRADE.flashlightIntensity + Math.sin(this.elapsed * 3.1) * 0.35;
    this.engine.dynamicLight.position.set(sway * 0.6, 2.5, 4.0);
    this.mutante.updateVisuals(this.mutant, 0, dt, this.elapsed);
  }

  private updatePlaying(dt: number): void {
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    if (this.hitmarkerTimer <= 0) this.hitmarkerKind = 'none';
    this.ammoNoticeTimer = Math.max(0, this.ammoNoticeTimer - dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.85);
    if (this.lightFlashTimer > 0) this.lightFlashTimer = Math.max(0, this.lightFlashTimer - dt);

    if (this.pendingEndPhase) {
      this.endDelayTimer -= dt;
      this.mutante.updateVisuals(this.mutant, 0, dt, this.elapsed);
      this.syncCamera(dt);
      if (this.endDelayTimer <= 0) {
        const end = this.pendingEndPhase;
        this.pendingEndPhase = null;
        if (end === 'victory') {
          saveBestTime(this.stats.elapsedSec);
          this.bestTime = loadBestTime();
          this.audio.playVictory();
        } else {
          this.audio.playDefeat();
        }
        this.audio.setDroneActive(false);
        this.setPhase(end);
        this.emitHud(true);
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.syncCamera(dt);
      return;
    }

    this.stats.elapsedSec += dt;
    const inp = this.input.consume(dt);

    // Mira fechada (hold ou toggle)
    if (this.options.miraModo === 'toggle') {
      if (inp.adsTogglePressed) this.adsToggled = !this.adsToggled;
      this.player.aiming = this.adsToggled && !this.player.reloading;
    } else {
      this.player.aiming = inp.adsHeld && !this.player.reloading;
    }

    // Rotacao da camera com sensibilidade e inverter Y separados por dispositivo
    const touchSens = this.player.aiming
      ? this.options.sensibilidadeMirar * 0.0042
      : this.options.sensibilidadeOlhar * 0.0046;
    const mouseSens = this.player.aiming
      ? this.options.sensibilidadeMouseMirar * 0.0028
      : this.options.sensibilidadeMouseOlhar * 0.0032;
    const padSens = this.options.gamepadSensibilidade * (this.player.aiming ? 0.0038 : 0.0062);

    const ySignTouchMouse = this.options.inverterY ? -1 : 1;
    const ySignPad = this.options.gamepadInverterY ? -1 : 1;

    this.yaw -= inp.lookDXTouch * touchSens + inp.lookDXMouse * mouseSens + inp.lookDXGamepad * padSens;
    const dPitch =
      inp.lookDYTouch * touchSens * ySignTouchMouse +
      inp.lookDYMouse * mouseSens * ySignTouchMouse +
      inp.lookDYGamepad * padSens * ySignPad;
    this.pitch = clamp(this.pitch - dPitch, -1.05, 1.05);

    // Vetores no plano XZ
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const fwdX = -sinY;
    const fwdZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;
    const wishX = rightX * inp.moveX + fwdX * inp.moveY;
    const wishZ = rightZ * inp.moveX + fwdZ * inp.moveY;
    const wishLen = Math.hypot(wishX, wishZ);

    // Esquiva com i-frames
    if (inp.dodgePressed) {
      const dX = wishLen > 0.1 ? wishX : -fwdX;
      const dZ = wishLen > 0.1 ? wishZ : -fwdZ;
      if (triggerDodge(this.player, dX, dZ, this.stats)) {
        this.audio.playDodge();
        this.trauma = Math.max(this.trauma, 0.25);
        this.adsToggled = false;
      }
    }

    // Correr (nao corre se estiver mirando, recarregando ou sem ATP)
    const wantsSprint =
      wishLen > 0.25 &&
      !this.player.aiming &&
      !this.player.reloading &&
      this.player.dodgeTimer <= 0 &&
      (this.options.correrAutomatico || inp.sprintHeld);
    this.player.sprinting = wantsSprint && this.player.atp > 1.0;

    // Movimento de Iara
    let actualSpeed = 0;
    if (this.player.dodgeTimer > 0) {
      _playerPos.x += this.player.dodgeDirX * FASE1_BALANCE.esquivaVelocidade * dt;
      _playerPos.z += this.player.dodgeDirZ * FASE1_BALANCE.esquivaVelocidade * dt;
      actualSpeed = FASE1_BALANCE.esquivaVelocidade;
    } else if (wishLen > 0.05) {
      const spd = this.player.sprinting
        ? FASE1_BALANCE.velCorrer
        : this.player.aiming
          ? FASE1_BALANCE.velMirando
          : FASE1_BALANCE.velAndar;
      _playerPos.x += (wishX / wishLen) * spd * dt;
      _playerPos.z += (wishZ / wishLen) * spd * dt;
      actualSpeed = spd;
    }

    if (actualSpeed > 0.2 && this.player.dodgeTimer <= 0) {
      this.bobTime += dt * (this.player.sprinting ? 12.5 : 8.5);
      const stepIdx = Math.floor(this.bobTime / Math.PI);
      if (stepIdx !== this.lastStepIdx) {
        this.lastStepIdx = stepIdx;
        if (actualSpeed > 0.6) {
          this.audio.playFootstep(this.player.sprinting);
        }
      }
    }

    // Timers (ATP, recarga lenta, cooldowns)
    const reloadDone = tickPlayerTimers(this.player, dt);
    if (reloadDone) {
      this.audio.playReloadFinish();
      this.emitHud(true);
    }

    // Recarregar manual
    if (inp.reloadPressed && startReload(this.player)) {
      this.audio.playReloadStart();
      this.adsToggled = false;
      this.emitHud(true);
    }

    // Poderes em tempo real (ATP + cooldown, SEM ATB)
    if (inp.healPressed) this.castHeal();
    if (inp.energyPressed) this.castEnergy();

    // Tiro em tempo real
    if (inp.fireJustPressed || inp.fireHeld) {
      if (this.player.municao === 0 && !this.player.reloading) {
        if (this.player.reserva > 0 && startReload(this.player)) {
          this.audio.playReloadStart();
        } else if (inp.fireJustPressed) {
          this.audio.playEmptyClick();
        }
      } else if (inp.fireJustPressed || (inp.fireHeld && this.player.fireCooldown <= 0)) {
        this.fireWeapon();
      }
    }

    // Colisao de Iara com paredes/pilares/palco/poltronas
    resolveArenaBounds(
      _playerPos,
      FASE1_BALANCE.iaraRaio,
      this.teatro.halfW,
      this.teatro.stageZ,
      this.teatro.maxZ,
      this.teatro.colliders,
    );

    // Coleta de municao (automatica ao encostar ou via botao/tecla Interagir de mais longe)
    const interactRadius = inp.interactPressed ? 2.5 : FASE1_BALANCE.caixaRaioColeta;
    for (const pk of this.teatro.pickups) {
      if (!pk.active) continue;
      const d = Math.hypot(_playerPos.x - pk.x, _playerPos.z - pk.z);
      if (d <= interactRadius) {
        pk.active = false;
        pk.mesh.visible = false;
        this.player.reserva += pk.amount;
        this.audio.playPickup();
        this.input.vibrate(35, 0.3, 0.2);
        this.ammoNotice = `+${pk.amount} munição`;
        this.ammoNoticeTimer = 1.6;
        if (this.options.particulasENevoa) {
          this.particles.emitBurst(pk.x, 0.3, pk.z, 8, 0xf5be58, 2.2, 0.8, 4.0, 0.35);
        }
        this.emitHud(true);
        if (inp.interactPressed) break;
      }
    }

    // Atualiza IA do Mutante Mitocondrial
    const prevMX = this.mutante.x;
    const prevMZ = this.mutante.z;
    const toPX = _playerPos.x - this.mutante.x;
    const toPZ = _playerPos.z - this.mutante.z;
    const dist = Math.hypot(toPX, toPZ);
    const mRes = tickMutantState(this.mutant, dt, dist);

    if (mRes.startedWindup) {
      this.audio.playTelegraph();
    }

    let steerDirX = toPX;
    let steerDirZ = toPZ;
    let isNavigatingAround = false;

    if (mRes.shouldChase && dist > 0.05) {
      this.repathTimer -= dt;
      const goalMoved = Math.hypot(_playerPos.x - this.lastGoalX, _playerPos.z - this.lastGoalZ);
      if (this.repathTimer <= 0 || goalMoved > 0.55 || this.mutantPath.length === 0) {
        this.updateMutantPath(false);
      }

      const clearLine = hasClearWalkSegment(
        this.mutante.x,
        this.mutante.z,
        _playerPos.x,
        _playerPos.z,
        this.teatro.colliders,
        FASE1_BALANCE.mutanteRaio * 0.92,
      );

      let targetX = _playerPos.x;
      let targetZ = _playerPos.z;

      if (!clearLine && this.mutantPath.length > 0) {
        while (this.mutantPathIdx < this.mutantPath.length - 1) {
          const wp = this.mutantPath[this.mutantPathIdx];
          if (Math.hypot(wp.x - this.mutante.x, wp.z - this.mutante.z) <= 0.42) {
            this.mutantPathIdx++;
          } else {
            break;
          }
        }
        const wp = this.mutantPath[Math.min(this.mutantPathIdx, this.mutantPath.length - 1)];
        targetX = wp.x;
        targetZ = wp.z;
        isNavigatingAround = true;
      }

      const sx = targetX - this.mutante.x;
      const sz = targetZ - this.mutante.z;
      const sDist = Math.hypot(sx, sz);
      if (sDist > 0.05) {
        steerDirX = sx;
        steerDirZ = sz;
        this.mutante.x += (sx / sDist) * FASE1_BALANCE.mutanteVelPerseguir * dt;
        this.mutante.z += (sz / sDist) * FASE1_BALANCE.mutanteVelPerseguir * dt;
      }
    }

    if (this.mutant.state !== 'ko') {
      this.mutante.yaw = isNavigatingAround
        ? Math.atan2(steerDirX, steerDirZ)
        : Math.atan2(toPX, toPZ);
      _mutantPos.x = this.mutante.x;
      _mutantPos.z = this.mutante.z;
      resolveArenaBounds(
        _mutantPos,
        FASE1_BALANCE.mutanteRaio,
        this.teatro.halfW,
        this.teatro.stageZ,
        this.teatro.maxZ,
        this.teatro.colliders,
      );
      resolveCirclePair(_playerPos, FASE1_BALANCE.iaraRaio, _mutantPos, FASE1_BALANCE.mutanteRaio, 0.55);
      this.mutante.x = _mutantPos.x;
      this.mutante.z = _mutantPos.z;
    }

    if (mRes.hitPlayer) {
      const hit = applyDamageToPlayer(this.player, FASE1_BALANCE.mutanteDano, this.stats);
      if (hit) {
        this.audio.playPlayerHurt();
        this.input.vibrate(115, 0.8, 0.95);
        this.trauma = Math.max(this.trauma, this.options.tremidaDano ? 0.92 : 0);
        this.hitstopTimer = 0.055;
        this.lightFlashColor = 0xff2b2b;
        this.lightFlashTimer = 0.14;
        if (this.player.vida <= 0) {
          this.input.exitPointerLock();
          this.pendingEndPhase = 'defeat';
          this.endDelayTimer = 0.55;
        }
        this.emitHud(true);
      }
    }

    const moveDist = Math.hypot(this.mutante.x - prevMX, this.mutante.z - prevMZ);
    const instSpeed = dt > 1e-4 ? moveDist / dt : 0;
    this.lastMutantSpeed = mRes.shouldChase
      ? this.lastMutantSpeed * 0.7 + instSpeed * 0.3
      : 0;
    this.mutante.updateVisuals(this.mutant, moveDist, dt, this.elapsed);

    // Batimento cardiaco proporcional a perigo / HP baixo
    this.audio.tickHeartbeat(dt, this.player.vida / this.player.vidaMax, dist < 4.5 && this.mutant.state !== 'ko');

    // Viewmodel da pistola
    const reloadProg = this.player.reloading
      ? 1 - this.player.reloadTimer / FASE1_BALANCE.tempoRecarga
      : 0;
    this.arma.update(
      dt,
      this.player.aiming,
      this.player.reloading,
      reloadProg,
      actualSpeed,
      this.player.atp / this.player.atpMax,
      this.options.balancoCamera,
      this.engine.camera.aspect,
    );

    this.syncCamera(dt);
  }

  private fireWeapon(): void {
    if (!consumeShot(this.player, this.stats)) return;
    this.audio.playShot();
    this.input.vibrate(28, 0.35, 0.45);
    this.arma.triggerFire();
    this.trauma = Math.max(this.trauma, 0.22);
    this.lightFlashColor = 0xffbe66;
    this.lightFlashTimer = 0.075;

    const spread = this.player.aiming ? FASE1_BALANCE.spreadMira : FASE1_BALANCE.spreadQuadril;
    this.performHitscan(FASE1_BALANCE.tiroDano, spread, false);
    this.emitHud(true);
  }

  private castHeal(): void {
    if (!triggerHeal(this.player, this.stats)) return;
    this.audio.playHeal();
    this.input.vibrate(40, 0.25, 0.2);
    this.lightFlashColor = 0x52ffae;
    this.lightFlashTimer = 0.22;
    this.emitHud(true);
  }

  private castEnergy(): void {
    if (!triggerEnergyShot(this.player, this.stats)) return;
    this.audio.playEnergyShot();
    this.input.vibrate(65, 0.6, 0.8);
    this.arma.triggerEnergy();
    this.trauma = Math.max(this.trauma, 0.45);
    this.lightFlashColor = 0x56f0ff;
    this.lightFlashTimer = 0.2;
    this.performHitscan(FASE1_BALANCE.energiaDano, 0.002, true);
    this.emitHud(true);
  }

  private performHitscan(damage: number, spread: number, isEnergy: boolean): void {
    this.syncCamera(0);
    _rayOrigin.copy(this.engine.camera.position);
    this.engine.camera.getWorldDirection(_rayDir);
    if (spread > 0) {
      _rayDir.x += (Math.random() - 0.5) * spread * 2;
      _rayDir.y += (Math.random() - 0.5) * spread * 2;
      _rayDir.z += (Math.random() - 0.5) * spread * 2;
      _rayDir.normalize();
    }

    // Checa obstaculos altos que bloqueiam linha de tiro
    let wallT = 40;
    for (const box of this.teatro.colliders) {
      if (!box.blocksLos) continue;
      const t = intersectRayBoxXZ(
        _rayOrigin.x,
        _rayOrigin.y,
        _rayOrigin.z,
        _rayDir.x,
        _rayDir.y,
        _rayDir.z,
        box,
        wallT,
      );
      if (t >= 0 && t < wallT) wallT = t;
    }

    if (this.mutant.state !== 'ko') {
      this.mutante.getHeadCenter(_headCenter);
      this.mutante.getBodyCenter(_bodyCenter);

      // Esfera da cabeca (hitbox precisa = quase sem ajuda de mira)
      const headT = intersectRaySphere(
        _rayOrigin.x,
        _rayOrigin.y,
        _rayOrigin.z,
        _rayDir.x,
        _rayDir.y,
        _rayDir.z,
        _headCenter.x,
        _headCenter.y,
        _headCenter.z,
        0.3,
      );
      const bodyT = intersectRaySphere(
        _rayOrigin.x,
        _rayOrigin.y,
        _rayOrigin.z,
        _rayDir.x,
        _rayDir.y,
        _rayDir.z,
        _bodyCenter.x,
        _bodyCenter.y,
        _bodyCenter.z,
        0.62,
      );

      const isHead = headT >= 0 && headT < wallT && (bodyT < 0 || headT <= bodyT + 0.15);
      const hitT = isHead ? headT : bodyT >= 0 && bodyT < wallT ? bodyT : -1;

      if (hitT >= 0) {
        const res = applyDamageToMutant(this.mutant, damage, isHead, isEnergy, this.stats);
        this.audio.playHit(isHead || isEnergy);
        this.hitmarkerKind = isEnergy ? 'energy' : isHead ? 'head' : 'body';
        this.hitmarkerTimer = 0.2;
        if (isEnergy || isHead) this.hitstopTimer = 0.045;

        // Recuo leve no mutante ao acertar
        const kb = isEnergy ? 0.85 : isHead ? 0.38 : 0.14;
        this.mutante.x += _rayDir.x * kb;
        this.mutante.z += _rayDir.z * kb;

        if (this.options.particulasENevoa) {
          const hx = _rayOrigin.x + _rayDir.x * hitT;
          const hy = _rayOrigin.y + _rayDir.y * hitT;
          const hz = _rayOrigin.z + _rayDir.z * hitT;
          this.particles.emitBurst(
            hx,
            hy,
            hz,
            isEnergy ? 18 : isHead ? 12 : 7,
            isEnergy ? 0x56f0ff : 0xd92638,
            isEnergy ? 4.8 : 3.2,
            isEnergy ? 1.2 : 0.9,
            7.5,
            0.38,
          );
        }

        if (res.killed) {
          this.hitstopTimer = 0.08;
          this.pendingEndPhase = 'victory';
          this.endDelayTimer = 0.85;
        }
        return;
      }
    }

    // Impacto na parede/pilar
    if (this.options.particulasENevoa && wallT < 39) {
      const wx = _rayOrigin.x + _rayDir.x * wallT;
      const wy = _rayOrigin.y + _rayDir.y * wallT;
      const wz = _rayOrigin.z + _rayDir.z * wallT;
      this.particles.emitBurst(wx, wy, wz, 5, isEnergy ? 0x56f0ff : 0xd8c3a5, 2.4, 0.7, 9.0, 0.3);
    }
  }

  private syncCamera(dt: number): void {
    const targetFov = this.player.aiming
      ? this.options.fov - FASE1_BALANCE.adsFovDelta
      : this.player.sprinting
        ? this.options.fov + 4
        : this.options.fov;

    if (dt > 0) {
      this.currentFov = damp(this.currentFov, targetFov, 14, dt);
    } else {
      this.currentFov = targetFov;
    }
    if (Math.abs(this.engine.camera.fov - this.currentFov) > 0.05) {
      this.engine.camera.fov = this.currentFov;
      this.engine.camera.updateProjectionMatrix();
    }

    const bobY = this.options.balancoCamera ? Math.sin(this.bobTime) * 0.032 : 0;
    const shake = this.options.tremidaDano ? this.trauma * this.trauma : 0;
    const sX = (Math.random() * 2 - 1) * shake * 0.055;
    const sY = (Math.random() * 2 - 1) * shake * 0.055;

    this.engine.camera.position.set(
      _playerPos.x + sX,
      FASE1_BALANCE.iaraAlturaOlhos + bobY + sY,
      _playerPos.z,
    );
    this.engine.camera.rotation.set(this.pitch + sY * 0.6, this.yaw + sX * 0.6, 0, 'YXZ');

    // Unica luz dinamica segue a lanterna tatica de Iara e pisca no tiro/poder
    this.engine.dynamicLight.position.set(
      _playerPos.x - Math.sin(this.yaw) * 0.8,
      1.7,
      _playerPos.z - Math.cos(this.yaw) * 0.8,
    );
    if (this.lightFlashTimer > 0) {
      this.engine.dynamicLight.color.setHex(this.lightFlashColor);
      this.engine.dynamicLight.intensity = 9.5;
    } else {
      this.engine.dynamicLight.color.setHex(COLOR_GRADE.flashlightHex);
      this.engine.dynamicLight.intensity = COLOR_GRADE.flashlightIntensity;
    }
  }

  private updateMutantPath(force: boolean): void {
    const res = findPath(
      this.navGrid,
      this.mutante.x,
      this.mutante.z,
      _playerPos.x,
      _playerPos.z,
    );
    this.mutantPath = res.waypoints;
    this.mutantPathIdx = 0;
    this.lastGoalX = _playerPos.x;
    this.lastGoalZ = _playerPos.z;
    this.repathTimer = force ? 0.22 : 0.22;
  }

  private findNearbyPickup(): boolean {
    for (const pk of this.teatro.pickups) {
      if (!pk.active) continue;
      if (Math.hypot(_playerPos.x - pk.x, _playerPos.z - pk.z) <= 2.5) return true;
    }
    return false;
  }

  private emitHud(force: boolean): void {
    if (!force && !this.running) return;
    const reloadProgress = this.player.reloading
      ? clamp(1 - this.player.reloadTimer / FASE1_BALANCE.tempoRecarga, 0, 1)
      : 0;
    const canInteract = this.phase === 'playing' && this.findNearbyPickup();
    this.onHudUpdate({
      phase: this.phase,
      vida: Math.round(this.player.vida),
      vidaMax: this.player.vidaMax,
      atp: Math.round(this.player.atp),
      atpMax: this.player.atpMax,
      municao: this.player.municao,
      penteMax: this.player.penteMax,
      reserva: this.player.reserva,
      reloading: this.player.reloading,
      reloadProgress,
      aiming: this.player.aiming,
      sprinting: this.player.sprinting,
      dodging: this.player.dodgeTimer > 0,
      hurtFlash: this.player.hurtFlash,
      healCooldown: this.player.healCooldown,
      energyCooldown: this.player.energyCooldown,
      dodgeCooldown: this.player.dodgeCooldown,
      monstroVida: Math.round(this.mutant.vida),
      monstroVidaMax: this.mutant.vidaMax,
      monstroEstado: this.mutant.state,
      monstroDist: Math.hypot(_playerPos.x - this.mutante.x, _playerPos.z - this.mutante.z),
      hitmarkerKind: this.hitmarkerKind,
      ammoNotice: this.ammoNoticeTimer > 0 ? this.ammoNotice : '',
      activeDevice: this.input.getActiveDevice(),
      connectedGamepad: this.input.getConnectedGamepad(),
      pointerLocked: this.input.isPointerLocked(),
      canInteract,
      interactLabel: canInteract ? '+6 munição' : '',
      stats: { ...this.stats },
      bestTime: this.bestTime,
      fps: Math.round(this.smoothedFps),
      drawCalls: this.engine.renderer.info.render.calls,
      triangulos: this.engine.renderer.info.render.triangles,
    });
  }

  dispose(): void {
    this.running = false;
    this.resizeObserver.disconnect();
    this.input.dispose();
    this.audio.dispose();
    this.particles.dispose();
    this.arma.dispose();
    this.mutante.dispose();
    this.teatro.dispose();
    this.engine.dispose();
  }
}
