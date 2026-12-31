// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CALL_RULES, CALL_TYPES, CALLS, PATROL_RULES } from '../src/config/calls.ts';
import { chiefLevel, reputationForChief } from '../src/config/economy.ts';
import { GEMS_PER_TOKEN } from '../src/config/monetization.ts';
import { HIRING, STAFF, type Rarity } from '../src/config/staff.ts';
import { useDebugStore } from '../src/store/debugStore.ts';
import { useDispatchStore, withBonus } from '../src/store/dispatchStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { availableStaff, evolutionBlock, evolutionQuote, hireCost, readyToEvolve, useStaffStore } from '../src/store/staffStore.ts';
import { applySave } from '../src/systems/persistence.ts';

const game = () => useGameStore.getState();
const staff = () => useStaffStore.getState();
const reputationFor = reputationForChief;

const dispatch = () => useDispatchStore.getState();
const tokens = (id: string) => staff().members[id].tokens;
const NOW = 1_800_000_000_000;
const MIN = 60_000;
/** Sorteio que nunca acha pista nem quebra a viatura. */
const lucky = () => 0.999;

beforeEach(() => {
  applySave(null);
  useDebugStore.setState({ timeScale: 1 });
  useDispatchStore.setState({ nextCallAt: Infinity });
});

test('contratar cobra o preço exato e a pessoa já pode trabalhar', () => {
  useGameStore.setState({ money: hireCost('elisa_moura') + 7, gems: 50 });
  assert.ok(staff().hire('elisa_moura').ok);
  assert.deepEqual([game().money, game().gems], [7, 50]);
  assert.ok(availableStaff().some((m) => m.id === 'elisa_moura'));
});

test('contratar sem dinheiro, ou quem já é da equipe, não cobra nada', () => {
  useGameStore.setState({ money: hireCost('elisa_moura') - 1 });
  assert.equal(staff().hire('elisa_moura').ok, false);
  assert.equal(staff().members.elisa_moura.owned, false);
  useGameStore.setState({ money: 100_000 });
  assert.equal(staff().hire('ana_prado').ok, false);
  assert.equal(staff().hire('ninguem').ok, false);
  assert.deepEqual([game().money, staff().members.ana_prado.tokens], [100_000, 0]);
});

test('cada raridade só é liberada no nível de chefe dela', () => {
  for (const [rarity, { chiefLevel }] of Object.entries(HIRING) as [Rarity, { chiefLevel: number }][]) {
    if (chiefLevel === 1) continue;
    const { id } = STAFF.find((s) => s.rarity === rarity)!;
    useGameStore.setState({ money: 1e9, reputation: reputationFor(chiefLevel) - 1 });
    assert.equal(staff().hire(id).ok, false, rarity);
    assert.equal(game().money, 1e9);
    useGameStore.setState({ reputation: reputationFor(chiefLevel) });
    assert.ok(staff().hire(id).ok, rarity);
  }
});

test('raridade maior sempre custa mais que a menor', () => {
  const costs = (rarity: Rarity) => STAFF.filter((s) => s.rarity === rarity).map((s) => hireCost(s.id));
  const order: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
  for (let i = 1; i < order.length; i++) assert.ok(Math.min(...costs(order[i])) > Math.max(...costs(order[i - 1])));
});

test('o motivo mostrado na tela é o mesmo que impede a evolução', () => {
  const ana = () => staff().members.ana_prado;
  const block = () => evolutionBlock(ana(), staff().wildcardTokens, game().gems);
  const agree = () => assert.equal(staff().evolve('ana_prado', evolutionQuote(ana(), staff().wildcardTokens)!).ok, false);
  staff().addTokens('ana_prado', 4);
  assert.match(block()!, /mais 1 ficha /);
  agree();
  staff().addTokens('ana_prado', 1);
  assert.match(block()!, /Gemas insuficientes/);
  agree();
  useGameStore.setState({ gems: 5 * GEMS_PER_TOKEN });
  assert.equal(block(), null);
  assert.equal(readyToEvolve(ana(), 0), false, 'gemas não contam como pronto');
  staff().addTokens('ana_prado', 5);
  assert.equal(readyToEvolve(ana(), 0), true);
  assert.equal(readyToEvolve({ ...ana(), owned: false }, 0), false);
});

test('chamado concluído dá fichas só a quem foi, e nenhuma gema', () => {
  for (const type of CALL_TYPES) {
    applySave(null);
    const team = ['ana_prado', 'beto_lima'].slice(0, CALLS[type].officers);
    useDispatchStore.setState({
      nextCallAt: Infinity, calls: [{ id: 'c', type, status: 'open', endsAt: NOW + 10 * MIN, vehicleId: null, officerIds: [] }],
    });
    assert.ok(dispatch().dispatchCall('c', CALLS[type].vehicles ? 'vehicle_1' : null, team, NOW).ok, type);
    assert.equal(tokens('ana_prado'), 0, 'só ao terminar');
    dispatch().advanceDispatch(NOW + 10 * MIN, lucky);
    dispatch().advanceDispatch(NOW + 20 * MIN, lucky);
    for (const id of ['ana_prado', 'beto_lima', 'carla_nunes']) assert.equal(tokens(id), team.includes(id) ? CALL_RULES.tokens : 0, `${type} ${id}`);
    assert.equal(game().gems, 0);
  }
});

test('patrulha dá fichas por ciclo completo, também com o jogo fechado', () => {
  assert.ok(dispatch().startPatrol('vehicle_1', ['ana_prado'], NOW, lucky).ok);
  dispatch().advanceDispatch(dispatch().patrols[0].endsAt, lucky);
  assert.equal(tokens('ana_prado'), PATROL_RULES.tokens);
  dispatch().stopPatrol(dispatch().patrols[0].id, NOW + 11 * MIN);
  assert.equal(tokens('ana_prado'), PATROL_RULES.tokens, 'ciclo interrompido não dá');

  applySave(null);
  useDispatchStore.setState({ nextCallAt: Infinity });
  assert.ok(dispatch().startPatrol('vehicle_1', ['ana_prado'], NOW, lucky).ok);
  const { money } = game();
  dispatch().advanceDispatch(NOW + 600 * MIN, lucky);
  const cycles = (game().money - money) / withBonus(PATROL_RULES.reward, 'vehicle_1', 'on_patrol').money!;
  assert.ok(cycles > 1);
  assert.equal(tokens('ana_prado'), cycles * PATROL_RULES.tokens);
});

test('nível do chefe: cada um pede 50 de reputação a mais que o anterior', () => {
  assert.deepEqual([1, 2, 3, 5].map(reputationForChief), [0, 50, 150, 500]);
  for (let level = 1; level <= 200; level++) {
    assert.equal(chiefLevel(reputationForChief(level)), level);
    assert.equal(chiefLevel(reputationForChief(level + 1) - 1), level);
  }
});

/** Imagem ainda não feita: a tela mostra a de reserva. Tirar daqui quando o arquivo chegar. */
test('todo funcionário tem retrato', () => {
  for (const { id } of STAFF) assert.ok(existsSync(new URL(`../src/assets/icons/staff_${id}.webp`, import.meta.url)), id);
});
