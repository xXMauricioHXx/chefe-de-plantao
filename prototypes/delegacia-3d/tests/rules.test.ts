// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CALL_RULES, CALL_TYPES, CALLS, PATROL_RULES } from '../src/config/calls.ts';
import { CASE_RULES, CASES } from '../src/config/cases.ts';
import { paceOf } from '../src/config/chapters.ts';
import { AD_DAILY_LIMIT, GEMS_PER_TOKEN } from '../src/config/monetization.ts';
import { SUPPORT_ROOMS } from '../src/config/rooms.ts';
import { RARITIES, STAFF, STAFF_RULES, STAR_COST, type Rarity, type Stars } from '../src/config/staff.ts';
import { reputationForChief } from '../src/config/economy.ts';
import { activeCases, canMove, caseOf, computerView, newCases, phoneView, successChance, teamStrength, useCaseStore, type CaseStatus } from '../src/store/caseStore.ts';
import { useDebugStore } from '../src/store/debugStore.ts';
import { dispatchReward, possibleCalls, useDispatchStore } from '../src/store/dispatchStore.ts';
import { maintenanceChance, useFleetStore } from '../src/store/fleetStore.ts';
import { tileIndex } from '../src/store/grid.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { hasRoom, useMapStore } from '../src/store/mapStore.ts';
import { adsLeft, useMonetizationStore } from '../src/store/monetizationStore.ts';
import { evolutionQuote, newMember, salaryOf, strengthOf, useStaffStore } from '../src/store/staffStore.ts';
import { buildCost, buildProgress, buildRoom, demolishRoom, finishBuildWithGems, speedBuildWithAd } from '../src/systems/construction.ts';
import { advanceAll } from '../src/systems/gameClock.ts';
import { useWantedStore } from '../src/store/wantedStore.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const AT = { x: 18, z: 16 };
const game = () => useGameStore.getState();
const staff = () => useStaffStore.getState();
const fleet = () => useFleetStore.getState();
const dispatch = () => useDispatchStore.getState();
const cases = () => useCaseStore.getState();
const map = () => useMapStore.getState();
const slot = (id = 'slot_1') => map().zones.find((z) => z.id === id)!;
/** Sorteio com valores em ordem; o último se repete. */
const sequence = (...values: number[]) => () => (values.length > 1 ? values.shift()! : values[0]);
const TEAM = ['ana_prado', 'beto_lima'];

beforeEach(() => {
  applySave(null);
  useDebugStore.setState({ timeScale: 1 });
});

// ---- zonas híbridas ----
test('slot exige 3 prisões, cobra terreno e sala, e só abre quando a obra termina', () => {
  const cost = buildCost(slot(), 'gym');
  useGameStore.setState({ money: cost });
  assert.equal(buildRoom('slot_1', 'gym', AT, NOW).ok, false, 'sem prisões');
  useGameStore.setState({ transferred: 3 });
  assert.equal(buildRoom('slot_1', 'gym', AT, NOW).ok, true);
  assert.equal(game().money, 0);
  const end = NOW + SUPPORT_ROOMS.gym.buildMinutes * MIN;
  advanceAll(end - 1, () => 0.5);
  assert.deepEqual([hasRoom('gym'), map().tiles[tileIndex(19, 27)].walkable], [false, false]);
  advanceAll(end, () => 0.5);
  assert.deepEqual([hasRoom('gym'), map().tiles[tileIndex(19, 27)].walkable], [true, true]);
});

test('sem dinheiro ou com sala repetida, a obra não começa', () => {
  useGameStore.setState({ transferred: 3, money: buildCost(slot(), 'gym') - 1 });
  assert.equal(buildRoom('slot_1', 'gym', AT, NOW).ok, false);
  assert.equal(slot().slot!.owned, false);
  map().setSlot('slot_2', { owned: true, room: 'gym', readyAt: null });
  useGameStore.setState({ money: 99_999 });
  assert.equal(buildRoom('slot_1', 'gym', AT, NOW).ok, false);
  assert.equal(game().money, 99_999);
});

