import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canPurchaseUpgrade,
  createInitialEconomyState,
  getWeaponDamageMultiplier,
  purchaseUpgrade,
  type UpgradeId,
} from './economia';
import {
  clearCampaignSave,
  createNewCampaignSave,
  readCampaignSave,
  type StorageLike,
  writeCampaignSave,
} from './save';

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('economia bloqueia compra sem DNA, item invalido e rank acima do limite', () => {
  let state = createInitialEconomyState(30);
  assert.equal(canPurchaseUpgrade(state, 'pistola_dano'), false);
  const noMoney = purchaseUpgrade(state, 'pistola_dano');
  assert.equal(noMoney.ok, false);
  assert.equal(noMoney.reason, 'insufficient_dna');
  assert.equal(noMoney.state.dna, 30);

  const badItem = purchaseUpgrade(state, 'inexistente' as UpgradeId);
  assert.equal(badItem.ok, false);
  assert.equal(badItem.reason, 'invalid_item');

  state = createInitialEconomyState(1000);
  for (let i = 0; i < 5; i++) {
    const r = purchaseUpgrade(state, 'pistola_dano');
    assert.equal(r.ok, true);
    state = r.state;
  }
  assert.equal(state.ranks.pistola_dano, 5);
  assert.equal(getWeaponDamageMultiplier(state), 1.75);

  const over = purchaseUpgrade(state, 'pistola_dano');
  assert.equal(over.ok, false);
  assert.equal(over.reason, 'max_rank');
});

test('save persiste e restaura estado completo entre reloads e ignora JSON corrompido', () => {
  const storage = makeMemoryStorage();
  const save = createNewCampaignSave(777);
  save.floor = 4;
  save.hp = 72;
  save.economy.dna = 120;
  save.economy.ranks.pistola_dano = 2;
  save.story.caioWindowsRespected = 2;

  assert.equal(writeCampaignSave(save, storage), true);
  const loaded = readCampaignSave(storage);
  assert.ok(loaded);
  assert.equal(loaded.floor, 4);
  assert.equal(loaded.seed, 777);
  assert.equal(loaded.hp, 72);
  assert.equal(loaded.economy.dna, 120);
  assert.equal(loaded.economy.ranks.pistola_dano, 2);
  assert.equal(loaded.story.caioWindowsRespected, 2);

  storage.setItem('mito_eve_save_v1', '{broken-json');
  assert.equal(readCampaignSave(storage), null);

  clearCampaignSave(storage);
  assert.equal(readCampaignSave(storage), null);
});
