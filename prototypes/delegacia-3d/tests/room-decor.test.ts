// PROTOTYPE - NOT FOR PRODUCTION
import test from 'node:test';
import assert from 'node:assert/strict';
import type { BufferGeometry } from 'three';
import { CONFIG } from '../src/config/game.ts';
import { FLEET_YARD, ZONES } from '../src/config/zones.ts';
import { counterDetails, receptionDecor, waitingChairs } from '../src/components/scene/receptionDecor.ts';
import { CHIEF_STOPS, chiefDecor } from '../src/components/scene/chiefDecor.ts';
import { INTERROGATION_LANE, INTERROGATION_STOPS, interrogationDecor } from '../src/components/scene/interrogationDecor.ts';
import { bookingDecor, bookingStations } from '../src/components/scene/bookingDecor.ts';
import { FIXTURES, SLOTS } from '../src/config/waypoints.ts';
import { KITCHEN_STATIONS, kitchenDecor } from '../src/components/scene/kitchenDecor.ts';
import { cellGeometry, CELLS, custodyDecor } from '../src/components/scene/cellDecor.ts';
import { RADIO_STATIONS, radioDecor } from '../src/components/scene/radioDecor.ts';
import { DETECTIVE_STATIONS, detectiveDecor } from '../src/components/scene/detectiveDecor.ts';
import { EVIDENCE_STATIONS, evidenceDecor, SEIZED_MODELS } from '../src/components/scene/evidenceDecor.ts';
import { SEIZED_KINDS } from '../src/config/seizures.ts';
import { ARMORY_STATIONS, armoryDecor } from '../src/components/scene/armoryDecor.ts';
import { GYM_STATIONS, gymDecor, TRAINING_SPOTS } from '../src/components/scene/gymDecor.ts';
import { INFIRMARY_STATIONS, infirmaryDecor } from '../src/components/scene/infirmaryDecor.ts';
import { LAB_STATIONS, labDecor } from '../src/components/scene/labDecor.ts';
import { HELIPAD_STATIONS, helipadDecor } from '../src/components/scene/helipadDecor.ts';
import { corridorDecor } from '../src/components/scene/corridorDecor.ts';
import { workshopDecor } from '../src/components/scene/workshopDecor.ts';
import { generateCar } from '../src/components/scene/carGenerator.ts';
import { FLEET_CARS } from '../src/components/scene/carPresets.ts';
import { propKit } from '../src/components/scene/propKit.ts';
import { buildGrid, isDoor, tileIndex } from '../src/store/grid.ts';

const vertices = (g: BufferGeometry) => Array.from({ length: g.attributes.position.count }, (_, i) => ({
  x: g.attributes.position.getX(i), y: g.attributes.position.getY(i), z: g.attributes.position.getZ(i),
}));

const ROOMS = [
  { id: 'reception', name: 'Recepção', draws: [receptionDecor] },
  { id: 'booking', name: 'Fichamento', draws: [bookingDecor, () => bookingStations(3)] },
] as const;

for (const { id, name, draws } of ROOMS) test(`${name}: o cenário fica dentro da sala e não invade o meio de nenhum tile em que se anda`, () => {
  const tiles = buildGrid(ZONES, new Map(FIXTURES.flatMap((f) => f.tiles.map((t) => [tileIndex(t.x, t.z), f.id] as const))));
  const b = ZONES.find((z) => z.id === id)!.bounds;
  const RUG = CONFIG.floorHeight + 0.03;
  for (const { x, y, z } of draws.flatMap((draw) => vertices(draw()))) {
    assert.ok(x >= b.xStart && x <= b.xEnd && z >= b.zStart && z <= b.zEnd, `fora da sala: ${x}, ${z}`);
    const middle = Math.abs(x - Math.floor(x) - 0.5) < 0.35 && Math.abs(z - Math.floor(z) - 0.5) < 0.35;
    assert.ok(y <= RUG || !middle || !tiles[tileIndex(Math.floor(x), Math.floor(z))].walkable, `no caminho: ${x}, ${y}, ${z}`);
  }
});

