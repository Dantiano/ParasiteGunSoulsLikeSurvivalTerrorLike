/**
 * Economia pura de DNA / melhorias entre andares (sem React/Three.js).
 * Impede saldo negativo, item inexistente ou compra acima do nivel maximo.
 */

export type UpgradeId = 'pistola_dano' | 'pistola_pente' | 'iara_vida' | 'atp_regen' | 'municao_caixa';

export interface UpgradeSpec {
  readonly id: UpgradeId;
  readonly label: string;
  readonly maxRank: number;
  readonly baseCost: number;
  readonly stepCost: number;
}

export interface EconomyState {
  dna: number;
  ranks: Record<Exclude<UpgradeId, 'municao_caixa'>, number>;
  bonusReserveAmmo: number;
}

export const UPGRADE_CATALOG: Readonly<Record<UpgradeId, UpgradeSpec>> = {
  pistola_dano: {
    id: 'pistola_dano',
    label: 'Cano Reforçado (+15% dano)',
    maxRank: 5,
    baseCost: 35,
    stepCost: 25,
  },
  pistola_pente: {
    id: 'pistola_pente',
    label: 'Carregador Estendido (+2 balas)',
    maxRank: 3,
    baseCost: 30,
    stepCost: 25,
  },
  iara_vida: {
    id: 'iara_vida',
    label: 'Resistência (+20 HP máx.)',
    maxRank: 4,
    baseCost: 35,
    stepCost: 25,
  },
  atp_regen: {
    id: 'atp_regen',
    label: 'Mitocôndria Estável (+2 ATP/s)',
    maxRank: 4,
    baseCost: 40,
    stepCost: 30,
  },
  municao_caixa: {
    id: 'municao_caixa',
    label: 'Caixa de Munição 9mm (+6)',
    maxRank: 99,
    baseCost: 20,
    stepCost: 0,
  },
};

export function createInitialEconomyState(startingDna = 0): EconomyState {
  return {
    dna: Math.max(0, Math.floor(startingDna)),
    ranks: {
      pistola_dano: 0,
      pistola_pente: 0,
      iara_vida: 0,
      atp_regen: 0,
    },
    bonusReserveAmmo: 0,
  };
}

export function getUpgradeCost(state: EconomyState, id: UpgradeId): number | null {
  const spec = UPGRADE_CATALOG[id];
  if (!spec) return null;
  if (id === 'municao_caixa') return spec.baseCost;
  const currentRank = state.ranks[id];
  if (currentRank >= spec.maxRank) return null;
  return spec.baseCost + currentRank * spec.stepCost;
}

export function canPurchaseUpgrade(state: EconomyState, id: UpgradeId): boolean {
  const cost = getUpgradeCost(state, id);
  return cost !== null && state.dna >= cost;
}

export interface PurchaseResult {
  ok: boolean;
  reason?: 'invalid_item' | 'max_rank' | 'insufficient_dna';
  cost: number;
  state: EconomyState;
}

/** Aplica compra de forma imutavel e valida todas as pre-condicoes. */
export function purchaseUpgrade(state: EconomyState, id: UpgradeId): PurchaseResult {
  const spec = UPGRADE_CATALOG[id];
  if (!spec) {
    return { ok: false, reason: 'invalid_item', cost: 0, state };
  }
  const cost = getUpgradeCost(state, id);
  if (cost === null) {
    return { ok: false, reason: 'max_rank', cost: 0, state };
  }
  if (state.dna < cost) {
    return { ok: false, reason: 'insufficient_dna', cost, state };
  }

  if (id === 'municao_caixa') {
    return {
      ok: true,
      cost,
      state: {
        ...state,
        dna: state.dna - cost,
        ranks: { ...state.ranks },
        bonusReserveAmmo: state.bonusReserveAmmo + 6,
      },
    };
  }

  return {
    ok: true,
    cost,
    state: {
      ...state,
      dna: state.dna - cost,
      ranks: {
        ...state.ranks,
        [id]: state.ranks[id] + 1,
      },
    },
  };
}

/** Multiplicador efetivo de dano de arma (teto seguro de 1.75x). */
export function getWeaponDamageMultiplier(state: EconomyState): number {
  const rank = Math.max(0, Math.min(UPGRADE_CATALOG.pistola_dano.maxRank, state.ranks.pistola_dano));
  return Number((1 + rank * 0.15).toFixed(2));
}
