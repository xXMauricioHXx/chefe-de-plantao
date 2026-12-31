// PROTOTYPE - NOT FOR PRODUCTION
/** Salas de lugar fixo da ala oeste: Central de Rádio, Provas e Apreensões e Sala dos Detetives. */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CALL_RULES, callPayMinutes, CALLS, type CallType } from '../src/config/calls.ts';
import { CASE_RULES, CASES } from '../src/config/cases.ts';
import type { EquipmentLevel } from '../src/config/equipment.ts';
import { EQUIPMENT } from '../src/config/equipment.ts';
import { SEIZED_ITEMS, SEIZED_KINDS, SEIZURE_RULES } from '../src/config/seizures.ts';
import { ZONES, type SupportSlotId } from '../src/config/zones.ts';
import { caseOf, clueChance, stepMinutes, successChance, useCaseStore } from '../src/store/caseStore.ts';
import { attendantShare, callInterval, callMinutes, dispatchReward, useDispatchStore } from '../src/store/dispatchStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { incomePerMinute } from '../src/store/offlineStore.ts';
import { hasRoom, useMapStore } from '../src/store/mapStore.ts';
import { auctionQuote, seize, useSeizureStore } from '../src/store/seizureStore.ts';
import { useStaffStore } from '../src/store/staffStore.ts';
import { availableRooms, buildCost, buildRoom, demolishRoom, lowestPrice } from '../src/systems/construction.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const AT = { x: 0, z: 0 };
const zone = (id: string) => useMapStore.getState().zones.find((z) => z.id === id)!;
const game = () => useGameStore.getState();
const seizures = () => useSeizureStore.getState();
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const WEST = { radio_center: 'slot_radio', evidence: 'slot_evidence', detectives: 'slot_detectives' } as const;
const open = (room: keyof typeof WEST, level: EquipmentLevel = 1) => {
  const levels = Object.fromEntries(Object.entries(EQUIPMENT).filter(([, e]) => e.room === room).map(([id]) => [id, level]));
  useMapStore.getState().setSlot(WEST[room], { owned: true, room, readyAt: null, levels });
};
const lead = (sector: keyof typeof WEST) => {
  useStaffStore.getState().recruit('xavier_falcao');
  assert.ok(useStaffStore.getState().assignLead(sector, 'xavier_falcao').ok);
};

beforeEach(() => applySave(null));

test('cada sala tem o seu lugar: não vai para outro slot, e nenhuma outra entra no dela', () => {
  const { zones } = useMapStore.getState();
  for (const [room, slot] of Object.entries(WEST)) {
    assert.deepEqual(availableRooms(zone(slot), zones), [room]);
    assert.equal(lowestPrice(zone(slot), zones), buildCost(zone(slot), room as keyof typeof WEST));
  }
  assert.deepEqual(availableRooms(zone('slot_1'), zones).filter((r) => r in WEST), []);
  useGameStore.setState({ money: 1e9, transferred: 99, reputation: 1e6 });
  assert.equal(buildRoom('slot_1', 'evidence', AT, NOW).ok, false);
  assert.equal(buildRoom('slot_radio', 'gym', AT, NOW).ok, false);
});

test('comprar pede a queda da quadrilha anterior, cobra terreno mais sala e abre no fim da obra; não se demole', () => {
  useGameStore.setState({ money: buildCost(zone('slot_radio'), 'radio_center'), reputation: 0 });
  assert.match((buildRoom('slot_radio', 'radio_center', AT, NOW) as { reason: string }).reason, /derrubar a Quadrilha do Asfalto/);
  useGameStore.setState({ chapter: 2 });
  assert.ok(buildRoom('slot_radio', 'radio_center', AT, NOW).ok);
  assert.equal(game().money, 0);
  useMapStore.getState().finishBuilds(NOW + 60 * MIN);
  assert.ok(hasRoom('radio_center'));
  assert.equal(demolishRoom('slot_radio').ok, false);
  assert.ok(hasRoom('radio_center'));
});

test('os botões de teste constroem a sala certa em cada slot', () => {
  useMapStore.getState().unlockStage(4);
  for (const [room, slot] of Object.entries(WEST)) assert.equal(zone(slot).slot!.room, room);
  const rooms = ZONES.filter((z) => z.slot).map((z) => zone(z.id).slot!.room);
  assert.equal(new Set(rooms).size, rooms.length);
});

