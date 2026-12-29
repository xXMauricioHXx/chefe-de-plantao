// PROTOTYPE - NOT FOR PRODUCTION
import test from 'node:test';
import assert from 'node:assert/strict';
import { EAST_ROAD, LANES, NORTH_ROAD, POLICE_LANE_END, SOUTH_ROAD, WEST_ROAD } from '../src/config/streets.ts';
import { FLEET_YARD, GRID } from '../src/config/zones.ts';
import { blockGeometry, BLOCKS, homeBlockGeometry, roadGeometry } from '../src/components/scene/cityDecor.ts';

type Geometry = ReturnType<typeof blockGeometry>;
function* points(g: Geometry) {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) yield { x: p.getX(i), y: p.getY(i), z: p.getZ(i) };
}
const triangles = (g: Geometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

test('cidade: nada dos quarteirões invade a altura dos carros nas faixas', () => {
  for (const g of [...BLOCKS.map(blockGeometry), homeBlockGeometry()]) {
    for (const { x, y, z } of points(g)) {
      if (y < 0.1 || y > 3) continue;
      for (const lane of LANES) assert.ok(Math.abs((lane.axis === 'x' ? z : x) - lane.at) > 1.2, `${x}, ${y}, ${z}`);
      assert.ok(z < SOUTH_ROAD.from || z > POLICE_LANE_END, `faixa das viaturas: ${x}, ${y}, ${z}`);
    }
  }
});

test('cidade: o que fica na frente da câmera não tapa a rua das viaturas nem o pátio', () => {
  // Um ponto na altura h esconde o chão h metros atrás dele, em x e em z.
  for (const block of BLOCKS) {
    if (block.z.from !== SOUTH_ROAD.to && block.x.from !== EAST_ROAD.to) continue;
    for (const { x, y, z } of points(blockGeometry(block))) {
      if (block.z.from === SOUTH_ROAD.to) assert.ok(z - y >= POLICE_LANE_END, `${x}, ${y}, ${z}`);
      else assert.ok(x - y >= FLEET_YARD.bounds.xEnd, `${x}, ${y}, ${z}`);
    }
  }
});

test('cidade: o terreno da delegacia fica livre', () => {
  for (const { x, y, z } of points(homeBlockGeometry())) {
    if (y < 0.1) continue;
    assert.ok(x < GRID.xStart || x > GRID.xEnd || z < GRID.zStart || z > GRID.zEnd, `delegacia: ${x}, ${z}`);
    const b = FLEET_YARD.bounds;
    assert.ok(x < b.xStart || x > b.xEnd || z < b.zStart || z > b.zEnd, `pátio da frota: ${x}, ${z}`);
  }
  assert.ok(WEST_ROAD.to < GRID.xStart && NORTH_ROAD.to < GRID.zStart);
});

test('cidade: leve o bastante para celular', () => {
  const all = [...BLOCKS.map(blockGeometry), homeBlockGeometry(), roadGeometry()].map(triangles);
  const total = all.reduce((a, b) => a + b, 0);
  console.log('triângulos da cidade:', total, all.join(' '));
  assert.ok(total < 80_000, String(total));
});