test('gemas terminam a obra e anúncio corta metade do tempo', () => {
  map().setSlot('slot_1', { owned: true, room: 'gym', readyAt: NOW + 4 * MIN });
  assert.ok(speedBuildWithAd('slot_1', NOW).ok);
  assert.equal(slot().slot!.readyAt, NOW + 2 * MIN);
  useGameStore.setState({ gems: 2 });
  assert.equal(finishBuildWithGems('slot_1', NOW).ok, false);
  useGameStore.setState({ gems: 4 });
  assert.ok(finishBuildWithGems('slot_1', NOW).ok);
  assert.deepEqual([game().gems, hasRoom('gym')], [1, true]);
});

test('barra da obra acompanha o tempo e não passa dos limites', () => {
  const readyAt = NOW + 2 * MIN;
  assert.deepEqual([-1, 0, 1, 2, 9].map((m) => buildProgress(2, readyAt, NOW + m * MIN)), [0, 0, 0.5, 1, 1]);
});

test('demolir devolve metade da sala, guarda o terreno e permite outra sala', () => {
  map().setSlot('slot_1', { owned: true, room: 'gym', readyAt: null });
  const money = game().money;
  assert.ok(demolishRoom('slot_1').ok);
  assert.equal(game().money, money + SUPPORT_ROOMS.gym.cost / 2);
  assert.equal(demolishRoom('slot_1').ok, false, 'não devolve duas vezes');
  assert.equal(buildCost(slot(), 'kitchen'), SUPPORT_ROOMS.kitchen.cost, 'terreno já pago');
});

test('Sala do Chefe aberta no início: chamados já tocam, casos só depois do primeiro', () => {
  assert.ok(hasRoom('chief_office'));
  const arrive = (now: number) => { advanceAll(now, () => 0.5); return [useDispatchStore.getState().calls.length > 0, cases().records.length]; };
  assert.deepEqual(arrive(NOW), [true, 0]);
  useGameStore.setState({ calls: 1 });
  assert.deepEqual(arrive(NOW + 1000), [true, 1]);
});

// ---- funcionários ----
test('elenco: 26 pessoas e uma lendária do capítulo 6, na divisão e com as passivas da especificação', () => {
  const count = (r: Rarity) => STAFF.filter((s) => s.rarity === r).length;
  assert.deepEqual([STAFF.length, count('common'), count('rare'), count('epic'), count('legendary')], [27, 10, 8, 5, 4]);
  assert.deepEqual(Object.values(RARITIES).map((r) => r.multiplier), [1, 1.5, 2.2, 3.5]);
  assert.equal(new Set(STAFF.map((s) => s.id)).size, 27);
  const allowed = { common: [0], rare: [1], epic: [1], legendary: [1, 2] };
  for (const s of STAFF) assert.ok(allowed[s.rarity].includes(s.passives.length), s.id);
});

test('estrelas: +15, 25, 40 e 60% sobre a força', () => {
  const member = newMember(STAFF[0]);
  const strengths = ([1, 2, 3, 4, 5] as Stars[]).map((stars) => Math.round(strengthOf({ ...member, stars }) * 10) / 10);
  assert.deepEqual(strengths, [10, 11.5, 12.5, 14, 16]);
  assert.equal(salaryOf('karen_dutra'), Math.round(110 * 1.5 * 0.85));
});

test('evoluir até 5 estrelas consome exatamente 10, 25, 50 e 100 fichas', () => {
  staff().addTokens('ana_prado', 185);
  for (const cost of Object.values(STAR_COST)) {
    const before = staff().members.ana_prado.tokens;
    assert.ok(staff().evolve('ana_prado', evolutionQuote(staff().members.ana_prado, 0)!).ok);
    assert.equal(before - staff().members.ana_prado.tokens, cost);
  }
  assert.deepEqual([staff().members.ana_prado.stars, staff().members.ana_prado.tokens], [5, 0]);
  assert.equal(evolutionQuote(staff().members.ana_prado, 0), null);
});

test('gemas só completam: usam fichas e coringas antes, e nunca pagam tudo', () => {
  useGameStore.setState({ gems: 100 });
  const quote = () => evolutionQuote(staff().members.ana_prado, staff().wildcardTokens)!;
  assert.equal(staff().evolve('ana_prado', quote()).ok, false, 'sem nenhuma ficha');
  staff().addTokens('ana_prado', 4);
  staff().addWildcards(3);
  assert.deepEqual(quote(), { tokens: 4, wildcards: 3, gems: 3 * GEMS_PER_TOKEN });
  const seen = quote();
  staff().addTokens('ana_prado', 1);
  assert.equal(staff().evolve('ana_prado', seen).ok, false, 'o custo mostrado mudou');
  assert.equal(game().gems, 100);
  assert.ok(staff().evolve('ana_prado', quote()).ok);
  assert.deepEqual([game().gems, staff().wildcardTokens, staff().members.ana_prado.tokens], [100 - 2 * GEMS_PER_TOKEN, 0, 0]);
});

