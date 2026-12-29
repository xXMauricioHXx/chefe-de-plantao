// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CHAPTER_IDS, CHAPTERS } from '../src/config/chapters.ts';
import { FIT_RULES } from '../src/config/taskFit.ts';
import { WANTED, WANTED_GEM_BUDGET, WANTED_RULES, WANTED_TIERS } from '../src/config/wanted.ts';
import { casesToStart, stepBlock, useCaseStore, waitingCases } from '../src/store/caseStore.ts';
import { useFleetStore, type FleetVehicle } from '../src/store/fleetStore.ts';
import { missingRequirement, useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { useNoticeStore } from '../src/store/noticeStore.ts';
import { useNpcStore } from '../src/store/npcStore.ts';
import { useRewardStore } from '../src/store/rewardStore.ts';
import { newMember, staffConfig, useStaffStore, type StaffMember } from '../src/store/staffStore.ts';
import { calculateOperationOdds, cluesLeftToday, currentWanted, isRevealed, trackedWanted, useWantedStore, wantedConfig, wantedStatus, wantedToStart } from '../src/store/wantedStore.ts';
import { advanceAll } from '../src/systems/gameClock.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const [FIRST, SECOND] = WANTED;
const TEAM = ['ana_prado', 'beto_lima'];
const wanted = () => useWantedStore.getState();
const status = (id: string) => wantedStatus(wantedConfig(id), wanted().records);
const staff = (id: string) => useStaffStore.getState().members[id];
const vehicle = (id: string) => useFleetStore.getState().vehicles.find((v) => v.id === id)!;
/** Devolve os valores em ordem; depois, repete o último. */
const sequence = (...values: number[]) => () => (values.length > 1 ? values.shift()! : values[0]);
const member = (id: string, change: Partial<StaffMember> = {}): StaffMember => ({ ...newMember(staffConfig(id)), owned: true, ...change });
const car = (category: FleetVehicle['category']) => ({ category });
/** A parte `stage` da captura, no formato que o cálculo da chance pede. */
const part = (id: string, stage = 0) => ({ tier: wantedConfig(id).tier, ...wantedConfig(id).stages[stage] });
/** Prende todos os que vêm antes deste. */
const reach = (id: string) => useWantedStore.setState((s) => ({
  records: Object.fromEntries(WANTED.map((w, i) => [w.id, { ...s.records[w.id], capturedAt: i < WANTED.indexOf(wantedConfig(id)) ? NOW : null }])),
}));
const launch = () => {
  wanted().addClues(FIRST.clues);
  assert.ok(wanted().startOperation(FIRST.id, 'vehicle_1', TEAM, NOW).ok);
};

beforeEach(() => {
  applySave(null);
  useGameStore.setState({ reputation: 0 });
});

test('lista: três por quadrilha, na ordem da história; gemas só nos chefões e dentro do limite', () => {
  assert.equal(new Set(WANTED.map((w) => w.id)).size, 15);
  assert.deepEqual(WANTED.map((w) => [w.chapter, w.role]), CHAPTER_IDS.flatMap((c) => ['runner', 'lieutenant', 'boss'].map((role) => [c, role])));
  assert.ok(WANTED.reduce((sum, w) => sum + (w.reward.gems ?? 0), 0) <= WANTED_GEM_BUDGET);
  assert.ok(WANTED.every((w) => w.role === 'boss' || !w.reward.gems));
  assert.deepEqual(WANTED.map((w) => w.clues), [2, 2, 3, 4, 5, 6, 7, 8, 9, 8, 9, 10, 10, 11, 13]);
  assert.deepEqual(WANTED.map((w) => w.stages.length), CHAPTER_IDS.flatMap(() => [1, 1, 3]));
});

test('pistas vão para o procurado da vez; o que sobra espera a captura dele e passa ao seguinte', () => {
  assert.deepEqual([status(FIRST.id), status(SECOND.id)], ['tracking', 'locked']);
  wanted().addClues(3, 'Ana', NOW);
  assert.deepEqual([status(FIRST.id), wanted().records[SECOND.id].clues, wanted().spareClues, trackedWanted(wanted().records)], ['ready', 0, 1, undefined]);
  assert.deepEqual(useNoticeStore.getState().notices.map((n) => n.title), ['Duas Rodas: localizado!', 'Pista guardada']);
  assert.ok(wanted().startOperation(FIRST.id, 'vehicle_1', TEAM, NOW).ok);
  wanted().advanceWanted(NOW + 4 * MIN, sequence(0, 0.99));
  assert.deepEqual([status(FIRST.id), status(SECOND.id), wanted().records[SECOND.id].clues, wanted().spareClues], ['captured', 'tracking', 1, 0]);
});

test('o comparsa só é revelado pela primeira pista; quem é preso entrega o seguinte da mesma quadrilha', () => {
  const known = () => WANTED.filter((w) => isRevealed(w, wanted().records)).map((w) => w.id);
  assert.deepEqual(known(), []);
  wanted().addClues(1);
  assert.deepEqual(known(), [FIRST.id]);
  reach(SECOND.id);
  assert.deepEqual(known(), [FIRST.id, SECOND.id]);
  reach('lola_cartas');
  assert.ok(!known().includes('lola_cartas'), 'o comparsa da quadrilha seguinte ainda é segredo');
});

test('limite de pistas por dia: não vale no primeiro dia nem trava o seguinte, e quem veio de save antigo já começa com ele', () => {
  const DAY = 24 * 60 * MIN;
  wanted().advanceWanted(NOW);
  wanted().addClues(5, 'Ana', NOW);
  assert.deepEqual([wanted().records[FIRST.id].clues + wanted().spareClues, cluesLeftToday(wanted(), NOW)], [5, Infinity]);
  wanted().addClues(2, 'Ana', NOW + DAY);
  assert.equal(cluesLeftToday(wanted(), NOW + DAY), 1);
  wanted().addClues(4, 'Ana', NOW + DAY);
  wanted().addClues(1, 'Ana', NOW + DAY);
  assert.deepEqual([wanted().records[FIRST.id].clues + wanted().spareClues, cluesLeftToday(wanted(), NOW + DAY)], [5 + WANTED_RULES.cluesPerDay, 0]);
  const saved = JSON.stringify(snapshot());
  applySave(null);
  applySave(parseSave(saved));
  assert.deepEqual([cluesLeftToday(wanted(), NOW + DAY), cluesLeftToday(wanted(), NOW + 2 * DAY)], [0, WANTED_RULES.cluesPerDay]);
  const old = JSON.parse(saved);
  old.version = 5;
  delete old.wanted.firstDay;
  delete old.wanted.clueDay;
  applySave(parseSave(JSON.stringify(old)));
  assert.equal(cluesLeftToday(wanted(), NOW), WANTED_RULES.cluesPerDay);
});

test('chefão: três etapas, cada uma com a sua equipe; falhar custa pistas, mas não desfaz as etapas vencidas; a queda abre o capítulo', () => {
  const boss = WANTED[2];
  reach(boss.id);
  const step = CHAPTERS[1].stepMinutes * 2 * MIN;
  const clues = (n: number) => useWantedStore.setState((s) => ({ records: { ...s.records, [boss.id]: { ...s.records[boss.id], clues: n } } }));
  /** Uma etapa inteira, com todos descansados. */
  const play = (...rolls: number[]) => {
    useStaffStore.setState((s) => ({ members: Object.fromEntries(Object.entries(s.members).map(([id, m]) => [id, { ...m, energy: 100, status: 'idle' as const, busyUntil: null }])) }));
    useFleetStore.setState((s) => ({ vehicles: s.vehicles.map((v) => ({ ...v, status: 'parked' as const, busyUntil: null })) }));
    assert.ok(wanted().startOperation(boss.id, 'vehicle_1', TEAM, NOW).ok);
    wanted().advanceWanted(NOW + step, sequence(...rolls));
  };
  clues(boss.clues);
  play(0.9999, 0.99);
  assert.deepEqual([status(boss.id), wanted().records[boss.id].stage], ['ready', 1], 'a investigação não falha');
  play(0.9999, 0.99, 0.99, 0.99);
  assert.deepEqual([status(boss.id), wanted().records[boss.id].stage, wanted().records[boss.id].clues], ['tracking', 1, boss.clues - boss.stages[1].failClues]);
  clues(boss.clues);
  play(0, 0.99, 0.99);
  assert.equal(wanted().records[boss.id].stage, 2);
  const radio = useMapStore.getState().zones.find((z) => z.id === 'slot_radio')!;
  assert.match(missingRequirement(radio, useGameStore.getState())!, /Quadrilha do Asfalto/);
  assert.equal(useRewardStore.getState().rewards.length, 0);
  play(0, 0.99, 0.99);
  assert.deepEqual([status(boss.id), useGameStore.getState().chapter, missingRequirement(radio, useGameStore.getState()), currentWanted(wanted().records)!.id], ['captured', 2, null, 'lola_cartas']);
  const [prize] = useRewardStore.getState().rewards;
  assert.equal(prize.title, 'CHEFÃO CAPTURADO');
  assert.match(JSON.stringify(prize.items), /Central de Rádio.*Interrogatório.*Provas.*1 espaço livre/);
});

test('o último chefão encerra a história, sem capítulo novo', () => {
  reach('o_barao');
  useGameStore.setState({ chapter: 5 });
  useStaffStore.getState().recruit('yara_trovao');
  useWantedStore.setState((s) => ({ records: { ...s.records, o_barao: { ...s.records.o_barao, stage: 2, clues: 13 } } }));
  assert.ok(wanted().startOperation('o_barao', 'vehicle_1', TEAM, NOW).ok);
  wanted().advanceWanted(NOW + 60 * MIN, sequence(0, 0.99));
  assert.deepEqual([useGameStore.getState().chapter, currentWanted(wanted().records), useRewardStore.getState().rewards[0].title], [5, undefined, 'O SINDICATO CAIU']);
});

test('save do formato 5: capturas e acesso às áreas ficam; as pistas de quem está solto vão para o alvo da vez', () => {
  const old = JSON.parse(JSON.stringify(snapshot()));
  const at = (change: object) => ({ clues: 0, running: null, capturedAt: null, report: null, ...change });
  const save = (reputation: number) => parseSave(JSON.stringify({
    ...old, version: 5, reputation, chapter: undefined,
    wanted: { spareClues: 1, records: { nico_dedos: at({ clues: 3, capturedAt: NOW }), duda_spray: at({ clues: 2 }), tito_moto: at({ capturedAt: NOW }) } },
  }));
  assert.deepEqual([0, 499, 500, 1400, 3900, 7650].map((r) => save(r)!.chapter), [1, 1, 2, 3, 4, 5]);
  applySave(save(1400));
  wanted().advanceWanted(NOW);
  assert.deepEqual([currentWanted(wanted().records)!.id, wanted().records.bruno_chave.clues, wanted().spareClues, wanted().records.duda_spray.clues], ['bruno_chave', 2, 1, 0]);
  assert.deepEqual([status('nico_dedos'), status('tito_moto'), useGameStore.getState().chapter], ['captured', 'captured', 3]);
  assert.equal(parseSave(JSON.stringify(snapshot()))!.chapter, 3);
});

test('chance: força, viatura, arsenal e habilidades, entre 5% e 95%', () => {
  const [low, middle, high] = [part('tito_moto'), part('lola_cartas'), part('duda_spray')];
  assert.equal(calculateOperationOdds(low, null, [], 0).chance, 0);
  assert.equal(calculateOperationOdds(low, null, [member('ana_prado')], 0).chance, 0.5 * (10 * FIT_RULES.strength.ideal / low.difficulty!));
  const base = calculateOperationOdds(high, null, [member('ana_prado')], 0).chance;
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  near(calculateOperationOdds(high, car('tactical'), [member('ana_prado')], 0).chance, base + 0.15);
  near(calculateOperationOdds(high, null, [member('ana_prado')], 4, 0.03).chance, base + 0.14 + 0.03);
  assert.ok(calculateOperationOdds(high, null, [member('ana_prado', { stars: 3, trainedStrength: 5 })], 0).chance > base);
  // Estrategista vale do Tier 2 em diante; Sexto Sentido, só no Tier 3.
  assert.deepEqual([low, middle, high].map((w) => calculateOperationOdds(w, null, [member('silvia_torres'), member('xavier_falcao')], 0).passives), [0, 0.1, 0.1 + 0.05]);
  // Líder de Unidade dá 5% de força aos outros, não a si.
  const led = calculateOperationOdds(high, null, [member('tomas_galvao'), member('ana_prado')], 0).strength;
  near(led, calculateOperationOdds(high, null, [member('tomas_galvao')], 0).strength + 10 * FIT_RULES.strength.ideal * 1.05);
  assert.equal(calculateOperationOdds(low, car('tactical'), ['yara_trovao', 'zeca_muralha'].map((id) => member(id)), 7).chance, 0.95);
  assert.equal(calculateOperationOdds(part('o_barao'), null, [member('hugo_sales')], 0).chance, 1, 'investigar não falha');
  assert.equal(calculateOperationOdds(part('o_barao', 2), null, [member('hugo_sales')], 0).chance, 0.05);
});

test('despacho: exige pistas, viatura e número certo de policiais, e ocupa a equipe', () => {
  wanted().addClues(FIRST.clues);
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
  useGameStore.setState({ money: 20_000 });
  reach('lola_cartas');
  useFleetStore.getState().buyVehicle('rapid_response');
  useFleetStore.getState().buyVehicle('tactical');
  const ready = useWantedStore.getState().records;
  const reset = () => useWantedStore.setState({ records: { ...ready, lola_cartas: { ...ready.lola_cartas, clues: 4 } } });
  reset();
  assert.equal(wanted().startOperation('lola_cartas', 'vehicle_1', ['ana_prado'], NOW).ok, false, 'pede dois');
  assert.equal(wanted().startOperation('lola_cartas', 'vehicle_4', [...TEAM, 'carla_nunes'], NOW).ok, false);
  assert.ok(wanted().startOperation('lola_cartas', 'vehicle_4', TEAM, NOW).ok);
  reset();
  useStaffStore.getState().release(TEAM, 0);
  assert.ok(wanted().startOperation('lola_cartas', 'vehicle_5', [...TEAM, 'carla_nunes'], NOW).ok);
});

test('sucesso: prende, paga uma vez, dá fichas e leva o procurado às celas', () => {
  launch();
  const { money, reputation, earned } = useGameStore.getState();
  wanted().advanceWanted(NOW + CHAPTERS[1].stepMinutes * MIN - 1, () => 0);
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

test('chefão entrega gemas e fichas coringa', () => {
  const target = wantedConfig('madame_x');
  reach('madame_x');
  useWantedStore.setState((s) => ({ records: { ...s.records, madame_x: { ...s.records.madame_x, stage: 2, clues: 6 } } }));
  assert.ok(wanted().startOperation('madame_x', 'vehicle_1', TEAM, NOW).ok);
  wanted().advanceWanted(NOW + 20 * MIN, sequence(0, 0.99));
  assert.deepEqual([useGameStore.getState().gems, useStaffStore.getState().wildcardTokens], [target.reward.gems, target.reward.wildcards]);
});

test('falha: fere policiais, manda a viatura para a oficina e perde uma pista', () => {
  launch();
  const { money } = useGameStore.getState();
  // Falha; viatura quebra; falha crítica; Ana se fere; Beto não.
  wanted().advanceWanted(NOW + 4 * MIN, sequence(0.99, 0, 0, 0, 0.5, 0.9));
  assert.deepEqual([status(FIRST.id), wanted().records[FIRST.id].clues, useGameStore.getState().money], ['tracking', FIRST.clues - 1, money]);
  assert.deepEqual([staff('ana_prado').status, staff('ana_prado').injury, staff('beto_lima').status, vehicle('vehicle_1').status], ['injured', 'severe', 'idle', 'maintenance']);
  assert.match(wanted().records[FIRST.id].report!, /gravidade: Ana Prado.*oficina/);
});

test('coletes do Arsenal e Imbatível evitam ferimentos', () => {
  const T1 = WANTED_TIERS[1].injuryChance;
  const run = (team: string[], ...rolls: number[]) => {
    applySave(null);
    team.forEach((id) => { if (!staff(id).owned) useStaffStore.getState().recruit(id); });
    if (rolls[0] < 0) { useMapStore.getState().setSlot('slot_1', { owned: true, room: 'armory', readyAt: null }); rolls.shift(); }
    wanted().addClues(FIRST.clues);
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
  wanted().addClues(1, 'Ana', NOW);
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
  assert.deepEqual([wanted().records[FIRST.id], wanted().spareClues, Object.keys(wanted().records).length], [{ clues: 0, stage: 0, running: null, capturedAt: null, report: null }, 0, 15]);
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
  useWantedStore.setState((s) => ({ records: Object.fromEntries(WANTED.map((w) => [w.id, { ...s.records[w.id], clues: w.clues, capturedAt: NOW }])) }));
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
  const marks = () => [casesToStart(cases().records).map((r) => r.id), wantedToStart(wanted().records).map((w) => w.id)];
  useCaseStore.setState({ nextCaseAt: Infinity });
  cases().receiveCase('night_graffiti', NOW);
  assert.deepEqual(marks(), [[], []], 'caso novo ainda não foi aceito; sem pistas não há captura');
  wanted().addClues(FIRST.clues);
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
