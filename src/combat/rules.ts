/**
 * Regras puras do combate em tempo real da Fase 1 (sem dependencia de Three.js/DOM).
 * Testaveis diretamente com node:test.
 */

import { FASE1_BALANCE } from '../core/config';
import { clamp } from '../core/math';

export type MutantState = 'chase' | 'windup' | 'active' | 'recover' | 'stagger' | 'ko';

export interface PlayerSim {
  vida: number;
  vidaMax: number;
  atp: number;
  atpMax: number;
  atpRegenTimer: number;
  municao: number;
  penteMax: number;
  reserva: number;
  reloading: boolean;
  reloadTimer: number;
  fireCooldown: number;
  dodgeTimer: number;
  dodgeCooldown: number;
  dodgeDirX: number;
  dodgeDirZ: number;
  iFrameTimer: number;
  healCooldown: number;
  energyCooldown: number;
  sprinting: boolean;
  aiming: boolean;
  hurtFlash: number;
}

export interface MutantSim {
  vida: number;
  vidaMax: number;
  state: MutantState;
  stateTimer: number;
  attackHitDone: boolean;
  hitFlash: number;
}

export interface RunStats {
  elapsedSec: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  damageTaken: number;
  dodges: number;
  energyUses: number;
  healUses: number;
}

export function createPlayerSim(): PlayerSim {
  return {
    vida: FASE1_BALANCE.iaraVidaMax,
    vidaMax: FASE1_BALANCE.iaraVidaMax,
    atp: FASE1_BALANCE.atpMax,
    atpMax: FASE1_BALANCE.atpMax,
    atpRegenTimer: 0,
    municao: FASE1_BALANCE.penteMax,
    penteMax: FASE1_BALANCE.penteMax,
    reserva: FASE1_BALANCE.reservaInicial,
    reloading: false,
    reloadTimer: 0,
    fireCooldown: 0,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: 0,
    dodgeDirZ: 1,
    iFrameTimer: 0,
    healCooldown: 0,
    energyCooldown: 0,
    sprinting: false,
    aiming: false,
    hurtFlash: 0,
  };
}

export function createMutantSim(): MutantSim {
  return {
    vida: FASE1_BALANCE.mutanteVidaMax,
    vidaMax: FASE1_BALANCE.mutanteVidaMax,
    state: 'chase',
    stateTimer: 0,
    attackHitDone: false,
    hitFlash: 0,
  };
}

export function createRunStats(): RunStats {
  return {
    elapsedSec: 0,
    shotsFired: 0,
    shotsHit: 0,
    headshots: 0,
    damageTaken: 0,
    dodges: 0,
    energyUses: 0,
    healUses: 0,
  };
}

export function tickPlayerTimers(p: PlayerSim, dt: number): boolean {
  p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
  p.iFrameTimer = Math.max(0, p.iFrameTimer - dt);
  p.healCooldown = Math.max(0, p.healCooldown - dt);
  p.energyCooldown = Math.max(0, p.energyCooldown - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);

  if (p.dodgeTimer > 0) {
    p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
  }

  let finishedReload = false;
  if (p.reloading) {
    p.reloadTimer -= dt;
    if (p.reloadTimer <= 0) {
      finishReload(p);
      finishedReload = true;
    }
  }

  if (p.sprinting) {
    p.atp = Math.max(0, p.atp - FASE1_BALANCE.custoCorrerAtpPorSeg * dt);
    p.atpRegenTimer = FASE1_BALANCE.atpRegenDelay;
    if (p.atp <= 0.1) {
      p.sprinting = false;
    }
  } else {
    let regenDt = dt;
    if (p.atpRegenTimer > 0) {
      const used = Math.min(p.atpRegenTimer, regenDt);
      p.atpRegenTimer -= used;
      regenDt -= used;
    }
    if (regenDt > 0 && p.atp < p.atpMax) {
      p.atp = Math.min(p.atpMax, p.atp + FASE1_BALANCE.atpRegenPorSeg * regenDt);
    }
  }

  return finishedReload;
}

export function canFire(p: PlayerSim): boolean {
  return p.vida > 0 && p.fireCooldown <= 0 && !p.reloading && p.dodgeTimer <= 0 && p.municao > 0;
}

export function consumeShot(p: PlayerSim, stats: RunStats): boolean {
  if (!canFire(p)) return false;
  p.municao -= 1;
  p.fireCooldown = FASE1_BALANCE.cadenciaTiro;
  stats.shotsFired += 1;
  return true;
}

export function startReload(p: PlayerSim): boolean {
  if (p.vida <= 0 || p.reloading || p.municao >= p.penteMax || p.reserva <= 0) return false;
  p.reloading = true;
  p.reloadTimer = FASE1_BALANCE.tempoRecarga;
  p.sprinting = false;
  return true;
}

export function cancelReload(p: PlayerSim): void {
  p.reloading = false;
  p.reloadTimer = 0;
}

export function finishReload(p: PlayerSim): number {
  const needed = p.penteMax - p.municao;
  const loaded = Math.min(needed, p.reserva);
  p.municao += loaded;
  p.reserva -= loaded;
  p.reloading = false;
  p.reloadTimer = 0;
  return loaded;
}

