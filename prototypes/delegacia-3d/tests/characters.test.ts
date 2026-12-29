// PROTOTYPE - NOT FOR PRODUCTION
import test from 'node:test';
import assert from 'node:assert/strict';
import { chiefPerson, patientPerson, personOf, staffPerson } from '../src/components/scene/cast.ts';
import { generatePerson } from '../src/components/scene/personGenerator.ts';
import { PROFESSION, STAFF } from '../src/config/staff.ts';

const ids = Array.from({ length: 60 }, (_, n) => `citizen_${n}`);

test('todo funcionário tem a sua aparência, e nenhum é igual a outro', () => {
  const team = [chiefPerson, ...STAFF.map((m) => staffPerson(m.id))];
  assert.equal(new Set(team.map(({ seed: _, ...look }) => JSON.stringify(look))).size, team.length);
  assert.equal(new Set(team.map((p) => `${p.hairStyle} ${p.beard} ${p.colors.skin} ${p.colors.hair} ${p.colors.top} ${p.glasses}`)).size, team.length);
  for (const p of team) assert.ok(generatePerson(p).index.length / 3 < 2000);
  assert.throws(() => staffPerson('ninguem'));
});

test('o uniforme do funcionário segue a profissão', () => {
  for (const m of STAFF) {
    const p = staffPerson(m.id);
    assert.equal(p.hat === 'quepe', PROFESSION[m.role] === 'patrol', m.id);
    assert.equal(p.top === 'sobretudo' || p.top === 'jaleco', PROFESSION[m.role] === 'investigation', m.id);
    if (m.role === 'field_specialist') assert.ok(p.vest, m.id);
  }
});

test('no leito, a mesma pessoa com roupa de paciente', () => {
  const [well, ill] = [staffPerson('davi_rocha'), patientPerson('davi_rocha')];
  assert.deepEqual([ill.colors.skin, ill.colors.hair, ill.beard, ill.height], [well.colors.skin, well.colors.hair, well.beard, well.height]);
  assert.deepEqual([ill.hat, ill.belt, ill.badge], ['nenhum', false, false]);
});

test('o elenco é fixo e limitado, e quem chega em seguida é outra pessoa', () => {
  assert.equal(personOf('civil', 'citizen_7'), personOf('civil', 'citizen_7'));
  const people = ids.map((id) => personOf('civil', id));
  assert.equal(new Set(people).size, 24);
  people.slice(1).forEach((p, i) => assert.notDeepEqual(p, people[i]));
});

test('o procurado usa a cor dele', () => {
  const wanted = personOf('detento', 'detainee_3', '#123456');
  assert.deepEqual([wanted.colors.top, wanted.colors.bottom], ['#123456', '#123456']);
  assert.notEqual(personOf('detento', 'detainee_3').colors.top, '#123456');
});
