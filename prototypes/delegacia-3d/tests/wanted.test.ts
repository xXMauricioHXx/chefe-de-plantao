// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FIT_RULES } from '../src/config/taskFit.ts';
import { WANTED, WANTED_GEM_BUDGET, WANTED_TIERS } from '../src/config/wanted.ts';
import { casesToStart, stepBlock, useCaseStore, waitingCases } from '../src/store/caseStore.ts';
import { useFleetStore, type FleetVehicle } from '../src/store/fleetStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { useNoticeStore } from '../src/store/noticeStore.ts';
import { useNpcStore } from '../src/store/npcStore.ts';
import { useRewardStore } from '../src/store/rewardStore.ts';
import { newMember, staffConfig, useStaffStore, type StaffMember } from '../src/store/staffStore.ts';
import { calculateOperationOdds, isRevealed, trackedWanted, useWantedStore, wantedConfig, wantedStatus, wantedToStart } from '../src/store/wantedStore.ts';
import { advanceAll } from '../src/systems/gameClock.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const [FIRST, SECOND] = WANTED;
const TEAM = ['ana_prado', 'beto_lima'];
const wanted = () => useWantedStore.getState();
const status = (id: string) => wantedStatus(wantedConfig(id), wanted().records[id], useGameStore.getState().reputation);
const staff = (id: string) => useStaffStore.getState().members[id];
const vehicle = (id: string) => useFleetStore.getState().vehicles.find((v) => v.id === id)!;
/** Devolve os valores em ordem; depois, repete o último. */
const sequence = (...values: number[]) => () => (values.length > 1 ? values.shift()! : values[0]);
const member = (id: string, change: Partial<StaffMember> = {}): StaffMember => ({ ...newMember(staffConfig(id)), owned: true, ...change });
const car = (category: FleetVehicle['category']) => ({ category });
const launch = () => {
  wanted().addClues(3);
  assert.ok(wanted().startOperation(FIRST.id, 'vehicle_1', TEAM, NOW).ok);
};

beforeEach(() => {
  applySave(null);
  useGameStore.setState({ reputation: 0 });
});

test('lista: 12 procurados, quatro por tier, ids únicos e gemas dentro do limite, só no Tier 3', () => {
  assert.equal(new Set(WANTED.map((w) => w.id)).size, 12);
  for (const tier of [1, 2, 3]) assert.equal(WANTED.filter((w) => w.tier === tier).length, 4);
  assert.ok(WANTED.reduce((sum, w) => sum + (w.reward.gems ?? 0), 0) <= WANTED_GEM_BUDGET);
  assert.ok(WANTED.every((w) => (w.tier === 3) === !!w.reward.gems));
  assert.deepEqual([1, 2, 3].map((t) => { const { clues, minReputation } = WANTED_TIERS[t as 1 | 2 | 3]; return [clues, minReputation]; }), [[3, 0], [4, 500], [5, 1400]]);
});

test('pistas vão para o procurado da vez, e o que sobra passa ao seguinte', () => {
  assert.deepEqual([status(FIRST.id), status('bruno_chave')], ['tracking', 'locked']);
  wanted().addClues(4, 'Ana');
  assert.deepEqual([status(FIRST.id), wanted().records[SECOND.id].clues, trackedWanted(wanted().records, 0)], ['ready', 1, SECOND]);
  assert.deepEqual(useNoticeStore.getState().notices.map((n) => n.title), ['Dedos Leves foi localizado!', 'Pista: Fumaça (1/3)']);
});

test('o procurado só é revelado pela primeira pista, e continua conhecido depois de preso', () => {
  const known = () => WANTED.filter((w) => isRevealed(wanted().records[w.id])).map((w) => w.id);
  assert.deepEqual(known(), []);
  wanted().addClues(1);
  assert.deepEqual(known(), [FIRST.id]);
  wanted().addClues(3);
  assert.deepEqual(known(), [FIRST.id, SECOND.id]);
  assert.ok(isRevealed({ clues: 0, running: null, capturedAt: NOW, report: null }));
});

