// PROTOTYPE - NOT FOR PRODUCTION
import test from 'node:test';
import assert from 'node:assert/strict';
import { BUS_ROUTE, CAR_ROUTE } from '../src/config/waypoints.ts';
import { CITY, TRAFFIC } from '../src/config/streets.ts';
import { CUSTODY } from '../src/config/economy.ts';
import { walk, type Mover } from '../src/store/npc.ts';
import { carPosition, createTraffic, greenAxis, stepTraffic, type Point, type TrafficCar } from '../src/systems/traffic.ts';

const LENGTHS = [4.3, 3.8, 4.5, 4.3, 5, 3.8, 5, 7.6];
const DT = 1 / 30;
const WIDTH = 1.9;

/** Meia medida do carro em x e z. */
const half = (c: TrafficCar) => (c.lane.axis === 'x' ? { x: c.length / 2, z: WIDTH / 2 } : { x: WIDTH / 2, z: c.length / 2 });
const overlap = (a: Point, ha: Point, b: Point, hb: Point) => Math.abs(a.x - b.x) < ha.x + hb.x && Math.abs(a.z - b.z) < ha.z + hb.z;

test('trânsito: em 10 minutos, nenhum carro bate em outro e todos continuam andando', () => {
  const traffic = createTraffic(LENGTHS);
  const travelled = traffic.cars.map(() => 0);
  for (let t = 0; t < 600; t += DT) {
    stepTraffic(traffic, DT, []);
    const at = traffic.cars.map(carPosition);
    traffic.cars.forEach((a, i) => {
      travelled[i] += a.v * DT;
      for (let j = i + 1; j < traffic.cars.length; j++) if (overlap(at[i], half(a), at[j], half(traffic.cars[j]))) assert.fail(`${t.toFixed(1)} s: carros ${i} e ${j} em ${JSON.stringify(at[i])}`);
    });
  }
  for (const [i, d] of travelled.entries()) assert.ok(d > 600 * TRAFFIC.speed * 0.3, `carro ${i} quase parado: ${d.toFixed(0)} m`);
});

test('trânsito: quem atravessa a rua oeste nunca encosta nas viaturas nem no ônibus, saiam quando saírem', () => {
  const BUS = { x: 3.6, z: 1.3 }, CAR = { x: 2.2, z: 1 };
  const routes = [
    { from: BUS_ROUTE.bay, path: BUS_ROUTE.exit, speed: CUSTODY.busSpeed, size: BUS },
    { from: { x: 16, z: 41.5 }, path: CAR_ROUTE.exit.map((p) => ({ x: p.x + 0.5, z: p.z + 0.5 })), speed: CUSTODY.carSpeed, size: CAR },
    { from: { x: 26, z: 41.5 }, path: [{ x: 26, z: 51 }, { x: -32, z: 51 }], speed: 10, size: CAR },
  ];
  const traffic = createTraffic(LENGTHS);
  // Saídas em instantes sempre diferentes do ciclo dos semáforos.
  for (let trip = 0; trip < 90; trip++) {
    const { from, path, speed, size } = routes[trip % 3];
    const m: Mover = { ...from, angle: 0, path: path.map((p) => ({ ...p })) };
    const wait = 3 + ((trip * 37) % 101) / 10;
    for (let t = 0; t < wait; t += DT) stepTraffic(traffic, DT, [m]);
    while (m.path.length > 0) {
      walk(m, speed * DT);
      stepTraffic(traffic, DT, [m]);
      if (m.z < 50) continue;
      for (const c of traffic.cars) if (overlap(carPosition(c), half(c), m, size)) assert.fail(`viagem ${trip}: carro em ${JSON.stringify(carPosition(c))}, viatura em ${m.x.toFixed(1)}, ${m.z.toFixed(1)}`);
    }
  }
});

test('trânsito: o verde alterna entre os sentidos, e os carros somem e voltam só fora da vista', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, t) => greenAxis(t)));
  assert.deepEqual(seen, new Set(['x', 'z', null]));
  const traffic = createTraffic(LENGTHS);
  let previous = traffic.cars.map(carPosition);
  for (let t = 0; t < 120; t += DT) {
    stepTraffic(traffic, DT, []);
    const now = traffic.cars.map(carPosition);
    now.forEach((p, i) => {
      if (Math.hypot(p.x - previous[i].x, p.z - previous[i].z) < 1) return;
      for (const q of [p, previous[i]]) assert.ok(q.x <= CITY.xStart + 1 || q.x >= CITY.xEnd - 1 || q.z <= CITY.zStart + 1 || q.z >= CITY.zEnd - 1, JSON.stringify(q));
    });
    previous = now;
  }
});