/** Um chamado aberto no fim do prazo. */
const expire = (type: CallType) => {
  useDispatchStore.setState({ nextCallAt: Infinity, reports: [], calls: [{ id: 'c', type, status: 'open', endsAt: NOW, vehicleId: null, officerIds: [] }] });
  const { money, calls } = game();
  useDispatchStore.getState().advanceDispatch(NOW, () => 0.99);
  return { earned: game().money - money, done: game().calls - calls, left: useDispatchStore.getState().calls.length };
};

test('o atendente assume o chamado tranquilo que venceu; o perigoso e a falta da sala o perdem', () => {
  assert.deepEqual(expire('phone_scam'), { earned: 0, done: 0, left: 0 });
  open('radio_center');
  assert.deepEqual(expire('phone_scam'), { earned: Math.round(callPayMinutes('phone_scam') * incomePerMinute() / 2), done: 1, left: 0 });
  assert.equal(useDispatchStore.getState().reports[0].tokens, 0);
  assert.deepEqual(expire('bar_fight'), { earned: 0, done: 0, left: 0 });
});

test('mesmo com tudo no máximo, o atendente rende menos que despachar', () => {
  open('radio_center', 10);
  useStaffStore.setState((s) => ({ members: { ...s.members, xavier_falcao: { ...s.members.xavier_falcao, stars: 5 } } }));
  lead('radio_center');
  assert.ok(attendantShare() > 0.8 && attendantShare() < 1, String(attendantShare()));
});

test('o Console nos níveis 8 a 10 paga mais dinheiro só a quem despacha', () => {
  const { reputation } = CALLS.phone_scam.reward;
  const money = callPayMinutes('phone_scam') * incomePerMinute();
  const paid = [1, 7, 8, 9, 10].map((level) => {
    open('radio_center', level);
    const reward = dispatchReward('phone_scam', null);
    assert.equal(reward.reputation, reputation);
    return reward.money;
  });
  assert.deepEqual(paid, [1, 1, 1.05, 1.1, 1.15].map((f) => Math.round(Math.round(money) * f)));
  assert.equal(expire('phone_scam').earned, Math.round(money * 0.82), 'o atendente fica nos 82%');

  // O que a tela promete é o que cai na conta.
  useDispatchStore.setState({ nextCallAt: Infinity, calls: [{ id: 'c', type: 'phone_scam', status: 'active', endsAt: NOW, vehicleId: null, officerIds: ['ana_prado'] }] });
  const before = game().money;
  useDispatchStore.getState().advanceDispatch(NOW, () => 0.99);
  assert.equal(game().money - before, dispatchReward('phone_scam', null, ['ana_prado']).money);
});

test('linhas telefônicas e mapa da cidade encurtam a espera e o chamado', () => {
  const before = callMinutes('phone_scam', null, ['ana_prado']);
  open('radio_center', 7);
  callInterval().forEach((m, i) => near(m, [CALL_RULES.minInterval, CALL_RULES.maxInterval][i] * 0.8));
  near(callMinutes('phone_scam', null, ['ana_prado']), before * 0.85);
});

test('detetives: mais pistas, interrogatório, investigação e prêmio', () => {
  const steps = CASES.flatMap((c) => c.steps);
  const ask = { ...steps.find((s) => s.kind === 'interrogation')!, difficulty: 25 };
  const look = steps.find((s) => s.kind === 'investigation')!;
  const raid = steps.find((s) => s.kind === 'operation')!;
  const read = () => [clueChance(), successChance(ask, 1, ['ana_prado'], null), stepMinutes(look, ['ana_prado'], null), stepMinutes(raid, ['ana_prado'], null)];
  const [clue, chance, time, raidTime] = read();
  assert.equal(clue, CASE_RULES.clueChance);
  open('detectives', 4);
  const after = read();
  near(after[0], 0.7);
  near(after[1], chance + 0.08);
  near(after[2], time * 0.85);
  near(after[3], raidTime);
  const prize = caseOf({ id: CASES[0].id, round: 0 }).reward.money;
  lead('detectives');
  assert.ok(caseOf({ id: CASES[0].id, round: 0 }).reward.money > prize);
});

test('cofre de provas soma chance em todo tipo de etapa que pode falhar', () => {
  const step = { ...CASES[0].steps[0], difficulty: 25 };
  const chance = successChance(step, 1, ['ana_prado'], null);
  open('evidence', 7);
  near(successChance(step, 1, ['ana_prado'], null), chance + 0.08);
});

