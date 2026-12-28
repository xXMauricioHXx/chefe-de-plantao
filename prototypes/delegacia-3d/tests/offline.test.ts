// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { itemsAtLevels } from '../src/config/roomItems.ts';
import { CELL_IDS, OFFLINE, offlineCapHours, offlineRate, RECEPTION_MAX } from '../src/config/economy.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { advanceFrame, useNpcStore } from '../src/store/npcStore.ts';
import { incomePerMinute, isCapped, useOfflineStore } from '../src/store/offlineStore.ts';
import { applySave, SAVE_KEY, snapshot, startPersistence } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const HOUR = 3_600_000;
const NOW = 1_800_000_000_000;
const game = () => useGameStore.getState();
const offline = () => useOfflineStore.getState();
const pending = () => { const { money, ms } = offline(); return { money, ms }; };
const storageWith = (text?: string) => {
  const items = new Map(text ? [[SAVE_KEY, text]] : []);
  return { items, getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => { items.set(k, v); }, removeItem: (k: string) => { items.delete(k); } };
};
const saveAt = (savedAt: unknown) => JSON.stringify({ ...snapshot(), savedAt });

beforeEach(() => applySave(null));

test('a renda estimada acompanha a que a simulação dá, do começo ao fim do jogo', () => {
  for (const [stage, reception, booking, beds] of [[0, 1, 1, 1], [1, 4, 5, 1], [3, 7, 7, 1], [3, 10, 10, 2], [3, 30, 30, 3]] as const) {
    applySave(null);
    useMapStore.getState().unlockStage(stage);
    useGameStore.setState({ receptionLevel: reception, bookingLevel: booking, roomItems: itemsAtLevels(reception, booking), beds: Object.fromEntries(CELL_IDS.map((id) => [id, beds])) });
    const tick = (minutes: number) => { for (let i = 0; i < minutes * 60 * 20; i++) useNpcStore.getState().tick(1 / 20, () => 0.4); };
    tick(2);
    const { earned } = game();
    tick(8);
    const ratio = incomePerMinute() / ((game().earned - earned) / 8);
    assert.ok(ratio > 0.8 && ratio < 1.2, `Recepção ${reception}, Fichamento ${booking}: ${ratio.toFixed(2)}`);
  }
});

test('aparelho lento rende o mesmo por minuto; aba parada não vira um salto', () => {
  const earnedAt = (fps: number) => {
    applySave(null);
    for (let i = 0; i < 10 * 60 * fps; i++) advanceFrame(1 / fps, () => 0.4);
    return game().earned;
  };
  const smooth = earnedAt(30);
  for (const fps of [5, 2]) assert.ok(Math.abs(earnedAt(fps) / smooth - 1) < 0.05, `${fps} quadros por segundo`);
  applySave(null);
  advanceFrame(3600, () => 0.4);
  assert.equal(game().earned, 0);
});

test('rende uma parte, até o limite; ausência curta ou relógio atrasado não rendem', () => {
  for (const ms of [0, -HOUR, NaN, OFFLINE.minMinutes * 60_000 - 1]) offline().addAway(ms);
  assert.deepEqual(pending(), { money: 0, ms: 0 });
  offline().addAway(HOUR);
  const hour = offline().money;
  assert.equal(hour, Math.floor(incomePerMinute() * 60 * offlineRate(1)));
  offline().addAway(100 * HOUR);
  assert.equal(offline().ms, offlineCapHours(1) * HOUR);
  assert.ok(isCapped(offline()));
  assert.ok(Math.abs(offline().money - hour * offlineCapHours(1)) <= offlineCapHours(1));
  const { money } = offline();
  offline().addAway(HOUR);
  assert.equal(offline().money, money, 'teto vale até coletar');
});

test('coletar paga uma vez, conta como arrecadação e libera novo período', () => {
  const before = game().money;
  offline().addAway(HOUR);
  const { money } = offline();
  offline().collect();
  offline().collect();
  assert.deepEqual([game().money - before, game().earned, pending()], [money, money, { money: 0, ms: 0 }]);
  offline().addAway(HOUR);
  assert.equal(offline().money, money);
});

test('ao abrir, conta desde a última gravação; sem coletar, recarregar não perde nem repete', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW });
  const storage = storageWith(saveAt(NOW - 2 * HOUR));
  let stop = startPersistence(storage);
  const first = pending();
  assert.equal(first.ms, 2 * HOUR);
  useGameStore.getState().credit({ gems: 1 });
  t.mock.timers.tick(1000);
  stop();
  const saved = parseSave(storage.items.get(SAVE_KEY)!)!;
  assert.deepEqual([saved.offline, saved.savedAt], [first, NOW + 1000]);
  applySave(null);
  stop = startPersistence(storage);
  assert.deepEqual(pending(), first);
  stop();
});

test('save sem hora, com hora do futuro ou com ganho inválido abre sem prêmio', () => {
  for (const savedAt of [undefined, 'ontem', -5, Date.now() + HOUR]) {
    startPersistence(storageWith(saveAt(savedAt)))();
    assert.deepEqual(pending(), { money: 0, ms: 0 }, String(savedAt));
  }
  assert.equal(parseSave(JSON.stringify({ ...snapshot(), offline: { money: -1, ms: 0 } }))!.offline, undefined);
});

test('aba escondida conta como ausência a partir de quando sumiu', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW });
  let listener = () => {};
  const page = { visibilityState: 'visible', addEventListener: (_: string, f: () => void) => { listener = f; }, removeEventListener: () => {} };
  Object.assign(globalThis, { document: page });
  try {
    const storage = storageWith();
    const stop = startPersistence(storage);
    page.visibilityState = 'hidden';
    listener();
    t.mock.timers.tick(HOUR);
    // Uma patrulha termina com a aba escondida e grava: a hora salva continua sendo a da saída.
    game().credit({ orderPoints: 5 });
    t.mock.timers.tick(1000);
    assert.equal(parseSave(storage.items.get(SAVE_KEY)!)!.savedAt, NOW);
    page.visibilityState = 'visible';
    listener();
    assert.equal(offline().ms, HOUR + 1000);
    assert.deepEqual(parseSave(storage.items.get(SAVE_KEY)!)!.offline, pending());
    stop();
  } finally {
    Reflect.deleteProperty(globalThis, 'document');
  }
});

test('a parte que rende fechado vai de 20% a 30% com a Recepção, sem nunca cair', () => {
  const rates = Array.from({ length: RECEPTION_MAX }, (_, i) => offlineRate(i + 1));
  assert.deepEqual([rates[0], rates.at(-1)], [0.2, 0.3]);
  assert.ok(rates.every((r, i) => i === 0 || r > rates[i - 1]));
});

test('o limite de horas começa em 2, cresce com a Recepção e para em 8', () => {
  assert.deepEqual([1, 2, 7, 12, 13, 50].map(offlineCapHours), [2, 2.5, 5, 7.5, 8, 8]);
  offline().addAway(100 * HOUR);
  const { money } = offline();
  useGameStore.setState({ receptionLevel: 13 });
  assert.equal(isCapped(offline()), false);
  offline().addAway(100 * HOUR);
  assert.equal(offline().ms, 8 * HOUR);
  assert.ok(offline().money > money);
});

test('ganho de antes do limite novo não é tirado, e nada mais entra até coletar', () => {
  offline().resetOffline({ money: 5000, ms: 7 * HOUR });
  offline().addAway(3 * HOUR);
  assert.deepEqual(pending(), { money: 5000, ms: 7 * HOUR });
});
