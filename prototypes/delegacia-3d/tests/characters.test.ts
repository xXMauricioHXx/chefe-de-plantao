// PROTOTYPE - NOT FOR PRODUCTION
import test from 'node:test';
import assert from 'node:assert/strict';
import { getCharacterAppearance, PALETTE, type CharacterRole } from '../src/components/scene/characterPresets.ts';

const ROLES: readonly CharacterRole[] = ['patrol', 'admin', 'investigation', 'tactical', 'civilian', 'inmate'];
const ids = Array.from({ length: 60 }, (_, n) => `citizen_${n}`);

test('a mesma pessoa tem sempre a mesma aparência', () => {
  for (const role of ROLES) assert.deepEqual(getCharacterAppearance(role, 'citizen_7'), getCharacterAppearance(role, 'citizen_7'));
});

test('cada função tem o seu uniforme, para qualquer pessoa', () => {
  const uniform = (role: CharacterRole, id: string) => { const { shirt, vest } = getCharacterAppearance(role, id); return `${shirt} ${vest}`; };
  const staff = ROLES.filter((r) => r !== 'civilian');
  for (const role of staff) assert.equal(new Set(ids.map((id) => uniform(role, id))).size, 1, role);
  assert.equal(new Set(staff.map((r) => uniform(r, 'a'))).size, staff.length);
  assert.equal(getCharacterAppearance('inmate', 'a').shirt, PALETTE.orange);
});

test('só a patrulha usa quepe e distintivo', () => {
  assert.deepEqual(ROLES.filter((r) => getCharacterAppearance(r, 'a').hasBadge), ['patrol']);
  assert.ok(ids.every((id) => getCharacterAppearance('patrol', id).hasCap));
});

test('os civis variam, e a pele não define o cabelo', () => {
  const looks = ids.map((id) => getCharacterAppearance('civilian', id));
  assert.ok(new Set(looks.map((l) => JSON.stringify(l))).size > 40);
  assert.ok(new Set(looks.map((l) => `${l.skin} ${l.hair}`)).size > 10);
});
