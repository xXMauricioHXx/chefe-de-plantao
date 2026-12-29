// PROTOTYPE - NOT FOR PRODUCTION
import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CUSTODY } from '../src/config/economy.ts';
import { homeBlockGeometry } from '../src/components/scene/cityDecor.ts';
import { bus } from '../src/store/bus.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { nextArrival, useNpcStore } from '../src/store/npcStore.ts';
import { crossingsOf, pointAt, resetStreet, updateStreet, type Walker } from '../src/systems/street.ts';
import { inView, view } from '../src/systems/view.ts';

const DT = 1 / 30;
const look = (x: number, z: number, width: number, aspect: number) => Object.assign(view, { known: true, x, z, halfWidth: width / 2, halfHeight: (width * aspect) / 2 });

beforeEach(() => {
  useGameStore.getState().resetGame();
  useMapStore.getState().resetMap();
  useNpcStore.getState().resetNpcs();
  resetStreet();
});
afterEach(() => { view.known = false; });

/** Regras e calçada juntas, como em `NpcManager`. */
function frame() {
  const before = useNpcStore.getState().npcs;
  useNpcStore.getState().tick(DT, () => 0.4);
  const { car } = useNpcStore.getState();
  const left = before.filter((n) => n.kind === 'citizen' && n.state === 'despawned').map((n) => n.id);
  return updateStreet(DT, nextArrival(), left, [...crossingsOf(bus), ...(car ? crossingsOf(car, 0.5) : [])], inView);
}

test('calçada: ninguém aparece, some ou salta dentro da tela, com a câmera em qualquer canto', () => {
  useGameStore.setState({ money: 1e12 });
  for (let i = 0; i < 3; i++) { useGameStore.getState().upgradeRoomItem('reception_seats'); useGameStore.getState().upgradeRoomItem('reception_desks'); }
  // Celular em pé, no maior afastamento e no início; e computador, deitado.
  for (const [x, z, width, aspect] of [[13, 30, 26, 2.1], [0, 46, 36, 2.1], [24, 46, 36, 2.1], [12, 40, 36, 2.1], [0, 10, 36, 2.1], [24, 0, 36, 2.1], [12, 40, 36, 0.56], [6, 45, 9, 2.1]]) {
    look(x, z, width, aspect);
    let previous = new Map(frame().map((w) => [w.id, { x: w.x, z: w.z }]));
    for (let t = 0; t < 90; t += DT) {
      const walkers = frame();
      const now = new Map(walkers.map((w) => [w.id, { x: w.x, z: w.z }]));
      const inside = new Map(useNpcStore.getState().npcs.map((n) => [n.id, n]));
      const where = `câmera ${x}, ${z}, ${width} m`;
      for (const [id, p] of now) {
        const old = previous.get(id);
        if (old) assert.ok(Math.hypot(p.x - old.x, p.z - old.z) < 0.2, `${where}: ${id} saltou`);
        else if (Math.hypot(p.x - 8, p.z - 45) > 0.3) assert.ok(!inView(p.x + 0.5, p.z + 0.5), `${where}: ${id} surgiu em ${p.x}, ${p.z}`);
      }
      for (const [id, p] of previous) {
        if (now.has(id)) continue;
        const npc = inside.get(id);
        // Entrou na delegacia bem na hora; um atraso por causa de uma viatura é pequeno.
        if (npc) assert.ok(Math.hypot(p.x - npc.x, p.z - npc.z) < 6, `${where}: ${id} chegou longe da entrada`);
        else assert.ok(!inView(p.x + 0.5, p.z + 0.5, 1), `${where}: ${id} sumiu em ${p.x}, ${p.z}`);
      }
      assert.ok(walkers.length < 60, `${where}: ${walkers.length} na calçada`);
      previous = now;
    }
  }
});

test('calçada: ônibus e viatura nunca passam por cima de ninguém', () => {
  useGameStore.setState({ money: 1e12 });
  for (let i = 0; i < 3; i++) useGameStore.getState().upgradeRoomItem('reception_seats');
  look(12, 40, 36, 2.1);
  let crossings = 0;
  for (let t = 0; t < 400; t += DT) {
    const walkers = frame();
    const { car } = useNpcStore.getState();
    for (const v of [{ m: bus, half: 0, w: 1.3, l: 3.6 }, ...(car ? [{ m: car, half: 0.5, w: 1, l: 2.3 }] : [])]) {
      const [vx, vz] = [v.m.x + v.half, v.m.z + v.half];
      if (vz < 43 || vz > 50.4) continue;
      crossings++;
      for (const w of walkers) if (Math.abs(w.x + 0.5 - vx) < v.w + 0.25 && Math.abs(w.z + 0.5 - vz) < v.l + 0.25) assert.fail(`${t.toFixed(1)} s: ${w.id} em ${w.x}, ${w.z}`);
    }
  }
  assert.ok(crossings > 50, `só ${crossings} quadros de travessia; carros a cada ${CUSTODY.firstCar} s`);
});

test('calçada: o caminho não passa por dentro de postes, árvores nem prédios', () => {
  // De perto, os dois lados estão fora da tela, e os civis usam ambos.
  look(6, 45, 9, 2.1);
  const p = homeBlockGeometry().getAttribute('position');
  const solid = Array.from({ length: p.count }, (_, i) => ({ x: p.getX(i), y: p.getY(i), z: p.getZ(i) })).filter(({ y }) => y > 0.1 && y < 1.5);
  const routes = new Map<string, Walker>();
  for (let t = 0; t < 60; t += DT) for (const w of frame()) routes.set(JSON.stringify(w.route), w);
  assert.equal(routes.size, 8, 'dois lados, duas filas, ida e volta');
  for (const { route } of routes.values()) for (let far = 0; far < 280; far += 0.25) {
    const at = pointAt(route, far);
    for (const s of solid) if (Math.hypot(s.x - at.x - 0.5, s.z - at.z - 0.5) < 0.25) assert.fail(`${JSON.stringify(at)} bate em ${JSON.stringify(s)}`);
  }
});

test('vista: sem câmera tudo conta como visível; com ela, só o que está perto do centro', () => {
  assert.equal(inView(500, 500), true);
  look(10, 10, 20, 1);
  assert.deepEqual([inView(10, 10), inView(24, 10), inView(10, 40), inView(-20, -20)], [true, true, false, false]);
});
