// PROTOTYPE - NOT FOR PRODUCTION
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXTRAS, generatePerson, OPTIONS, RANGES, type PersonSpec } from '../src/components/scene/personGenerator.ts';
import { parseSpec, randomPerson, ROLES } from '../src/components/scene/personPresets.ts';

function check(spec: PersonSpec, name: string) {
  const m = generatePerson(spec);
  const points = m.color.length;
  assert.equal(m.position.length, points * 3, name);
  assert.equal(m.joint.length, points * 3, name);
  assert.ok(m.position.every(Number.isInteger), `${name}: ponto inválido`);
  assert.ok(m.index.every((i) => i < points) && points < 65536, `${name}: faceta sem ponto`);
  assert.ok(m.color.every((c) => c < m.palette.length), `${name}: cor fora da paleta`);
  assert.ok(m.joint.every((v, i) => (i % 3 === 2 ? v >= 50 && v <= 100 : v >= 0 && v < 10)), `${name}: articulação inválida`);
  assert.ok(m.index.length / 3 < 2000, `${name}: ${m.index.length / 3} triângulos`);
  const heights = m.position.filter((_, i) => i % 3 === 1);
  assert.equal(Math.min(...heights), 0, `${name}: pé fora do chão`);
  return m;
}

test('toda função gera bonecos válidos, sempre iguais para a mesma semente', () => {
  for (const role of ROLES) for (let seed = 1; seed <= 12; seed++) {
    const m = check(randomPerson(role, seed), `${role} ${seed}`);
    if (seed === 1) assert.deepEqual(generatePerson(randomPerson(role, seed)), m);
  }
});

test('cada opção e cada ponta dos controles gera um boneco válido', () => {
  const base = { ...randomPerson('civil', 3), ...Object.fromEntries(EXTRAS.map((k) => [k, true])) };
  for (const key of Object.keys(OPTIONS) as (keyof typeof OPTIONS)[]) for (const value of OPTIONS[key]) check({ ...base, [key]: value }, `${key} ${value}`);
  for (const key of Object.keys(RANGES) as (keyof typeof RANGES)[]) for (const end of ['min', 'max'] as const) check({ ...base, [key]: RANGES[key][end] }, `${key} ${end}`);
});

test('a ficha em texto volta igual, e a que não faz sentido é recusada', () => {
  const spec = randomPerson('detetive', 9);
  assert.deepEqual(parseSpec(JSON.stringify(spec)), spec);
  assert.equal(parseSpec('{'), null);
  assert.equal(parseSpec('null'), null);
  assert.equal(parseSpec(JSON.stringify({ ...spec, top: 'armadura' })), null);
  assert.equal(parseSpec(JSON.stringify({ ...spec, colors: { ...spec.colors, skin: 'azul' } })), null);
});