test('sem ninguém para investigar, a pista fica guardada até a reputação abrir o próximo tier', () => {
  wanted().addClues(4 * 3 + 2);
  assert.deepEqual([wanted().spareClues, trackedWanted(wanted().records, 0)], [2, undefined]);
  wanted().advanceWanted(NOW);
  assert.equal(wanted().spareClues, 2);
  useGameStore.setState({ reputation: WANTED_TIERS[2].minReputation });
  wanted().advanceWanted(NOW);
  assert.deepEqual([wanted().spareClues, wanted().records.bruno_chave.clues], [0, 2]);
});

test('chance: força, viatura, arsenal e habilidades, entre 5% e 95%', () => {
  const [low, high] = [wantedConfig('nico_dedos'), wantedConfig('madame_x')];
  assert.equal(calculateOperationOdds(low, null, [], 0).chance, 0);
  assert.equal(calculateOperationOdds(low, null, [member('ana_prado')], 0).chance, 0.5 * (10 * FIT_RULES.strength.ideal / 14));
  const base = calculateOperationOdds(high, null, [member('ana_prado')], 0).chance;
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  near(calculateOperationOdds(high, car('tactical'), [member('ana_prado')], 0).chance, base + 0.15);
  near(calculateOperationOdds(high, null, [member('ana_prado')], 4, 0.03).chance, base + 0.14 + 0.03);
  assert.ok(calculateOperationOdds(high, null, [member('ana_prado', { stars: 3, trainedStrength: 5 })], 0).chance > base);
  // Estrategista vale do Tier 2 em diante; Sexto Sentido, só no Tier 3.
  assert.deepEqual([low, wantedConfig('bruno_chave'), high].map((w) => calculateOperationOdds(w, null, [member('silvia_torres'), member('xavier_falcao')], 0).passives), [0, 0.1, 0.1 + 0.05]);
  // Líder de Unidade dá 5% de força aos outros, não a si.
  const led = calculateOperationOdds(high, null, [member('tomas_galvao'), member('ana_prado')], 0).strength;
  near(led, calculateOperationOdds(high, null, [member('tomas_galvao')], 0).strength + 10 * FIT_RULES.strength.ideal * 1.05);
  assert.equal(calculateOperationOdds(low, car('tactical'), ['yara_trovao', 'zeca_muralha'].map((id) => member(id)), 7).chance, 0.95);
  assert.equal(calculateOperationOdds(wantedConfig('o_barao'), null, [member('hugo_sales')], 0).chance, 0.05);
});

test('despacho: exige pistas, viatura e número certo de policiais, e ocupa a equipe', () => {
  wanted().addClues(3);
  assert.equal(wanted().startOperation(SECOND.id, 'vehicle_1', TEAM, NOW).ok, false, 'sem pistas');
  assert.equal(wanted().startOperation(FIRST.id, 'vehicle_1', [], NOW).ok, false);
  assert.equal(wanted().startOperation(FIRST.id, 'vehicle_1', [...TEAM, 'carla_nunes'], NOW).ok, false);
  assert.equal(wanted().startOperation(FIRST.id, 'vehicle_3', TEAM, NOW).ok, false, 'ônibus não serve');
  assert.equal(staff('ana_prado').status, 'idle');
  assert.ok(wanted().startOperation(FIRST.id, 'vehicle_1', TEAM, NOW).ok);
  assert.deepEqual([status(FIRST.id), staff('ana_prado').status, vehicle('vehicle_1').status], ['in_operation', 'in_operation', 'in_operation']);
  assert.equal(wanted().startOperation(FIRST.id, 'vehicle_2', ['carla_nunes'], NOW).ok, false, 'já em operação');
});

test('Tier 2 aceita patrulha, resposta rápida e tática; três policiais só cabem na tática', () => {
  useGameStore.setState({ reputation: 500, money: 20_000 });
  useFleetStore.getState().buyVehicle('rapid_response');
  useFleetStore.getState().buyVehicle('tactical');
  const ready = useWantedStore.getState().records;
  const reset = () => useWantedStore.setState({ records: { ...ready, bruno_chave: { ...ready.bruno_chave, clues: 4 } } });
  reset();
  assert.equal(wanted().startOperation('bruno_chave', 'vehicle_1', ['ana_prado'], NOW).ok, false, 'pede dois');
  assert.equal(wanted().startOperation('bruno_chave', 'vehicle_4', [...TEAM, 'carla_nunes'], NOW).ok, false);
  assert.ok(wanted().startOperation('bruno_chave', 'vehicle_4', TEAM, NOW).ok);
  reset();
  useStaffStore.getState().release(TEAM, 0);
  assert.ok(wanted().startOperation('bruno_chave', 'vehicle_5', [...TEAM, 'carla_nunes'], NOW).ok);
});

