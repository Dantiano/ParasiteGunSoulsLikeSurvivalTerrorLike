/**
 * Save versionado e seguro da campanha (puro, aceita StorageLike para testes Node e localStorage).
 * Tolera JSON corrompido ou versao antiga sem quebrar o jogo.
 */
import { createInitialEconomyState, type EconomyState } from './economia';
import { createInitialStoryFlags, type StoryFlags } from './historia';

export const SAVE_STORAGE_KEY = 'mito_eve_save_v1';
export const SAVE_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CampaignSave {
  version: number;
  floor: number;
  seed: number;
  hp: number;
  reserveAmmo: number;
  economy: EconomyState;
  story: StoryFlags;
  updatedAtIso: string;
}

export function createNewCampaignSave(seed = 2026): CampaignSave {
  return {
    version: SAVE_VERSION,
    floor: 1,
    seed: seed >>> 0,
    hp: 100,
    reserveAmmo: 24,
    economy: createInitialEconomyState(0),
    story: createInitialStoryFlags(),
    updatedAtIso: new Date().toISOString(),
  };
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function serializeSave(save: CampaignSave): string {
  return JSON.stringify({ ...save, version: SAVE_VERSION });
}

export function deserializeSave(raw: string | null): CampaignSave | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<CampaignSave>;
    if (!p || typeof p !== 'object' || p.version !== SAVE_VERSION) return null;
    if (typeof p.floor !== 'number' || !Number.isFinite(p.floor)) return null;
    const floor = Math.max(1, Math.min(10, Math.round(p.floor)));
    const seed = typeof p.seed === 'number' && Number.isFinite(p.seed) ? p.seed >>> 0 : 2026;
    const hp = typeof p.hp === 'number' && Number.isFinite(p.hp) ? Math.max(1, Math.min(200, p.hp)) : 100;
    const reserveAmmo =
      typeof p.reserveAmmo === 'number' && Number.isFinite(p.reserveAmmo)
        ? Math.max(0, Math.min(240, Math.floor(p.reserveAmmo)))
        : 24;

    const econ = p.economy ?? createInitialEconomyState(0);
    const ranks = econ.ranks ?? createInitialEconomyState(0).ranks;
    const story = p.story ?? createInitialStoryFlags();

    return {
      version: SAVE_VERSION,
      floor,
      seed,
      hp,
      reserveAmmo,
      economy: {
        dna: Math.max(0, Math.floor(Number(econ.dna) || 0)),
        ranks: {
          pistola_dano: Math.max(0, Math.min(5, Math.floor(Number(ranks.pistola_dano) || 0))),
          pistola_pente: Math.max(0, Math.min(3, Math.floor(Number(ranks.pistola_pente) || 0))),
          iara_vida: Math.max(0, Math.min(4, Math.floor(Number(ranks.iara_vida) || 0))),
          atp_regen: Math.max(0, Math.min(4, Math.floor(Number(ranks.atp_regen) || 0))),
        },
        bonusReserveAmmo: Math.max(0, Math.floor(Number(econ.bonusReserveAmmo) || 0)),
      },
      story: {
        caioWindowsRespected: Math.max(0, Math.min(4, Math.floor(Number(story.caioWindowsRespected) || 0))),
        violouJanelaCaio: Boolean(story.violouJanelaCaio),
        derrotouNucleo: Boolean(story.derrotouNucleo),
        sobreviveu: story.sobreviveu !== false,
      },
      updatedAtIso: typeof p.updatedAtIso === 'string' ? p.updatedAtIso : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeCampaignSave(save: CampaignSave, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_STORAGE_KEY, serializeSave(save));
    return true;
  } catch {
    return false;
  }
}

export function readCampaignSave(storage: StorageLike | null = defaultStorage()): CampaignSave | null {
  if (!storage) return null;
  try {
    return deserializeSave(storage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearCampaignSave(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore
  }
}