test('funcionário repetido vira fichas; ocupado não pega outra tarefa', () => {
  staff().recruit('ana_prado');
  assert.equal(staff().members.ana_prado.tokens, STAFF_RULES.duplicateTokens);
  assert.ok(staff().assign(['ana_prado'], 'on_call', 0).ok);
  assert.equal(staff().assign(['beto_lima', 'ana_prado'], 'patrolling', 0).ok, false);
  assert.equal(staff().members.beto_lima.status, 'idle', 'ou vão todos ou nenhum');
  assert.equal(staff().rest('ana_prado', NOW).ok, false);
  assert.equal(staff().assign(['yara_trovao'], 'on_call', 0).ok, false, 'não contratada');
});

test('salas de apoio mudam descanso, treino e recuperação', () => {
  assert.equal(staff().train('ana_prado', NOW).ok, false, 'sem Academia');
  staff().tire(['ana_prado'], 50);
  map().setSlot('slot_1', { owned: true, room: 'kitchen', readyAt: null });
  map().setSlot('slot_2', { owned: true, room: 'gym', readyAt: null });
  map().setSlot('slot_3', { owned: true, room: 'infirmary', readyAt: null });
  staff().rest('ana_prado', NOW);
  staff().train('beto_lima', NOW);
  staff().injure('carla_nunes', NOW);
  const { members } = staff();
  assert.deepEqual([members.ana_prado, members.beto_lima, members.carla_nunes].map((m) => (m.busyUntil! - NOW) / MIN), [5, 3, 8.1]);
  staff().advanceStaff(NOW + 10 * MIN);
  assert.deepEqual([staff().members.ana_prado.energy, staff().members.beto_lima.trainedStrength, staff().members.carla_nunes.status], [100, 1, 'idle']);
});

// ---- frota ----
test('veículo em serviço, em manutenção ou ônibus não pode ser despachado', () => {
  assert.ok(fleet().dispatchVehicle('vehicle_1', 'on_call').ok);
  assert.equal(fleet().dispatchVehicle('vehicle_1', 'on_patrol').ok, false);
  assert.equal(fleet().returnVehicle('vehicle_1', 1, NOW, () => 0), true);
  assert.equal(fleet().dispatchVehicle('vehicle_1', 'on_call').ok, false);
  fleet().advanceFleet(NOW + 4 * MIN);
  assert.ok(fleet().dispatchVehicle('vehicle_1', 'on_call').ok);
  assert.equal(fleet().dispatchVehicle('vehicle_3', 'on_call').ok, false);
});

test('comprar viatura cobra e respeita as vagas do pátio', () => {
  useGameStore.setState({ money: 6000 });
  assert.equal(fleet().buyVehicle('tactical').ok, false);
  assert.ok(fleet().buyVehicle('rapid_response').ok);
  assert.ok(fleet().buyVehicle('patrol').ok);
  assert.equal(game().money, 0);
  useGameStore.setState({ money: 99_999 });
  assert.ok(fleet().buyVehicle('patrol').ok, 'a quinta: o ônibus não conta');
  assert.equal(fleet().buyVehicle('patrol').ok, false);
});

// ---- patrulhas e chamados ----
test('patrulha: ciclos de 5 a 10 min, paga dinheiro e ordem, e 10% de chance de pista', () => {
  for (const [roll, length] of [[0, 5], [0.999999, 10]] as const) {
    applySave(null);
    assert.ok(dispatch().startPatrol('vehicle_1', TEAM, NOW, () => roll).ok);
    assert.equal(Math.round((dispatch().patrols[0].endsAt - NOW) / MIN), length);
  }
  for (const [roll, clues] of [[0.0999, 1], [0.1, 0]] as const) {
    applySave(null);
    useDispatchStore.setState({ nextCallAt: Infinity });
    const money = game().money;
    dispatch().startPatrol('vehicle_1', TEAM, NOW, () => 0);
    dispatch().advanceDispatch(NOW + 5 * MIN, sequence(roll, 0.5, 0));
    assert.deepEqual([useWantedStore.getState().records.tito_moto.clues, dispatch().patrols[0].cycles, game().money - money, game().orderPoints],
      [clues, 1, Math.round(PATROL_RULES.reward.money * 1.1), Math.round(PATROL_RULES.reward.orderPoints * 1.1)]);
  }
});