test('Sala do Chefe: o cenário fica dentro da sala e deixa livres a porta e os pontos em que o chefe para', () => {
  const { bounds: b, doors } = ZONES.find((z) => z.id === 'chief_office')!;
  const free = [{ x: doors[0].x + 0.5, z: doors[0].z + 0.5 }, ...CHIEF_STOPS];
  for (const { x, y, z } of vertices(chiefDecor())) {
    assert.ok(x >= b.xStart && x <= b.xEnd && z >= b.zStart && z <= b.zEnd, `fora da sala: ${x}, ${z}`);
    if (y > CONFIG.floorHeight + 0.03) assert.ok(free.every((f) => Math.hypot(x - f.x, z - f.z) > 0.3), `no caminho: ${x}, ${y}, ${z}`);
  }
});

test('Interrogatório: o cenário fica dentro da sala e deixa livres a porta e o caminho do investigador', () => {
  const { bounds: b, doors } = ZONES.find((z) => z.id === 'interrogation')!;
  // Ele sai de cada parada até a faixa, anda por ela e entra na próxima.
  const walk = INTERROGATION_STOPS.flatMap((s) => Array.from({ length: 11 }, (_, i) => ({ x: s.x, z: s.z + ((INTERROGATION_LANE - s.z) * i) / 10 })));
  const free = [{ x: doors[0].x + 0.5, z: doors[0].z + 0.5 }, ...walk];
  for (const { x, y, z } of vertices(interrogationDecor())) {
    assert.ok(x >= b.xStart && x <= b.xEnd && z >= b.zStart && z <= b.zEnd, `fora da sala: ${x}, ${z}`);
    assert.ok(y <= CONFIG.floorHeight + CONFIG.wall.height, `acima da parede: ${x}, ${y}, ${z}`);
    if (y > CONFIG.floorHeight + 0.03) assert.ok(free.every((f) => Math.hypot(x - f.x, z - f.z) > 0.3), `no caminho: ${x}, ${y}, ${z}`);
  }
});

test('os três lugares de foto ficam lado a lado na parede do fundo', () => {
  const spots = SLOTS.filter((s) => s.type === 'booking');
  assert.equal(new Set(spots.map((s) => s.z)).size, 1);
  assert.deepEqual(spots.slice(1).map((s, i) => s.x - spots[i].x), [2, 2]);
});

test('cada compra de balcão ou de cadeiras acrescenta peças', () => {
  for (const draw of [counterDetails, waitingChairs]) {
    const counts = [1, 2, 3].map((n) => draw(n).attributes.position.count);
    assert.ok(counts[0] > 0 && counts[1] > counts[0] && counts[2] > counts[1], counts.join());
  }
});

for (const [name, draw] of [['Cozinha', kitchenDecor], ['Arsenal', armoryDecor], ['Academia', gymDecor], ['Enfermaria', infirmaryDecor], ['Laboratório', labDecor]] as const) test(`${name}: em qualquer espaço livre, o cenário cabe na sala, não tapa a porta e mantém o item principal`, () => {
  const slots = ZONES.filter((z) => z.kind === 'support_slot' && !z.fixedRoom);
  assert.equal(slots.length, 5);
  for (const zone of slots) {
    const b = zone.bounds;
    const points = vertices(draw(zone));
    assert.ok(points.length > 300, `${zone.id}: vazio`);
    for (const { x, z } of points) {
      assert.ok(x >= b.xStart && x <= b.xStart + 1 && z >= b.zStart && z <= b.zEnd, `${zone.id}, fora da faixa: ${x}, ${z}`);
      assert.ok(zone.doors.every((d) => Math.abs(x - d.x - 0.5) > 0.45 || Math.abs(z - d.z - 0.5) > 0.45), `${zone.id}, na porta: ${x}, ${z}`);
    }
  }
});

test('salas de apoio: cada nível de equipamento acrescenta peças', () => {
  for (const [id, draw] of Object.entries({ ...KITCHEN_STATIONS, ...RADIO_STATIONS, ...DETECTIVE_STATIONS, ...EVIDENCE_STATIONS, ...ARMORY_STATIONS, ...GYM_STATIONS, ...INFIRMARY_STATIONS, ...HELIPAD_STATIONS })) {
    const counts = [1, 2, 3].map((level) => { const k = propKit(); draw(k, level); return k.build().attributes.position.count; });
    assert.ok(counts[1] > counts[0] && counts[2] > counts[1], `${id}: ${counts}`);
  }
});