test('sucesso: prende, paga uma vez, dá fichas e leva o procurado às celas', () => {
  launch();
  const { money, reputation, earned } = useGameStore.getState();
  wanted().advanceWanted(NOW + 4 * MIN - 1, () => 0);
  assert.equal(status(FIRST.id), 'in_operation');
  // Sucesso; a viatura não quebra.
  for (let i = 0; i < 2; i++) wanted().advanceWanted(NOW + 4 * MIN, sequence(0, 0.99));
  const game = useGameStore.getState();
  assert.deepEqual([status(FIRST.id), game.money - money, game.earned - earned, game.reputation - reputation], ['captured', FIRST.reward.money, FIRST.reward.money, FIRST.reward.reputation]);
  assert.deepEqual([staff('ana_prado').tokens, staff('ana_prado').status, vehicle('vehicle_1').status], [FIRST.tokens, 'idle', 'parked']);
  assert.match(wanted().records[FIRST.id].report!, /Capturado por Ana Prado, Beto Lima.*celas/);
  assert.equal(useNpcStore.getState().npcs.filter((n) => n.kind === 'detainee').length, 1);
});

test('o detento especial segue o caminho dos outros até o ônibus', () => {
  launch();
  wanted().advanceWanted(NOW + 4 * MIN, sequence(0, 0.99));
  const { id } = useNpcStore.getState().npcs.find((n) => n.kind === 'detainee')!;
  const seen = new Set<string>();
  for (let i = 0; i < 180 * 30; i++) {
    useNpcStore.getState().tick(1 / 30, () => 0.5);
    seen.add(useNpcStore.getState().npcs.find((n) => n.id === id)?.state ?? 'gone');
  }
  assert.ok(['being_booked', 'jailed', 'escorted_to_bus', 'gone'].every((s) => seen.has(s)), [...seen].join());
});

test('sem cela livre, a captura vale e o relatório diz para onde ele foi', () => {
  launch();
  assert.ok(useGameStore.getState().reserveSlot('cell', 'outro'));
  wanted().advanceWanted(NOW + 4 * MIN, sequence(0, 0.99));
  assert.equal(status(FIRST.id), 'captured');
  assert.match(wanted().records[FIRST.id].report!, /penitenciária/);
  assert.equal(useNpcStore.getState().npcs.some((n) => n.kind === 'detainee'), false);
});

test('Tier 3 entrega gemas e fichas coringa', () => {
  const target = wantedConfig('madame_x');
  useGameStore.setState({ reputation: 1400 });
  useWantedStore.setState((s) => ({ records: { ...s.records, madame_x: { ...s.records.madame_x, clues: 5 } } }));
  assert.ok(wanted().startOperation('madame_x', 'vehicle_1', TEAM, NOW).ok);
  wanted().advanceWanted(NOW + 8 * MIN, sequence(0, 0.99));
  assert.deepEqual([useGameStore.getState().gems, useStaffStore.getState().wildcardTokens], [target.reward.gems, target.reward.wildcards]);
});

test('falha: fere policiais, manda a viatura para a oficina e mantém as pistas', () => {
  launch();
  const { money } = useGameStore.getState();
  // Falha; viatura quebra; falha crítica; Ana se fere; Beto não.
  wanted().advanceWanted(NOW + 4 * MIN, sequence(0.99, 0, 0, 0, 0.5, 0.9));
  assert.deepEqual([status(FIRST.id), wanted().records[FIRST.id].clues, useGameStore.getState().money], ['ready', 3, money]);
  assert.deepEqual([staff('ana_prado').status, staff('ana_prado').injury, staff('beto_lima').status, vehicle('vehicle_1').status], ['injured', 'severe', 'idle', 'maintenance']);
  assert.match(wanted().records[FIRST.id].report!, /gravidade: Ana Prado.*oficina/);
});