test('depois de um dia fora, a patrulha rende até a energia acabar e a equipe volta descansada', () => {
  dispatch().startPatrol('vehicle_1', TEAM, NOW, () => 0);
  const money = game().money;
  advanceAll(NOW + 24 * 60 * MIN, () => 0.5);
  const cycles = STAFF_RULES.maxEnergy / PATROL_RULES.energyCost;
  assert.equal(game().money - money, cycles * 110);
  assert.deepEqual(dispatch().patrols, []);
  assert.deepEqual([staff().members.ana_prado.status, staff().members.ana_prado.energy, fleet().vehicles[0].status], ['idle', 100, 'parked']);
  assert.equal(dispatch().calls.length, 1, 'sem pilha de chamados');
});

test('acelerador de testes encurta o ciclo', () => {
  useDebugStore.getState().setTimeScale(60);
  dispatch().startPatrol('vehicle_1', TEAM, NOW, () => 0);
  assert.equal(dispatch().patrols[0].endsAt - NOW, 5000);
});

test('todo chamado pede a equipe certa e, no começo do jogo, não fere ninguém, com qualquer sorteio', () => {
  CALL_TYPES.forEach((type, i) => {
    for (const roll of [0, 0.05, 0.5, 0.999]) {
      applySave(null);
      useDispatchStore.setState({ nextCallAt: Infinity, calls: [{ id: `call_${i}`, type, status: 'open', endsAt: NOW + MIN, vehicleId: null, officerIds: [] }] });
      const [call] = dispatch().calls;
      const { vehicles, officers } = CALLS[type];
      const reward = dispatchReward(type, vehicles ? 'vehicle_1' : null, TEAM.slice(0, officers));
      const vehicle = vehicles ? 'vehicle_1' : null;
      assert.equal(dispatch().dispatchCall(call.id, vehicle, ['ana_prado', 'beto_lima', 'carla_nunes'], NOW).ok, false, 'gente demais');
      const before = { ...game() };
      assert.ok(dispatch().dispatchCall(call.id, vehicle, TEAM.slice(0, officers), NOW).ok);
      dispatch().advanceDispatch(NOW + 3 * MIN, () => roll);
      for (const [key, value] of Object.entries(reward)) assert.equal(game()[key as keyof typeof reward] - before[key as keyof typeof reward], value, `${type} ${key}`);
      assert.ok(Object.values(staff().members).every((m) => m.status === 'idle'), type);
      assert.equal(staff().members.ana_prado.energy, 100 - (officers ? CALLS[type].energyCost : 0));
      assert.equal(fleet().vehicles[0].status, vehicles && roll < maintenanceChance('patrol', CALLS[type].wearRisk) ? 'maintenance' : 'parked');
      assert.equal(dispatch().reports.length, 1);
    }
  });
});

test('chamados acumulam até o limite e vencem sem resposta', () => {
  for (const at of [0, 5, 9.9]) dispatch().advanceDispatch(NOW + at * MIN, () => 0);
  assert.equal(dispatch().calls.length, CALL_RULES.maxOpen);
  const [first] = dispatch().calls;
  dispatch().advanceDispatch(NOW + 10 * MIN, () => 0);
  assert.ok(!dispatch().calls.some((c) => c.id === first.id));
  assert.equal(dispatch().dispatchCall(first.id, 'vehicle_1', TEAM, NOW).ok, false);
});

test('um chamado a cada 5 a 8 min, e um tipo só volta depois de 10 outros, mesmo ao recarregar', () => {
  for (const [roll, wait] of [[0, 5], [0.999999, 8]] as const) {
    applySave(null);
    dispatch().advanceDispatch(NOW, () => roll);
    assert.equal(Math.round((dispatch().nextCallAt - NOW) / MIN), wait);
  }
  for (const chief of [1, 5, 8, 13, 18]) for (const roll of [0, 0.5, 0.999999]) {
    applySave(null);
    useGameStore.setState({ reputation: reputationForChief(chief) });
    const types: string[] = [];
    for (let i = 0; i < 30; i++) {
      useDispatchStore.setState({ calls: [], nextCallAt: 0 });
      dispatch().advanceDispatch(NOW, () => roll);
      types.push(dispatch().calls[0].type);
      if (i === 10) applySave(parseSave(JSON.stringify(snapshot())));
    }
    types.forEach((type, i) => assert.ok(!types.slice(Math.max(0, i - CALL_RULES.noRepeat), i).includes(type), `${type} em ${i}`));
  }
});