export function triggerDodge(
  p: PlayerSim,
  dirX: number,
  dirZ: number,
  stats: RunStats,
): boolean {
  if (
    p.vida <= 0 ||
    p.dodgeTimer > 0 ||
    p.dodgeCooldown > 0 ||
    p.atp < FASE1_BALANCE.esquivaCustoAtp
  ) {
    return false;
  }
  const len = Math.hypot(dirX, dirZ);
  p.dodgeDirX = len > 1e-4 ? dirX / len : 0;
  p.dodgeDirZ = len > 1e-4 ? dirZ / len : 1;
  p.atp = Math.max(0, p.atp - FASE1_BALANCE.esquivaCustoAtp);
  p.atpRegenTimer = FASE1_BALANCE.atpRegenDelay;
  p.dodgeTimer = FASE1_BALANCE.esquivaDuracao;
  p.dodgeCooldown = FASE1_BALANCE.esquivaCooldown;
  p.iFrameTimer = FASE1_BALANCE.esquivaIFrames;
  p.sprinting = false;
  if (p.reloading) cancelReload(p);
  stats.dodges += 1;
  return true;
}

export function triggerHeal(p: PlayerSim, stats: RunStats): boolean {
  if (
    p.vida <= 0 ||
    p.vida >= p.vidaMax ||
    p.healCooldown > 0 ||
    p.atp < FASE1_BALANCE.curaCustoAtp
  ) {
    return false;
  }
  p.atp = Math.max(0, p.atp - FASE1_BALANCE.curaCustoAtp);
  p.atpRegenTimer = FASE1_BALANCE.atpRegenDelay;
  p.vida = Math.min(p.vidaMax, p.vida + FASE1_BALANCE.curaVida);
  p.healCooldown = FASE1_BALANCE.curaCooldown;
  stats.healUses += 1;
  return true;
}

export function triggerEnergyShot(p: PlayerSim, stats: RunStats): boolean {
  if (
    p.vida <= 0 ||
    p.energyCooldown > 0 ||
    p.atp < FASE1_BALANCE.energiaCustoAtp ||
    p.dodgeTimer > 0
  ) {
    return false;
  }
  p.atp = Math.max(0, p.atp - FASE1_BALANCE.energiaCustoAtp);
  p.atpRegenTimer = FASE1_BALANCE.atpRegenDelay;
  p.energyCooldown = FASE1_BALANCE.energiaCooldown;
  p.fireCooldown = Math.max(p.fireCooldown, 0.35);
  if (p.reloading) cancelReload(p);
  stats.shotsFired += 1;
  stats.energyUses += 1;
  return true;
}

export function applyDamageToPlayer(p: PlayerSim, amount: number, stats: RunStats): boolean {
  if (p.vida <= 0 || p.iFrameTimer > 0) return false;
  const dmg = Math.round(clamp(amount, 0, p.vidaMax));
  p.vida = Math.max(0, p.vida - dmg);
  p.hurtFlash = 0.38;
  stats.damageTaken += dmg;
  return true;
}

export function applyDamageToMutant(
  m: MutantSim,
  baseDamage: number,
  isHeadshot: boolean,
  isEnergy: boolean,
  stats: RunStats,
): { dealt: number; killed: boolean } {
  if (m.state === 'ko' || m.vida <= 0) return { dealt: 0, killed: false };
  const dealt = Math.round(isHeadshot ? baseDamage * FASE1_BALANCE.tiroMultHeadshot : baseDamage);
  m.vida = Math.max(0, m.vida - dealt);
  m.hitFlash = isEnergy ? 0.14 : 0.08;
  stats.shotsHit += 1;
  if (isHeadshot) stats.headshots += 1;

  if (m.vida <= 0) {
    m.state = 'ko';
    m.stateTimer = FASE1_BALANCE.mutanteKoDuracao;
    return { dealt, killed: true };
  }

  // Headshot ou Disparo de Energia interrompem o mutante (recompensa risco!)
  if ((isEnergy || isHeadshot) && m.state !== 'stagger') {
    m.state = 'stagger';
    m.stateTimer = isEnergy ? FASE1_BALANCE.mutanteStagger * 1.45 : FASE1_BALANCE.mutanteStagger;
    m.attackHitDone = false;
  }

  return { dealt, killed: false };
}

export interface MutantTickResult {
  startedWindup: boolean;
  hitPlayer: boolean;
  shouldChase: boolean;
  koFinished: boolean;
}

export function tickMutantState(m: MutantSim, dt: number, distToPlayer: number): MutantTickResult {
  const result: MutantTickResult = {
    startedWindup: false,
    hitPlayer: false,
    shouldChase: false,
    koFinished: false,
  };

  m.hitFlash = Math.max(0, m.hitFlash - dt);

  switch (m.state) {
    case 'chase': {
      if (distToPlayer <= FASE1_BALANCE.mutanteAlcanceAtaque) {
        m.state = 'windup';
        m.stateTimer = FASE1_BALANCE.mutanteTelegraph;
        m.attackHitDone = false;
        result.startedWindup = true;
      } else {
        result.shouldChase = true;
      }
      break;
    }
    case 'windup': {
      m.stateTimer -= dt;
      if (m.stateTimer <= 0) {
        m.state = 'active';
        m.stateTimer = FASE1_BALANCE.mutanteAtivo;
      }
      break;
    }
    case 'active': {
      m.stateTimer -= dt;
      if (!m.attackHitDone && distToPlayer <= FASE1_BALANCE.mutanteAlcanceAcerto) {
        m.attackHitDone = true;
        result.hitPlayer = true;
      }
      if (m.stateTimer <= 0) {
        m.state = 'recover';
        m.stateTimer = FASE1_BALANCE.mutanteRecuperacao;
      }
      break;
    }
    case 'recover':
    case 'stagger': {
      m.stateTimer -= dt;
      if (m.stateTimer <= 0) {
        m.state = 'chase';
      }
      break;
    }
    case 'ko': {
      if (m.stateTimer > 0) {
        m.stateTimer = Math.max(0, m.stateTimer - dt);
        if (m.stateTimer === 0) result.koFinished = true;
      }
      break;
    }
  }

  return result;
}
