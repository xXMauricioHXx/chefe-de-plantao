// PROTOTYPE - NOT FOR PRODUCTION
/** Capítulo 6, Quadrilha dos Apagões: entrada, candidata nova e Heliponto. */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { LAST_CHAPTER } from '../src/config/chapters.ts';
import { EQUIPMENT } from '../src/config/equipment.ts';
import { SUPPORT_ROOMS } from '../src/config/rooms.ts';
import { WANTED } from '../src/config/wanted.ts';
import { ZONES } from '../src/config/zones.ts';
import { useFleetStore } from '../src/store/fleetStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { equipmentLevel, hasRoom, useMapStore } from '../src/store/mapStore.ts';
import { useRewardStore } from '../src/store/rewardStore.ts';
import { hireCost, useStaffStore } from '../src/store/staffStore.ts';
import { currentOdds, currentWanted, operationMinutes, stageOf, useWantedStore, wantedConfig } from '../src/store/wantedStore.ts';
import { buildRoom, nextUpgrade, upgradeEquipment } from '../src/systems/construction.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const TEAM = ['ana_prado', 'beto_lima'];
const wanted = () => useWantedStore.getState();
const game = () => useGameStore.getState();
const captureBefore = (id: string) => useWantedStore.setState((s) => ({
  records: Object.fromEntries(WANTED.map((w, i) => [w.id, { ...s.records[w.id], capturedAt: i < WANTED.findIndex((x) => x.id === id) ? NOW : null }])),
}));
const helipad = (levels = {}) => useMapStore.getState().setSlot('slot_helipad', { owned: true, room: 'helipad', readyAt: null, levels });
/** Save da versão no ar, com a mudança dada. */
const reload = (change: object) => applySave(parseSave(JSON.stringify({ ...JSON.parse(JSON.stringify(snapshot())), ...change })));

beforeEach(() => applySave(null));

test('save de quem já prendeu O Barão: entra no capítulo 6 e é avisado uma vez só', () => {
  captureBefore('ciro_curto');
  reload({ chapter: 5 });
  assert.deepEqual([game().chapter, currentWanted(wanted().records)!.id], [6, 'ciro_curto']);
  const [news, ...rest] = useRewardStore.getState().rewards;
  assert.deepEqual([news.title, news.subtitle, rest.length], ['A HISTÓRIA CONTINUA', 'Quadrilha dos Apagões', 0]);
  assert.match(JSON.stringify(news.items), /Coruja.*Holofote/);
  reload({});
  assert.equal(useRewardStore.getState().rewards.length, 0);
});

test('save de quem ainda procura O Barão continua no capítulo 5, sem aviso', () => {
  captureBefore('o_barao');
  reload({ chapter: 5 });
  assert.deepEqual([game().chapter, useRewardStore.getState().rewards.length], [5, 0]);
});

test('prender O Barão abre o capítulo 6 e conta o que há de novo', () => {
  captureBefore('o_barao');
  useGameStore.setState({ chapter: 5 });
  useWantedStore.setState((s) => ({ records: { ...s.records, o_barao: { ...s.records.o_barao, stage: 2, clues: 7 } } }));
  assert.ok(wanted().startOperation('o_barao', 'vehicle_1', TEAM, NOW).ok);
  wanted().advanceWanted(NOW + 200 * MIN, () => 0);
  const items = JSON.stringify(useRewardStore.getState().rewards[0].items);
  assert.equal(game().chapter, 6);
  assert.match(items, /Quadrilha derrubada.*Classificados.*Holofote/);
  assert.doesNotMatch(items, /Continua|Novas áreas/);
});

test('Heliponto comprado ou em obra antes da mudança continua do jogador', () => {
  reload({ unlockedZones: ['helipad'] });
  assert.deepEqual([hasRoom('helipad'), equipmentLevel('helicopter')], [true, 1]);
  reload({});
  assert.ok(hasRoom('helipad'), 'e segue assim no formato de agora');
  applySave(null);
  reload({ works: { helipad: NOW + 60 * MIN } });
  assert.equal(hasRoom('helipad'), false);
  useMapStore.getState().finishBuilds(NOW + 61 * MIN);
  assert.ok(hasRoom('helipad'));
});

test('Heliponto custa 12 milhões ao todo, como antes, e pede o capítulo 5', () => {
  const zone = ZONES.find((z) => z.id === 'slot_helipad')!;
  assert.equal(zone.unlockCost + SUPPORT_ROOMS.helipad.cost, 12_000_000);
  useGameStore.setState({ money: 12_000_000, chapter: 4 });
  assert.equal(buildRoom('slot_helipad', 'helipad', { x: 20, z: -4 }, NOW).ok, false);
  useGameStore.setState({ chapter: 5 });
  assert.ok(buildRoom('slot_helipad', 'helipad', { x: 20, z: -4 }, NOW).ok);
  assert.equal(game().money, 0);
});