test('save antigo, sem os últimos chamados, abre com a lista vazia', () => {
  const save = JSON.parse(JSON.stringify(snapshot()));
  delete save.dispatch.recentCalls;
  applySave(parseSave(JSON.stringify(save)));
  assert.deepEqual(dispatch().recentCalls, []);
});

test('sem viatura livre no pátio, só tocam chamados que não usam viatura', () => {
  useFleetStore.setState((s) => ({ vehicles: s.vehicles.map((v) => ({ ...v, status: 'on_patrol' as const })) }));
  const types = possibleCalls([]);
  assert.ok(types.length > 0 && types.every((t) => CALLS[t].vehicles === 0));
  assert.deepEqual(possibleCalls([...types].reverse()), [types.at(-1)], 'todos tocaram há pouco: volta o mais antigo');
});

test('faixas de reputação: os fáceis param, os novos chegam e sempre há o que tocar', () => {
  const at = (chief: number) => { useGameStore.setState({ reputation: reputationForChief(chief) }); return possibleCalls([]); };
  const chiefs = [1, 5, 8, 13, 18];
  const pools = chiefs.map(at);
  assert.equal(new Set(pools.flat()).size, CALL_TYPES.length, 'todo chamado toca em alguma faixa');
  pools.forEach((pool, i) => {
    assert.ok(pool.length > CALL_RULES.noRepeat, `faixa ${i + 1}: ${pool.length}`);
    assert.ok(pool.filter((t) => CALLS[t].vehicles === 0).length >= 5, `faixa ${i + 1} sem viatura`);
    // A tabela de ritmo conta com 8 de reputação por chamado, em média.
    const mean = pool.reduce((sum, t) => sum + CALLS[t].reward.reputation!, 0) / pool.length;
    assert.ok(mean >= 7 && mean <= 10, `faixa ${i + 1}: ${mean}`);
    if (i > 0) assert.ok(pool.filter((t) => !pools[i - 1].includes(t)).length >= 5, `novidades na faixa ${i + 1}`);
  });
  assert.ok(at(4).includes('roof_cat'));
  assert.ok(!at(5).includes('roof_cat'));
});

// ---- casos ----
const accept = (id: string) => { cases().receiveCase(id, NOW); cases().acceptCase(id, NOW); };

test('caso só muda de estado pelos caminhos permitidos', () => {
  const all: CaseStatus[] = ['new', 'accepted', 'in_progress', 'completed', 'failed', 'rejected', 'expired'];
  const allowed = all.flatMap((from) => all.filter((to) => canMove(from, to)).map((to) => `${from}>${to}`));
  assert.deepEqual(allowed, ['new>accepted', 'new>rejected', 'new>expired', 'accepted>in_progress', 'in_progress>completed', 'in_progress>failed']);
  cases().receiveCase('missing_bikes', NOW);
  cases().rejectCase('missing_bikes', NOW);
  assert.equal(cases().acceptCase('missing_bikes', NOW).ok, false);
});

test('no máximo 3 casos abertos: aceitar não abre lugar, encerrar sim, e chega um de cada vez', () => {
  useGameStore.setState({ calls: 1 });
  const arrive = (i: number) => cases().advanceCases(NOW + i * paceOf(1).caseInterval * MIN, () => 0.5);
  const queue = () => newCases(cases().records).map((r) => r.id);
  const ids = CASES.map((c) => c.id);
  for (let i = 0; i < CASES.length; i++) arrive(i);
  assert.deepEqual(queue(), ids.slice(0, CASE_RULES.maxOpen));
  cases().acceptCase(ids[0], NOW);
  arrive(CASES.length);
  assert.deepEqual(queue(), ids.slice(1, CASE_RULES.maxOpen), 'o aceito ainda ocupa lugar');
  cases().rejectCase(ids[1], NOW);
  cases().rejectCase(ids[2], NOW);
  arrive(CASES.length);
  arrive(CASES.length);
  assert.deepEqual(queue(), [ids[3]], 'dois lugares livres, mas só chega um por intervalo');
  assert.equal(cases().receiveCase('missing_bikes', NOW).ok, false);
});