// `stands`: paradas de quem trabalha na sala, em STAND (SupportRoomProps.tsx).
const WEST_ROOMS = [
  { name: 'Central de Rádio', id: 'slot_radio', decor: radioDecor, stations: RADIO_STATIONS, stands: { radio_console: 1.55, phone_lines: 1.5, city_map: 1 } },
  { name: 'Detetives', id: 'slot_detectives', decor: detectiveDecor, stations: DETECTIVE_STATIONS, stands: { clue_board: 1, profiles: 1.2, detective_desks: 1.95 } },
  { name: 'Provas', id: 'slot_evidence', decor: evidenceDecor, stations: EVIDENCE_STATIONS, stands: { shelves: 1.3, seal_desk: 1.7, evidence_locker: 1.2 } },
] as const;

for (const { name, id, decor, stations, stands } of WEST_ROOMS) test(`${name}: o cenário cabe na sala e nenhum equipamento chega ao lugar de quem o usa`, () => {
  const zone = ZONES.find((z) => z.id === id)!;
  const b = zone.bounds;
  for (const { x, y, z } of vertices(decor(zone))) {
    assert.ok(x >= b.xStart && x <= b.xEnd && z >= b.zStart && z <= b.zEnd && y <= CONFIG.floorHeight + CONFIG.wall.height, `fora da sala: ${x}, ${y}, ${z}`);
    // Encostado na parede oeste ou na do fundo; no resto da sala, só o tapete.
    if (y > CONFIG.floorHeight + 0.03) assert.ok(x < b.xStart + 1.1 || z < b.zStart + 0.8, `no caminho: ${x}, ${y}, ${z}`);
  }
  for (const [key, draw] of Object.entries(stations)) {
    const stand = (stands as Record<string, number>)[key];
    const k = propKit();
    draw(k, 3);
    for (const { x, y, z } of vertices(k.build())) {
      assert.ok(Math.abs(x) < 1.46 && z >= 0 && y <= CONFIG.wall.height, `${key}, fora da estação: ${x}, ${y}, ${z}`);
      assert.ok(Math.hypot(x, z - stand) > 0.3, `${key}, no lugar de quem trabalha: ${x}, ${z}`);
    }
  }
});

test('Heliponto: tudo cabe na sala, o helicóptero não toca o cenário nem o corredor de quem trabalha, e a porta fica livre', () => {
  const zone = ZONES.find((z) => z.id === 'slot_helipad')!;
  const b = zone.bounds;
  // Centro de cada estação e corredor, como em SupportRoomProps.tsx.
  const unit = (8 - 1.2) / 3.6;
  const centers = { helicopter: b.xStart + 0.6 + unit * 1.3, spotlight: b.xStart + 0.6 + unit * 3.1 };
  const back = b.zStart + CONFIG.wall.thickness;
  const decor = vertices(helipadDecor(zone));
  const solid = decor.filter((p) => p.y > CONFIG.floorHeight + 0.03);
  for (const p of decor) assert.ok(p.x >= b.xStart && p.x <= b.xEnd && p.z >= b.zStart && p.z <= b.zEnd, `cenário fora: ${p.x}, ${p.z}`);
  for (const p of solid) assert.ok(zone.doors.every((d) => Math.abs(p.x - d.x - 0.5) > 0.45 || Math.abs(p.z - d.z - 0.5) > 0.45), `na porta: ${p.x}, ${p.z}`);
  for (const [id, draw] of Object.entries(HELIPAD_STATIONS)) {
    const k = propKit();
    draw(k, 3);
    for (const p of vertices(k.build())) {
      const [x, z] = [p.x + centers[id as keyof typeof centers], p.z + back];
      assert.ok(x > b.xStart + CONFIG.wall.thickness && x < b.xEnd - CONFIG.wall.thickness && z >= back, `${id} na parede: ${x}, ${z}`);
      if (p.y > 0.05 && p.y < 1.6) assert.ok(p.z < 5.1, `${id} no corredor: ${p.z}`);
    }
  }
});