test('toda origem tem itens, e cada item tem uma origem conhecida', () => {
  for (const source of ['call', 1, 2, 3] as const) assert.ok(SEIZED_KINDS.some((k) => SEIZED_ITEMS[k].source === source), String(source));
});

test('sem a sala nada é guardado; cheia, a próxima apreensão se perde e o aviso diz', () => {
  assert.equal(seize(1, 1000, 'Caso').text, '');
  open('evidence');
  for (let i = 0; i < 6; i++) assert.match(seize(1, 1000, 'Caso').text, /guardada/);
  assert.match(seize(3, 1000, 'Caso').text, /cheias/);
  assert.equal(seizures().items.length, 6);
  assert.ok(seizures().items.every((i) => i.value === 1000 * SEIZURE_RULES.valueShare));
});

test('o leilão paga valor, lacres, chefe e bônus de cheio, uma vez só', () => {
  open('evidence');
  assert.equal(seizures().auction().ok, false, 'nada para vender');
  for (let i = 0; i < 5; i++) seize(1, 1000, 'Caso');
  near(auctionQuote(seizures().items).bonus, 0.1);
  seize(1, 1000, 'Caso');
  near(auctionQuote(seizures().items).bonus, 0.1 + SEIZURE_RULES.fullBonus);
  const { money, earned } = game();
  assert.ok(seizures().auction().ok);
  assert.deepEqual([game().money - money, game().earned - earned, seizures().items.length], [1620, 1620, 0]);
  assert.equal(seizures().auction().ok, false);
});

test('caso resolvido guarda uma apreensão do tier dele', () => {
  open('evidence');
  const c = CASES[0];
  useCaseStore.setState({ nextCaseAt: Infinity, records: [{
    id: c.id, round: 0, status: 'in_progress', decideBy: null, step: c.steps.length - 1, clues: [], history: [],
    running: { endsAt: NOW, officerIds: ['ana_prado'], vehicleId: null },
  }] });
  const { money } = caseOf(useCaseStore.getState().records[0]).reward;
  useCaseStore.getState().advanceCases(NOW, () => 0);
  const [item] = seizures().items;
  assert.deepEqual([SEIZED_ITEMS[item.kind].source, item.from, item.value], [c.tier, c.title, Math.round(money * SEIZURE_RULES.valueShare)]);
});

test('chamado perigoso traz apreensão só às vezes; o tranquilo, nunca', () => {
  open('evidence');
  const finish = (type: CallType, roll: number) => {
    useSeizureStore.getState().resetSeizures();
    useDispatchStore.setState({ nextCallAt: Infinity, calls: [{ id: 'c', type, status: 'active', endsAt: NOW, vehicleId: null, officerIds: ['ana_prado'] }] });
    useDispatchStore.getState().advanceDispatch(NOW, () => roll);
    return seizures().items.length;
  };
  assert.deepEqual([finish('bar_fight', 0), finish('bar_fight', 0.99), finish('phone_scam', 0)], [1, 0, 0]);
});

test('o save guarda as prateleiras e as salas, e ignora item ou lugar que não faz sentido', () => {
  open('evidence', 2);
  seize(2, 5000, 'Caso');
  const save = snapshot();
  applySave(null);
  assert.equal(seizures().items.length, 0);
  applySave(parseSave(JSON.stringify(save)));
  assert.deepEqual(snapshot().seizures, save.seizures);
  assert.ok(hasRoom('evidence'));

  const item = save.seizures!.items[0];
  const slot = (room: string) => ({ owned: true, room, readyAt: null });
  const bad = { ...save, seizures: { nextId: 9, items: [item, { ...item, kind: 'nada' }, { ...item, value: -1 }, 3] }, slots: { slot_1: slot('evidence'), slot_radio: slot('gym') } as Partial<Record<SupportSlotId, unknown>> };
  const read = parseSave(JSON.stringify(bad))!;
  assert.deepEqual(read.seizures!.items, [item]);
  assert.deepEqual([read.slots.slot_1!.room, read.slots.slot_radio!.room], [null, null]);
  assert.equal(parseSave(JSON.stringify({ ...save, seizures: 5 }))!.seizures, undefined, 'save antigo');
});
