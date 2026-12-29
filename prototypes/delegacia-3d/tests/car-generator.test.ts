// PROTOTYPE - NOT FOR PRODUCTION
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR_EXTRAS, CAR_OPTIONS, CAR_RANGES, generateCar, type CarSpec } from '../src/components/scene/carGenerator.ts';
import { FLEET_CARS, parseCar, randomCar } from '../src/components/scene/carPresets.ts';

const size = (position: readonly number[], axis: number) => { const v = position.filter((_, i) => i % 3 === axis); return [Math.min(...v), Math.max(...v)]; };

function check(spec: CarSpec, name: string) {
  const car = generateCar(spec);
  for (const mesh of [car.body, car.axle]) {
    assert.equal(mesh.position.length, mesh.color.length * 9, name);
    assert.ok(mesh.position.every(Number.isFinite), `${name}: ponto inválido`);
    assert.ok(mesh.color.every((c) => /^#[0-9a-f]{6}$/i.test(c)), `${name}: cor inválida`);
  }
  assert.ok(car.body.color.length + car.axle.color.length * 2 < 2000, `${name}: triângulos demais`);
  assert.ok(size(car.body.position, 1)[0] > 0.05, `${name}: carroceria no chão`);
  const [left, right] = size(car.body.position, 0);
  assert.ok(Math.abs(left + right) < 0.12, `${name}: torto`);
  return car;
}

test('todo modelo, pintura, acessório e tamanho gera uma viatura válida', () => {
  const full = { ...randomCar(1), ...Object.fromEntries(CAR_EXTRAS.map((k) => [k, true])) } as CarSpec;
  for (const shape of CAR_OPTIONS.shape) for (const livery of CAR_OPTIONS.livery) check({ ...full, shape, livery }, `${shape} ${livery}`);
  for (const key of Object.keys(CAR_RANGES) as (keyof typeof CAR_RANGES)[]) for (const end of ['min', 'max'] as const) check({ ...full, [key]: CAR_RANGES[key][end] }, `${key} ${end}`);
  for (let seed = 1; seed <= 30; seed++) check(randomCar(seed), `semente ${seed}`);
  assert.deepEqual(generateCar(randomCar(5)), generateCar(randomCar(5)));
});

test('as viaturas do jogo cabem na vaga e só o ônibus não tem giroflex', () => {
  for (const [id, spec] of Object.entries(FLEET_CARS)) {
    const car = check(spec, id);
    const [back, front] = size(car.body.position, 2);
    const [left, right] = size(car.body.position, 0);
    const bus = id === 'transport_bus';
    assert.ok(front - back < (bus ? 6.5 : 5.3), `${id}: ${(front - back).toFixed(2)} m de comprimento`);
    assert.ok(right - left < (bus ? 2.8 : 2.4), `${id}: ${(right - left).toFixed(2)} m de largura`);
    assert.equal(car.siren === null, bus, id);
  }
});

test('a ficha em texto volta igual, e a que não faz sentido é recusada', () => {
  const spec = randomCar(9);
  assert.deepEqual(parseCar(JSON.stringify(spec)), spec);
  assert.equal(parseCar('{'), null);
  assert.equal(parseCar('null'), null);
  assert.equal(parseCar(JSON.stringify({ ...spec, shape: 'barco' })), null);
  assert.equal(parseCar(JSON.stringify({ ...spec, wheel: 'x' })), null);
});