test('prazo vencido vira expirado e continua no histórico', () => {
  cases().receiveCase('missing_bikes', NOW);
  useCaseStore.setState({ records: cases().records.map((r) => ({ ...r, decideBy: NOW + MIN })) });
  assert.equal(cases().acceptCase('missing_bikes', NOW + MIN).ok, false);
  cases().advanceCases(NOW + MIN, () => 0.5);
  assert.equal(cases().records[0].status, 'expired');
});

test('o telefone não adianta nada da investigação', () => {
  for (const config of CASES) {
    cases().receiveCase(config.id, NOW);
    const record = cases().records.at(-1)!;
    const phone = JSON.stringify(phoneView(record));
    for (const step of config.steps) for (const secret of [step.objective, ...step.clues.map((c) => c.text)]) assert.ok(!phone.includes(secret), secret);
    assert.ok(!phone.includes(config.description));
    const computer = computerView(record);
    assert.deepEqual([computer.description, computer.step, computer.clues], [null, null, []], 'antes de aceitar, o computador sabe o mesmo');
    assert.deepEqual({ ...computer, ...phoneView(record) }, computer);
  }
});

test('Caso Especial: exige Interrogatório, revela pistas aos poucos e premia no fim', () => {
  const heist = CASES.find((c) => c.id === 'museum_heist')!;
  ['yara_trovao', 'zeca_muralha', 'xavier_falcao'].forEach((id) => staff().recruit(id));
  accept(heist.id);
  assert.deepEqual(computerView(cases().records[0]).clues, []);
  assert.ok(cases().startStep(heist.id, ['xavier_falcao', 'ana_prado'], null, NOW).ok);
  assert.deepEqual(computerView(cases().records[0]).clues, [heist.steps[0].clues[0]], 'Sexto Sentido');
  cases().advanceCases(NOW + 7 * MIN, () => 0);
  assert.deepEqual(computerView(cases().records[0]).clues, heist.steps[0].clues);
  assert.match(computerView(cases().records[0]).step!.blockedBy!, /Interrogatório/);
  assert.equal(cases().startStep(heist.id, ['ana_prado'], null, NOW).ok, false);
  map().unlockZone('interrogation');
  map().setSlot('slot_1', { owned: true, room: 'armory', readyAt: null });
  assert.ok(cases().startStep(heist.id, ['ana_prado'], null, NOW).ok);
  cases().advanceCases(NOW + 5 * MIN, () => 0);
  useFleetStore.setState({ vehicles: [...fleet().vehicles, { id: 'vehicle_9', category: 'tactical', status: 'parked', capacityLevel: 0, busyUntil: null }] });
  const heroes = ['yara_trovao', 'zeca_muralha', 'xavier_falcao'];
  const started = cases().startStep(heist.id, heroes, 'vehicle_9', NOW);
  assert.deepEqual(started, { ok: true });
  const money = game().money;
  const { reward } = caseOf(cases().records[0]);
  cases().advanceCases(NOW + 60 * MIN, () => 0);
  assert.equal(cases().records[0].status, 'completed');
  assert.equal(game().money - money, reward.money);
  assert.ok(heroes.every((id) => staff().members[id].tokens === heist.tokens));
  assert.equal(activeCases(cases().records).length, 0);
});

test('operação que falha encerra o caso e pode ferir, mas ninguém some da equipe', () => {
  accept('stolen_cars');
  useCaseStore.setState({ records: cases().records.map((r) => ({ ...r, step: 1 })) });
  assert.ok(cases().startStep('stolen_cars', TEAM, 'vehicle_1', NOW).ok);
  const money = game().money;
  // Falha; a viatura não quebra; não é crítica; o 1º se fere (0 < 50%, sem imunidade) e o 2º escapa.
  cases().advanceCases(NOW + 4 * MIN, sequence(0.999, 0.999, 0.9, 0, 0.5, 0.9));
  assert.equal(cases().records[0].status, 'failed');
  assert.equal(game().money, money);
  assert.deepEqual(TEAM.map((id) => [staff().members[id].status, staff().members[id].owned]), [['injured', true], ['idle', true]]);
  assert.equal(staff().assign(['ana_prado'], 'on_call', 0).ok, false);
});