test('coletes do Arsenal e Imbatível evitam ferimentos', () => {
  const T1 = WANTED_TIERS[1].injuryChance;
  const run = (team: string[], ...rolls: number[]) => {
    applySave(null);
    team.forEach((id) => { if (!staff(id).owned) useStaffStore.getState().recruit(id); });
    if (rolls[0] < 0) { useMapStore.getState().setSlot('slot_1', { owned: true, room: 'armory', readyAt: null }); rolls.shift(); }
    wanted().addClues(3);
    assert.ok(wanted().startOperation(FIRST.id, 'vehicle_1', team, NOW).ok);
    wanted().advanceWanted(NOW + 9 * MIN, sequence(...rolls));
    return staff(team[0]).status;
  };
  assert.equal(run(['ana_prado'], 0.99, 0.99, 0.99, T1 - 0.01, 0), 'injured');
  assert.equal(run(['ana_prado'], -1, 0.99, 0.99, 0.99, T1 - 0.01, 0), 'idle', 'coletes cortam o risco pela metade');
  assert.equal(run(['yara_trovao'], 0.99, 0.99, 0.99, 0, 0.19), 'idle', 'Imbatível');
  assert.equal(run(['yara_trovao'], 0.99, 0.99, 0.99, 0, 0.21), 'injured');
});

test('save: operação em andamento volta, conclui com o jogo fechado e saves antigos trazem as pistas', () => {
  launch();
  wanted().addClues(1);
  const text = JSON.stringify(snapshot());
  const before = wanted().records;
  applySave(null);
  applySave(parseSave(text));
  assert.deepEqual(wanted().records, before);
  assert.equal(staff('ana_prado').status, 'in_operation');
  advanceAll(NOW + 60 * MIN, () => 0);
  assert.equal(status(FIRST.id), 'captured');

  const old = JSON.parse(text);
  delete old.wanted;
  old.dispatch.wantedClues = 2;
  applySave(parseSave(JSON.stringify(old)));
  assert.equal(staff('ana_prado').status, 'idle', 'sem a operação, a equipe é liberada');
  wanted().advanceWanted(NOW);
  assert.equal(wanted().records[FIRST.id].clues, 2);

  const broken = JSON.parse(text);
  broken.wanted = { records: { [FIRST.id]: { clues: -4, running: { endsAt: 1 } }, sumiu: {} }, spareClues: 'x' };
  applySave(parseSave(JSON.stringify(broken)));
  assert.deepEqual([wanted().records[FIRST.id], wanted().spareClues, Object.keys(wanted().records).length], [{ clues: 0, running: null, capturedAt: null, report: null }, 0, 12]);
});

test('caso resolvido, com sorte, dá 1 pista; etapa intermediária e caso que falha não dão', () => {
  const cases = () => useCaseStore.getState();
  const step = (id: string, team: string[], car: string | null, at: number, random: () => number) => {
    assert.ok(cases().startStep(id, team, car, at).ok);
    cases().advanceCases(at + 10 * MIN, random);
  };
  const clues = () => wanted().records[FIRST.id].clues;
  useCaseStore.setState({ nextCaseAt: Infinity });
  for (const id of ['night_graffiti', 'stolen_cars']) { cases().receiveCase(id, NOW); cases().acceptCase(id, NOW); }
  step('night_graffiti', ['ana_prado'], null, NOW, () => 0);
  assert.equal(clues(), 0);
  step('night_graffiti', ['ana_prado'], null, NOW, () => 0);
  assert.equal(clues(), 1);
  assert.match(useNoticeStore.getState().notices.at(-1)!.text, /O caso "O Pichador da Escola" revelou/);
  step('stolen_cars', TEAM, null, NOW, () => 0);
  step('stolen_cars', TEAM, 'vehicle_1', NOW, () => 0.99);
  assert.equal(cases().records.find((r) => r.id === 'stolen_cars')!.status, 'failed');
  assert.equal(clues(), 1);
});

