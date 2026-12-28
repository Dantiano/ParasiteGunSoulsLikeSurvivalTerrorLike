import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANDAR_TEXTO,
  createInitialStoryFlags,
  getFloorText,
  recordCaioWindow,
  resolveEnding,
} from './historia';

test('ANDAR_TEXTO cobre todos os 10 andares com 4 janelas do Caio', () => {
  let windows = 0;
  for (let f = 1; f <= 10; f++) {
    const t = getFloorText(f);
    assert.equal(t.floor, f);
    assert.ok(t.title.length > 0 && t.line.length > 0);
    if (ANDAR_TEXTO[f].hasCaioWindow) windows++;
  }
  assert.equal(windows, 4);
});

test('respeitar todas as 4 janelas do Caio e derrotar o Nucleo resulta em caio_salvo', () => {
  const flags = createInitialStoryFlags();
  for (let i = 0; i < 4; i++) recordCaioWindow(flags, true);
  flags.derrotouNucleo = true;
  assert.equal(resolveEnding(flags).id, 'caio_salvo');
});

test('violar 1 unica janela do Caio bloqueia caio_salvo e gera vitoria', () => {
  const flags = createInitialStoryFlags();
  recordCaioWindow(flags, true);
  recordCaioWindow(flags, false);
  recordCaioWindow(flags, true);
  recordCaioWindow(flags, true);
  flags.derrotouNucleo = true;
  assert.equal(flags.violouJanelaCaio, true);
  assert.equal(resolveEnding(flags).id, 'vitoria');
});

test('morte leva a queda e fuga sem derrotar Nucleo leva a sobrevivencia', () => {
  const dead = createInitialStoryFlags();
  dead.sobreviveu = false;
  assert.equal(resolveEnding(dead).id, 'queda');

  const escaped = createInitialStoryFlags();
  escaped.derrotouNucleo = false;
  escaped.sobreviveu = true;
  assert.equal(resolveEnding(escaped).id, 'sobrevivencia');
});