test('bônus de equipe entram na chance de sucesso', () => {
  ['silvia_torres', 'tomas_galvao'].forEach((id) => staff().recruit(id));
  const step = { ...CASES.find((c) => c.id === 'museum_heist')!.steps[2], difficulty: 200 };
  const solo = teamStrength(['ana_prado'], 'operation');
  const led = teamStrength(['ana_prado', 'tomas_galvao'], 'operation') - teamStrength(['tomas_galvao'], 'operation');
  assert.ok(Math.abs(led - solo * 1.05) < 1e-9);
  const gain = successChance(step, 2, ['silvia_torres'], null) - successChance(step, 1, ['silvia_torres'], null);
  assert.ok(Math.abs(gain - 0.1) < 1e-9);
});

// ---- monetização ----
test('anúncios têm limite por tipo e voltam no dia seguinte', () => {
  const ads = () => useMonetizationStore.getState();
  for (let i = 0; i < AD_DAILY_LIMIT.fast_heal; i++) assert.equal(ads().registerAd('fast_heal', NOW), true);
  assert.equal(ads().registerAd('fast_heal', NOW), false);
  assert.equal(adsLeft(ads(), 'speed_build', NOW), AD_DAILY_LIMIT.speed_build);
  assert.equal(ads().registerAd('fast_heal', NOW + 24 * 60 * MIN), true);
});

// ---- o telefone toca mais cedo com o jogador parado ----
/** No capítulo 2, em que a espera é a normal. */
const quiet = (at: number, busy = false, chapter: 1 | 2 = 2) => {
  useGameStore.setState({ chapter });
  dispatch().ringWhenQuiet(busy, NOW + at * MIN, () => 0);
};

test('com 2 min sem nada para decidir, toca um chamado que a equipe livre atende', () => {
  useDispatchStore.setState({ nextCallAt: NOW + 8 * MIN });
  quiet(0);
  quiet(1.9);
  assert.equal(dispatch().calls.length, 0);
  quiet(2);
  const [call] = dispatch().calls;
  assert.equal(call.status, 'open');
  assert.equal(Math.round((dispatch().nextCallAt - NOW) / MIN), 7, 'o próximo conta a partir deste');
  quiet(5);
  assert.equal(dispatch().calls.length, 1, 'com um à espera, não toca outro antes da hora');
});

test('no capítulo 1, basta 1 min', () => {
  useDispatchStore.setState({ nextCallAt: NOW + 8 * MIN });
  quiet(0, false, 1);
  quiet(0.9, false, 1);
  assert.equal(dispatch().calls.length, 0);
  quiet(1, false, 1);
  assert.equal(dispatch().calls.length, 1);
});

test('caso ou captura à espera de decisão segura a contagem, que recomeça do zero', () => {
  useDispatchStore.setState({ nextCallAt: NOW + 60 * MIN });
  quiet(0);
  quiet(1.5, true);
  quiet(3);
  quiet(4.9);
  assert.equal(dispatch().calls.length, 0);
  quiet(5);
  assert.equal(dispatch().calls.length, 1);
});

test('sem policial livre, o toque adiantado não pede policial', () => {
  useStaffStore.setState((s) => ({ members: Object.fromEntries(Object.entries(s.members).map(([id, m]) => [id, { ...m, status: m.owned ? 'patrolling' : m.status }])) }));
  assert.ok(possibleCalls([], true).every((t) => CALLS[t].officers === 0));
  useFleetStore.setState((s) => ({ vehicles: s.vehicles.map((v) => ({ ...v, status: 'on_patrol' as const })) }));
  useDispatchStore.setState({ nextCallAt: NOW + 60 * MIN });
  quiet(0);
  quiet(3);
  assert.equal(dispatch().calls.length, 0, 'ninguém para mandar: não toca');
});

test('o relógio adianta o telefone, e o tempo com o jogo fechado não conta', () => {
  const save = () => useDispatchStore.setState({ calls: [], nextCallAt: NOW + 600 * MIN });
  save();
  advanceAll(NOW, () => 0.5);
  advanceAll(NOW + 2 * MIN, () => 0.5);
  assert.equal(dispatch().calls.length, 1);
  save();
  applySave(parseSave(JSON.stringify(snapshot())));
  advanceAll(NOW + 300 * MIN, () => 0.5);
  assert.equal(dispatch().calls.length, 0);
});