test('Provas: cada apreensão tem o seu desenho, cabe no lugar da prateleira e aparece quando é guardada', () => {
  for (const kind of SEIZED_KINDS) {
    const k = propKit();
    SEIZED_MODELS[kind](k);
    for (const { x, y, z } of vertices(k.build())) assert.ok(Math.abs(x) <= 0.29 && y >= -0.01 && y <= 0.5 && Math.abs(z) <= 0.28, `${kind}: ${x}, ${y}, ${z}`);
  }
  const count = (stored: number) => { const k = propKit(); EVIDENCE_STATIONS.shelves(k, 3, SEIZED_KINDS.slice(0, stored)); return k.build().attributes.position.count; };
  assert.equal(SEIZED_KINDS.length, 12);
  for (let i = 1; i <= 12; i++) assert.ok(count(i) > count(i - 1), `item ${i} não aparece`);
});

// Largura de cada estação no menor espaço (7 m) e onde para quem trabalha, em STAND (SupportRoomProps.tsx).
const QUARTER = (7 - 1.2) / 4;
const THIRD = (7 - 1.2) / 3;
const SMALLEST_ROOM = [
  { name: 'Arsenal', stations: ARMORY_STATIONS, places: { workbench: [QUARTER, 1.35], ammo_safe: [QUARTER, 1.2], vests: [QUARTER, 1], research: [QUARTER, 1.6] } },
  { name: 'Enfermaria', stations: INFIRMARY_STATIONS, places: { beds: [QUARTER * 2, 2.65], diagnosis: [QUARTER, 1.25], medicine: [QUARTER, 1.1] } },
  { name: 'Laboratório', stations: LAB_STATIONS, places: { microscope: [THIRD, 1.4], lab_computer: [THIRD, 1.5], flasks: [THIRD, 1] } },
] as const;
for (const { name, stations, places } of SMALLEST_ROOM) test(`${name}: no menor espaço, as estações não se sobrepõem nem chegam ao lugar de quem trabalha`, () => {
  for (const [id, draw] of Object.entries(stations)) {
    const [width, stand] = (places as unknown as Record<string, readonly [number, number]>)[id];
    const k = propKit();
    draw(k, 3);
    for (const { x, y, z } of vertices(k.build())) {
      assert.ok(Math.abs(x) <= width / 2 && z > -0.001 && y <= CONFIG.wall.height, `${id}, fora da estação: ${x}, ${y}, ${z}`);
      assert.ok(Math.hypot(x, z - stand) > 0.3, `${id}, no lugar de quem trabalha: ${x}, ${z}`);
    }
  }
});

test('Academia: no menor espaço, os aparelhos não se sobrepõem, e quem treina fica em cima da esteira ou fora dos aparelhos', () => {
  const SMALLEST = (7 - 1.2) / 3;
  for (const [id, draw] of Object.entries(GYM_STATIONS)) for (const level of [1, 2, 3]) {
    const k = propKit();
    draw(k, level);
    const points = vertices(k.build());
    for (const { x, y, z } of points) assert.ok(Math.abs(x) <= SMALLEST / 2 && z >= 0 && z <= 2.9 && y <= CONFIG.wall.height, `${id}, fora da estação: ${x}, ${y}, ${z}`);
    const spot = TRAINING_SPOTS[id as keyof typeof TRAINING_SPOTS](0, level);
    // Acima dos pés não pode haver nada a menos de 20 cm do meio do corpo.
    for (const { x, y, z } of points) assert.ok(y <= spot.y + 0.02 || Math.hypot(x - spot.x, z - spot.z) > 0.2, `${id} nível ${level}, em cima de quem treina: ${x}, ${y}, ${z}`);
  }
});

