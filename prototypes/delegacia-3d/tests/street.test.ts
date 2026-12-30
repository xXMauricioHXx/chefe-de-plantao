// PROTOTYPE - NOT FOR PRODUCTION
import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CUSTODY } from '../src/config/economy.ts';
import { homeBlockGeometry } from '../src/components/scene/cityDecor.ts';
import { bus } from '../src/store/bus.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { nextArrival, useNpcStore } from '../src/store/npcStore.ts';
import { bodyOf, crossingsOf, pointAt, resetStreet, stableOrder, updateStreet, type Walker } from '../src/systems/street.ts';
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
      const inside = new Map(useNpcStore.getState().npcs.map((n) => [bodyOf(n.id), n]));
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
  const near = new Map<string, typeof solid>();
  for (const s of solid) for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) { const key = `${Math.floor(s.x) + dx},${Math.floor(s.z) + dz}`; near.set(key, [...(near.get(key) ?? []), s]); }
  const routes = new Map<string, Walker>();
  for (let t = 0; t < 200; t += DT) for (const w of frame()) routes.set(JSON.stringify(w.route), w);
  assert.ok(routes.size > 60, `cada um na sua faixa: só ${routes.size} caminhos`);
  for (const { route } of routes.values()) for (let far = 0; far < 280; far += 0.25) {
    const at = pointAt(route, far);
    for (const s of near.get(`${Math.floor(at.x + 0.5)},${Math.floor(at.z + 0.5)}`) ?? []) if (Math.hypot(s.x - at.x - 0.5, s.z - at.z - 0.5) < 0.25) assert.fail(`${JSON.stringify(at)} bate em ${JSON.stringify(s)}`);
  }
});

/** Quem está à vista na calçada: quanto do tempo parado, o maior tempo parado, e se todos param juntos. */
function measure(seconds: number) {
  const last = new Map<string, { x: number; z: number; still: number }>();
  let seen = 0, stopped = 0, longest = 0, frozen = 0, frames = 0;
  const speeds = new Set<number>(), headings = new Set<string>();
  for (let t = 0; t < seconds; t += DT) {
    const out = frame().filter((w) => inView(w.x + 0.5, w.z + 0.5));
    let moving = 0;
    for (const w of out) {
      const old = last.get(w.id);
      const v = old ? Math.hypot(w.x - old.x, w.z - old.z) / DT : 1;
      const still = v < 0.05 ? (old?.still ?? 0) + DT : 0;
      last.set(w.id, { x: w.x, z: w.z, still });
      seen++;
      if (still > 0) stopped++; else { moving++; speeds.add(Math.round(v * 10)); headings.add(w.angle > 0 ? 'leste' : 'oeste'); }
      longest = Math.max(longest, still);
    }
    if (out.length > 2) { frames++; if (moving === 0) frozen++; }
  }
  return { stopped: stopped / seen, longest, frozen: frozen / frames, speeds: speeds.size, headings: headings.size };
}

test('calçada: cada um anda no seu passo, e a Recepção cheia não congela a rua', () => {
  for (const seats of [0, 3]) {
    useNpcStore.getState().resetNpcs();
    resetStreet();
    useGameStore.getState().resetGame();
    useGameStore.setState({ money: 1e12 });
    // Muitas cadeiras e um balcão só: a porta vive cheia.
    for (let i = 0; i < seats; i++) useGameStore.getState().upgradeRoomItem('reception_seats');
    look(12, 40, 36, 2.1);
    const m = measure(300);
    if (process.env.SHOW) console.log(seats, m);
    assert.ok(m.stopped < 0.1, `${Math.round(m.stopped * 100)}% do tempo parados`);
    assert.ok(m.longest < 9, `alguém ficou ${m.longest.toFixed(1)} s parado`);
    assert.equal(m.frozen, 0, 'todos pararam ao mesmo tempo');
    assert.ok(m.speeds > 5 && m.headings === 2, `${m.speeds} passos, ${m.headings} sentidos`);
  }
});

test('calçada: quem vem para a delegacia nunca volta para trás, chega ou passa reto', () => {
  useGameStore.setState({ money: 1e12 });
  for (let i = 0; i < 3; i++) useGameStore.getState().upgradeRoomItem('reception_seats');
  look(12, 40, 36, 2.1);
  const seen = new Map<string, { x: number; z: number; dx: number; dz: number }>();
  let came = 0, passed = 0;
  const coming = new Set<string>();
  for (let t = 0; t < 300; t += DT) {
    const walkers = frame();
    const inside = new Set(useNpcStore.getState().npcs.map((n) => bodyOf(n.id)));
    const street = new Map(walkers.map((w) => [w.id, w]));
    for (const id of coming) {
      if (street.get(id)?.leaving === false) continue;
      coming.delete(id);
      if (inside.has(id)) came++;
      else { assert.ok(street.get(id)?.leaving, `${id} sumiu antes de chegar`); passed++; }
    }
    for (const w of walkers) {
      if (!w.leaving) coming.add(w.id);
      const old = seen.get(w.id);
      const dx = old ? w.x - old.x : 0, dz = old ? w.z - old.z : 0;
      if (Math.hypot(dx, dz) < 0.005) { if (!old) seen.set(w.id, { x: w.x, z: w.z, dx: 0, dz: 0 }); continue; }
      // Quem saiu da delegacia vem de dentro: o trecho da porta não conta.
      if (old && w.z > 45.3) assert.ok(dx * old.dx + dz * old.dz >= -1e-6, `${t.toFixed(1)} s: ${w.id} voltou para trás em ${w.x}, ${w.z}`);
      seen.set(w.id, { x: w.x, z: w.z, dx, dz });
    }
  }
  assert.ok(came > 40, `só ${came} chegaram; ${passed} passaram reto`);
  if (process.env.SHOW) console.log({ came, passed });
});

test('calçada: entrar ou sair não muda a ordem de quem já está em cena', () => {
  look(12, 40, 36, 2.1);
  let order: string[] = [];
  for (let t = 0; t < 120; t += DT) {
    const next = stableOrder(order, [...frame(), ...useNpcStore.getState().npcs]).map(([body]) => body);
    assert.equal(new Set(next).size, next.length, 'ninguém em dobro');
    const stayed = new Set(next);
    assert.deepEqual(next.slice(0, order.filter((b) => stayed.has(b)).length), order.filter((b) => stayed.has(b)));
    order = next;
  }
});

test('vista: sem câmera tudo conta como visível; com ela, só o que está perto do centro', () => {
  assert.equal(inView(500, 500), true);
  look(10, 10, 20, 1);
  assert.deepEqual([inView(10, 10), inView(24, 10), inView(10, 40), inView(-20, -20)], [true, true, false, false]);
});
