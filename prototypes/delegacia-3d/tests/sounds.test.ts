// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { MUSIC, SOUND_IDS, SOUNDS } from '../src/config/sounds.ts';
import { WANTED } from '../src/config/wanted.ts';
import { useCaseStore } from '../src/store/caseStore.ts';
import { useDispatchStore, type Call } from '../src/store/dispatchStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { useNoticeStore } from '../src/store/noticeStore.ts';
import { useOfflineStore } from '../src/store/offlineStore.ts';
import { useRewardStore } from '../src/store/rewardStore.ts';
import { useSoundStore } from '../src/store/soundStore.ts';
import { useWantedStore } from '../src/store/wantedStore.ts';
import { applySave } from '../src/systems/persistence.ts';
import { hearing, soundFor } from '../src/systems/soundEvents.ts';

const NOW = 1_800_000_000_000;
beforeEach(() => applySave(null));

/** O som que `action` causa. */
const after = (action: () => void, acted = false, extra: Parameters<typeof soundFor>[3] = []) => {
  const before = hearing();
  action();
  return soundFor(before, hearing(), acted, extra);
};
const call = (id: string, status: Call['status'] = 'open'): Call => ({ id, type: 'phone_scam', status, endsAt: NOW, vehicleId: null, officerIds: [] });
const reward = (icon: string) => useRewardStore.getState().showReward({ icon, title: '', subtitle: '', items: [], notes: '' });

test('todo som tem os seus arquivos, com volume entre 0 e 1', () => {
  for (const id of SOUND_IDS) for (const { file, volume, at } of SOUNDS[id]) {
    assert.ok(existsSync(new URL(`../src/assets/sounds/${file}.wav`, import.meta.url)), `${id}: ${file}`);
    assert.ok(volume > 0 && volume <= 1 && at >= 0, id);
  }
  assert.ok(existsSync(new URL(`../src/assets/music/${MUSIC.file}.mp3`, import.meta.url)));
  assert.ok(MUSIC.volume > 0 && MUSIC.volume <= 1 && MUSIC.length > 0 && MUSIC.gap >= 0 && MUSIC.fadeIn < MUSIC.length);
});

test('comprar soa só quando o jogador tocou; a renda que entra não faz barulho', () => {
  useGameStore.setState({ money: 1000 });
  assert.equal(after(() => useGameStore.setState({ money: 400 }), true, ['tap']), 'buy');
  assert.equal(after(() => useGameStore.setState({ money: 300 })), null);
  assert.equal(after(() => useGameStore.getState().credit({ money: 50 })), null);
  assert.equal(after(() => {}, true, ['tap']), 'tap');
  assert.equal(after(() => {}, true, ['tap', 'open']), 'open');
  assert.equal(after(() => {}, true, ['mouse', 'open']), 'mouse', 'ajuda aberta pelo computador');
});

test('o telefone toca uma vez por chamado ou caso; despachar toca a sirene, também na patrulha', () => {
  assert.equal(after(() => useDispatchStore.setState({ calls: [call('a')] })), 'phone');
  assert.equal(after(() => {}), null);
  assert.equal(after(() => useDispatchStore.setState({ calls: [call('a', 'active')] }), true, ['tap']), 'siren');
  const patrol = { id: 'patrol_1', vehicleId: 'vehicle_1', officerIds: ['ana_prado'], endsAt: NOW, cycles: 0 };
  assert.equal(after(() => useDispatchStore.setState({ patrols: [patrol] })), 'siren');
  assert.equal(after(() => useDispatchStore.setState({ patrols: [{ ...patrol, cycles: 1 }] })), null, 'só na saída, não a cada ciclo');
  assert.equal(after(() => useDispatchStore.setState({ calls: [] })), null);
  const running = { endsAt: NOW, officerIds: ['ana_prado'], vehicleId: 'vehicle_1', chance: 1 };
  assert.equal(after(() => useWantedStore.setState((s) => ({ records: { ...s.records, [WANTED[0].id]: { ...s.records[WANTED[0].id], running } } }))), 'radio');
  assert.equal(after(() => useCaseStore.getState().receiveCase('missing_bikes')), 'phone');
});

test('obra pronta e dinheiro de quando o jogo estava fechado', () => {
  useMapStore.getState().setSlot('slot_1', { owned: true, room: 'kitchen', readyAt: NOW });
  assert.equal(after(() => useMapStore.getState().finishBuilds(NOW)), 'built');
  assert.equal(after(() => useWantedStore.getState().addClues(1)), null, 'pista não faz barulho');
  useOfflineStore.setState({ money: 500, ms: 1 });
  assert.equal(after(() => useOfflineStore.getState().collect(), true, ['tap']), 'coins');
});

test('prêmio, chefão e falha; fechar a tela de prêmio soa como moedas', () => {
  const boss = WANTED.find((w) => w.role === 'boss')!;
  assert.equal(after(() => reward('success')), 'success');
  assert.equal(after(() => reward('trophy'), true, ['tap']), 'mission');
  assert.equal(after(() => reward(`wanted_${WANTED[0].id}`)), 'caught');
  assert.equal(after(() => reward(`wanted_${boss.id}`)), 'boss');
  assert.equal(after(() => useRewardStore.getState().dismissReward(useRewardStore.getState().rewards[0].id), true, ['tap']), 'coins');
  assert.equal(after(() => useNoticeStore.getState().notify({ icon: 'fail', title: 'x', text: 'y' })), 'fail');
});

test('sons e música se desligam em separado', () => {
  const { toggle } = useSoundStore.getState();
  toggle('music');
  assert.deepEqual([useSoundStore.getState().on, useSoundStore.getState().music], [true, false]);
  toggle('on');
  toggle('music');
  assert.deepEqual([useSoundStore.getState().on, useSoundStore.getState().music], [false, true]);
  toggle('on');
});

test('carregar um save muda tudo, mas não toca nada', () => {
  useDispatchStore.setState({ calls: [call('a')] });
  reward('success');
  assert.equal(after(() => { applySave(null); useDispatchStore.setState({ calls: [call('b')] }); }), null);
});