test('Corredor: em cada etapa, os enfeites ficam só na parte aberta, fora do caminho e longe das portas', () => {
  const furniture = new Map(FIXTURES.flatMap((f) => f.tiles.map((t) => [tileIndex(t.x, t.z), f.id] as const)));
  const counts = ([0, 2, 4] as const).map((reach) => {
    const zones = ZONES.map((z) => ({ ...z, isUnlocked: z.requiredStage <= reach }));
    const tiles = buildGrid(zones, furniture);
    const points = vertices(corridorDecor(reach));
    for (const { x, y, z } of points) {
      const [tx, tz] = [Math.min(Math.floor(x + 1e-4), 15), Math.floor(z + 1e-4)];
      const tile = tiles[tileIndex(tx, tz)];
      assert.ok(tile.zoneId === 'corridor_main' && !tile.locked && y <= CONFIG.floorHeight + CONFIG.wall.height, `etapa ${reach}, fora do corredor: ${x}, ${y}, ${z}`);
      const middle = Math.abs(x - tx - 0.5) < 0.35 && Math.abs(z - tz - 0.5) < 0.35;
      assert.ok(!middle || !tile.walkable, `etapa ${reach}, no caminho: ${x}, ${y}, ${z}`);
      if (tx === 10) assert.ok(!zones.some((zone) => isDoor(zone, 9, tz)), `etapa ${reach}, na frente de uma porta: ${x}, ${z}`);
    }
    return points.length;
  });
  assert.ok(counts[0] < counts[1] && counts[1] < counts[2], counts.join());
});

test('Celas: o cenário do corredor não invade o meio de nenhum tile em que se anda', () => {
  const tiles = buildGrid(ZONES);
  for (const { x, y, z } of vertices(custodyDecor())) {
    const tile = tiles[tileIndex(Math.floor(x), Math.floor(z))];
    assert.equal(tile.zoneId, 'cells', `fora das celas: ${x}, ${z}`);
    const middle = Math.abs(x - Math.floor(x) - 0.5) < 0.35 && Math.abs(z - Math.floor(z) - 0.5) < 0.35;
    assert.ok(y <= CONFIG.floorHeight + 0.03 || !middle || !tile.walkable, `no caminho: ${x}, ${y}, ${z}`);
  }
});

test('Celas: com três camas, ninguém para dentro de um móvel, e cada cama acrescenta peças', () => {
  for (const c of CELLS) {
    const spots = SLOTS.filter((s) => s.cell?.id === c.id);
    assert.equal(spots.length, 3);
    for (const { x, z } of vertices(cellGeometry(c, 3))) assert.ok(spots.every((s) => Math.hypot(x - s.x - 0.5, z - s.z - 0.5) > 0.3), `${c.id}: ${x}, ${z}`);
    const [a, b, d] = [1, 2, 3].map((beds) => cellGeometry(c, beds).attributes.position.count);
    assert.ok(a < b && b < d);
  }
});

test('Oficina: o cenário cabe no piso dela e qualquer viatura entra nas duas vagas sem bater em nada', () => {
  const b = FLEET_YARD.workshop;
  const cars = (['patrol', 'rapid_response', 'tactical'] as const).map((c) => generateCar(FLEET_CARS[c]).body.position);
  const halfWidth = Math.max(...cars.flatMap((p) => p.filter((_, i) => i % 3 === 0).map(Math.abs)));
  const halfLength = Math.max(...cars.flatMap((p) => p.filter((_, i) => i % 3 === 2).map(Math.abs)));
  const height = Math.max(...cars.flatMap((p) => p.filter((_, i) => i % 3 === 1)));
  assert.ok(halfWidth > 0.7 && halfLength > 1.5, `medidas da viatura: ${halfWidth}, ${halfLength}`);
  for (const { x, y, z } of vertices(workshopDecor())) {
    assert.ok(x >= b.xStart - 0.25 && x <= b.xEnd + 0.1 && z >= b.zStart - 0.1 && z <= b.zEnd, `fora da oficina: ${x}, ${z}`);
    // Os braços do elevador ficam rente ao chão, por baixo do carro; as vigas, acima dele.
    if (y < CONFIG.floorHeight + 0.17 || y >= CONFIG.floorHeight + height) continue;
    for (const s of FLEET_YARD.workshopSpots) {
      const inWay = Math.abs(x - (s.xStart + s.xEnd) / 2) < halfWidth && z > (s.zStart + s.zEnd) / 2 - halfLength;
      assert.ok(!inWay, `no caminho da viatura: ${x}, ${y}, ${z}`);
    }
  }
});