test('quando ninguém mais precisa de pistas, elas não se acumulam nem avisam', () => {
  useWantedStore.setState((s) => ({ records: Object.fromEntries(WANTED.map((w) => [w.id, { ...s.records[w.id], clues: 5, capturedAt: NOW }])) }));
  wanted().addClues(1);
  assert.deepEqual([wanted().spareClues, useNoticeStore.getState().notices.length], [0, 0]);
});

test('sem pista em um caso, o próximo resolvido dá com certeza, mesmo depois de recarregar', () => {
  const cases = () => useCaseStore.getState();
  const clues = () => wanted().records[FIRST.id].clues;
  /** Resolve o caso de etapa única; `roll` é o sorteio da pista, depois do sucesso e do desgaste. */
  const solve = (roll: number) => {
    useCaseStore.setState({ nextCaseAt: Infinity, records: [] });
    cases().receiveCase('missing_bikes', NOW);
    cases().acceptCase('missing_bikes', NOW);
    assert.ok(cases().startStep('missing_bikes', TEAM, 'vehicle_1', NOW).ok);
    cases().advanceCases(NOW + 10 * MIN, sequence(0, 0.99, roll));
    useStaffStore.setState((s) => ({ members: Object.fromEntries(Object.entries(s.members).map(([id, m]) => [id, { ...m, energy: 100 }])) }));
  };
  solve(0.49);
  assert.deepEqual([clues(), cases().clueDue], [1, false]);
  solve(0.5);
  assert.deepEqual([clues(), cases().clueDue], [1, true]);
  assert.match(useRewardStore.getState().rewards.at(-1)!.notes, /próximo caso resolvido traz uma/);
  useCaseStore.setState({ nextCaseAt: NOW });
  const text = JSON.stringify(snapshot());
  applySave(null);
  applySave(parseSave(text));
  assert.equal(cases().clueDue, true);
  solve(0.99);
  assert.deepEqual([clues(), cases().clueDue], [2, false], 'garantida');
  solve(0.99);
  assert.deepEqual([clues(), cases().clueDue], [2, true], 'a garantia vale uma vez');
});

test('caso parado é apontado sempre, com o que falta; pronto para começar, só com equipe e viatura livres', () => {
  const cases = () => useCaseStore.getState();
  const marks = () => [casesToStart(cases().records).map((r) => r.id), wantedToStart(wanted().records, 0).map((w) => w.id)];
  useCaseStore.setState({ nextCaseAt: Infinity });
  cases().receiveCase('night_graffiti', NOW);
  assert.deepEqual(marks(), [[], []], 'caso novo ainda não foi aceito; sem pistas não há captura');
  wanted().addClues(3);
  cases().acceptCase('night_graffiti', NOW);
  assert.deepEqual(marks(), [['night_graffiti'], [FIRST.id]]);
  cases().startStep('night_graffiti', ['ana_prado'], null, NOW);
  assert.deepEqual(marks(), [[], [FIRST.id]], 'etapa em andamento');
  useStaffStore.getState().assign(['beto_lima', 'carla_nunes', 'davi_rocha'], 'on_call', 0);
  assert.deepEqual(marks(), [[], []], 'ninguém livre');
  assert.deepEqual(waitingCases(cases().records), [], 'equipe em campo não é caso parado');
  cases().advanceCases(NOW + 5 * MIN, () => 0);
  assert.equal(cases().records[0].status, 'in_progress');
  useStaffStore.getState().assign(['ana_prado'], 'on_call', 0);
  assert.deepEqual([marks()[0], waitingCases(cases().records).length, stepBlock(cases().records[0])], [[], 1, 'Requer 1 policial livre (há 0)']);
  useStaffStore.getState().release(['ana_prado'], 0);
  assert.deepEqual(marks(), [['night_graffiti'], [FIRST.id]], 'próxima etapa pede equipe de novo');
  ['vehicle_1', 'vehicle_2'].forEach((id) => useFleetStore.getState().dispatchVehicle(id, 'on_call'));
  assert.deepEqual(marks(), [['night_graffiti'], []], 'a captura precisa de viatura; esta etapa, não');
});

test('todo procurado tem retrato', () => {
  for (const { id } of WANTED) assert.ok(existsSync(new URL(`../src/assets/icons/wanted_${id}.webp`, import.meta.url)), id);
});