test('Holofote só melhora do capítulo 6 em diante; o Helicóptero, desde o 5', () => {
  helipad();
  useGameStore.setState({ chapter: 5, money: 1e9 });
  assert.equal(nextUpgrade('spotlight')!.blockedBy, 'Requer derrubar o Sindicato');
  assert.equal(upgradeEquipment('spotlight', NOW).ok, false);
  assert.ok(upgradeEquipment('helicopter', NOW).ok);
  useGameStore.setState({ chapter: 6 });
  assert.ok(upgradeEquipment('spotlight', NOW).ok);
});

test('Helicóptero encurta todas as partes da captura', () => {
  const boss = wantedConfig('enzo_blecaute');
  const times = () => boss.stages.map((stage) => operationMinutes(boss, stage, null, TEAM));
  const before = times();
  helipad({ helicopter: 10 });
  times().forEach((time, i) => assert.ok(Math.abs(time / before[i] - (1 - EQUIPMENT.helicopter.values[9])) < 1e-9));
});

test('Holofote: quando o alvo escapa, cada pista em risco pode se salvar', () => {
  /** Falha na prisão do Blecaute, que põe 3 pistas em risco; devolve as que restam. `rolls` vale para as pistas. */
  const escape = (levels: object, ...rolls: number[]) => {
    applySave(null);
    helipad(levels);
    captureBefore('enzo_blecaute');
    useWantedStore.setState((s) => ({ records: { ...s.records, enzo_blecaute: { ...s.records.enzo_blecaute, stage: 2, clues: 7 } } }));
    assert.ok(wanted().startOperation('enzo_blecaute', 'vehicle_1', TEAM, NOW).ok);
    // Primeiro a captura e a viatura; depois as pistas; por fim, os ferimentos.
    const values = [0.99, 0.99, ...rolls];
    wanted().advanceWanted(NOW + 300 * MIN, () => values.shift() ?? 0.99);
    return wanted().records.enzo_blecaute;
  };
  assert.equal(escape({}).clues, 4, 'desligado, perde as 3');
  assert.equal(escape({ spotlight: 10 }, 0, 0.9, 0).clues, 6);
  const lucky = escape({ spotlight: 10 }, 0, 0, 0);
  assert.deepEqual([lucky.clues, /holofote/.test(lucky.report!)], [7, true]);
});

test('Nina "Coruja" só pode ser contratada no capítulo 6, por 40 milhões', () => {
  useGameStore.setState({ chapter: 5, money: 40_000_000, reputation: 1e6 });
  assert.equal(hireCost('nina_coruja'), 40_000_000);
  assert.equal(useStaffStore.getState().hire('nina_coruja').ok, false);
  useGameStore.setState({ chapter: LAST_CHAPTER });
  assert.ok(useStaffStore.getState().hire('nina_coruja').ok);
  assert.equal(game().money, 0);
});

test('dificuldade: contra Blecaute, uma equipe média tem perto de 80% e a completa, mais de 90%', () => {
  captureBefore('enzo_blecaute');
  useMapStore.getState().setSlot('slot_1', { owned: true, room: 'armory', readyAt: null, levels: { workbench: 10, research: 10 } });
  useFleetStore.setState((s) => ({ vehicles: s.vehicles.map((v) => (v.id === 'vehicle_1' ? { ...v, category: 'tactical' as const } : v)) }));
  useWantedStore.setState((s) => ({ records: { ...s.records, enzo_blecaute: { ...s.records.enzo_blecaute, stage: 2 } } }));
  const boss = wantedConfig('enzo_blecaute');
  assert.equal(stageOf(boss, wanted().records).difficulty, 650);
  const team = ['nina_coruja', 'yara_trovao', 'zeca_muralha', 'xavier_falcao'];
  const chance = (stars: 3 | 5, trainedStrength: number) => {
    useStaffStore.setState((s) => ({ members: { ...s.members, ...Object.fromEntries(team.map((id) => [id, { ...s.members[id], owned: true, stars, trainedStrength }])) } }));
    return currentOdds(boss, 'vehicle_1', team).odds.chance;
  };
  const [middle, full] = [chance(3, 10), chance(5, 23)];
  assert.ok(middle > 0.76 && middle < 0.86, `média: ${middle}`);
  assert.ok(full > 0.9, `completa: ${full}`);
});
