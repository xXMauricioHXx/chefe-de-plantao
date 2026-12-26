// PROTOTYPE - NOT FOR PRODUCTION
// The rules: rooms on a grid, suspects walking through them, cars, money and missions.
// No drawing here. The view reads S and the events in OUT.
'use strict';
const ROWS = 13, PLOTS = [13, 17, 21, 25], EX = 6, BX = 4; // the entrance is on the street side, at column EX; the back door at BX
const WORK = ['rec', 'fich', 'inter', 'cela'];
const CASE = ['Furto', 'Roubo', 'Tráfico', 'Quadrilha', 'Chefão'];
let S, OUT = []; // the run, and what just happened
const emit = (k, d) => { OUT.push({ k, ...d }); if (OUT.length > 200) OUT.shift(); };
const key = (x, y) => y * 32 + x;

function newRun() {
  S = { t: 0, cash: tune.start_cash, earned: 0, rate: 0, closed: 0, lost: 0, cols: PLOTS[0], nid: 1, rooms: [], people: [], cars: [], traf: [],
    nCars: 1, patrol: 0, train: 0, xp: 0, lvl: 1, ms: [], done: [], agents: [{ id: 'zeca', lv: 1, fi: 0, room: 0, rest: 0, busy: false }], recN: 0,
    op: null, opCd: 0, opLv: [1, 1, 1, 1], opsWon: 0, ops: 0, want: WANTED.map(() => 0), bus: { lv: 1, st: 'away', wait: tune.bus_cycle, x: -12, n: 0 },
    won: false, wonSeen: false, boost: 0, adCd: 0, styled: 0, n: [0, 0, 0, 0, 0], pays: [], calm: 0,
    calls: [], callLog: [], callT: tune.call_first, callN: 1, callsWon: 0, lastCall: '' };
  addRoom('rec', 5, 9, 0); addRoom('fich', 8, 5, 0); addRoom('cela', 5, 2, 0); addRoom('chefe', 2, 9, 0);
  layout(); S.cars.push(newCar(0, 0.5)); refill();
  return S;
}
function addRoom(type, x, y, rot) {
  const r = { id: S.nid++, type, x, y, rot, p: Array(type === 'cela' ? 3 : 1).fill(1), w: WORK.includes(type) ? [1] : [], lv: 1, slots: type === 'cela' ? 3 : 1, style: 0, line: [], inn: [], busy: 0, build: 0 };
  S.rooms.push(r); return r;
}

// ---- The floor plan ------------------------------------------------------------------------
const doorTile = r => { const [w, h] = dims(r.type, r.rot); return r.rot ? [r.x + w, r.y + Math.floor(h / 2)] : [r.x + Math.floor(w / 2), r.y + h]; };
const inRoom = (r, u, v) => r.rot ? [r.x + v, r.y + u] : [r.x + u, r.y + v]; // u along the door side, v from the back
function blockedBy(rooms) {
  const b = new Set();
  for (const r of rooms) { const [w, h] = dims(r.type, r.rot); for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) b.add(key(r.x + i, r.y + j)); }
  return b;
}
function field(tx, ty, blocked) { // steps to a tile, from every free one
  const f = new Map([[key(tx, ty), 0]]), q = [[tx, ty]];
  const free = (x, y) => (y === ROWS && x === EX) || (x >= 0 && y >= 0 && x < S.cols && y < ROWS && !blocked.has(key(x, y)));
  if (!free(tx, ty)) return new Map();
  for (let n = 0; n < q.length; n++) {
    const [x, y] = q[n], d = f.get(key(x, y)) + 1;
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (y === ROWS && b !== ROWS - 1) continue; if (b === ROWS && x !== EX) continue;
      if (free(a, b) && !f.has(key(a, b))) { f.set(key(a, b), d); q.push([a, b]); }
    }
  }
  return f;
}
function layout() { // after any change to the plan
  const b = blockedBy(S.rooms); S.exit = field(EX, ROWS, b); S.back = field(BX, 0, b);
  for (const r of S.rooms) {
    const [dx, dy] = doorTile(r); r.f = field(dx, dy, b);
    r.chain = [[dx, dy]]; // the line runs from the door back toward the entrance
    for (let i = 0, [x, y] = [dx, dy]; i < 12; i++) { const n = nextTile(S.exit, x, y); if (!n || n[1] === ROWS) break; r.chain.push(n); [x, y] = n; }
    const [w, h] = dims(r.type, r.rot); r.cx = r.x + w / 2; r.cy = r.y + h / 2; r.seats = r.w.length ? seatSpots(r) : [];
  }
  for (const r of S.rooms) r.coffee = Math.max(0, ...S.rooms.filter(c => c.type === 'copa' && !c.build && r.type !== 'copa' && r.type !== 'chefe' && Math.hypot(c.cx - r.cx, c.cy - r.cy) <= tune.copa_radius).map(c => (tune.copa_boost + tune.copa_boost_lv * (c.lv - 1)) * (1 + spec(c))));
}
function nextTile(f, x, y) {
  let best = f.get(key(x, y)), to = null;
  for (const [a, b] of [[x, y + 1], [x + 1, y], [x, y - 1], [x - 1, y]]) { const d = f.get(key(a, b)); if (d !== undefined && (best === undefined || d < best)) { best = d; to = [a, b]; } }
  return to;
}
function canPlace(type, x, y, rot, skip) { // '' when it fits, or why it does not
  const [w, h] = dims(type, rot), g = { type, x, y, rot }, rest = S.rooms.filter(r => r !== skip);
  if (x < 0 || y < 0 || x + w > S.cols || y + h > ROWS) return 'Fora da delegacia';
  const b = blockedBy(rest); for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if (b.has(key(x + i, y + j))) return 'Já tem uma sala aqui';
  const all = [...rest, g], nb = blockedBy(all);
  if (nb.has(key(EX, ROWS - 1))) return 'Bloqueia a entrada';
  if (nb.has(key(BX, 0)) && !blockedBy(S.rooms).has(key(BX, 0))) return 'Bloqueia a porta dos fundos';
  const ex = field(EX, ROWS, nb); if (S.exit.has(key(BX, 0)) && !ex.has(key(BX, 0))) return 'Fecha o caminho dos fundos';
  for (const r of all) if (!ex.has(key(...doorTile(r)))) return r === g ? 'A porta fica sem caminho' : 'Fecha o caminho de outra sala';
  return '';
}
function moveRoom(r, x, y, rot) {
  const old = r.inn.map(p => p.slot); r.x = x; r.y = y; r.rot = rot; layout();
  r.inn.forEach((p, i) => { const a = spot(r, old[i]); p.x = a[0]; p.y = a[1]; });
  emit('place', { r });
}

// ---- Prices and rates ------------------------------------------------------------------------
const miles = () => [tune.mile1, tune.mile2, tune.mile3, tune.mile4, tune.mile5];
const mult = lv => miles().filter(m => lv >= m).length;
// A room holds posts (p: desks, beds) and waiting benches (w), each with a level. lv is the best post's, slots their count.
const fixRoom = r => { r.slots = r.p.length; r.lv = Math.max(...r.p); };
const sum = a => a.reduce((n, v) => n + v, 0);
const roomPts = r => sum(r.p) - slotStart(r) + sum(r.w) - 1, ptsFor = l => tune.room_step * l * (l - 1) / 2; // upgrades bought, and those a room level asks
function rank(r) { if (!r.w.length) return r.lv; let l = 1; while (roomPts(r) >= ptsFor(l + 1)) l++; return l; } // the room's own level
const postPay = (r, i, l = r.p[i]) => tune[r.type + '_pay'] * (1 + tune.up_pay * (l - 1)) * tune.milestone_mult ** mult(l) * (1 + tune.room_bonus * (rank(r) - 1)) * (1 + spec(r));
const postSpeed = (r, l) => (1 + tune.up_speed * (l - 1)) * (1 + tune.train_step * S.train) * (1 + (r.coffee || 0)) * (1 + spec(r));
const postTime = (r, i, l = r.p[i]) => tune[r.type + '_time'] / postSpeed(r, l);
const roomFlow = r => r.p.reduce((n, _, i) => n + 1 / postTime(r, i), 0), roomGain = r => r.p.reduce((n, _, i) => n + postPay(r, i) / postTime(r, i), 0); // suspects and money a second, when full
const benchCalm = l => tune.bench_calm + tune.bench_calm_lv * (l - 1), benchWork = l => tune.bench_work + tune.bench_work_lv * (l - 1);
const upBase = r => tune[r.type + '_up'] / slotStart(r);
const upCost = (r, k = 'p', l = r.lv) => r.type === 'armas' ? tune.armas_up * tune.armas_growth ** (l - 1) : upBase(r) * (k === 'w' ? tune.bench_up : 1) * tune.up_growth ** (l - 1);
const lvMax = (r, k = 'p') => r.type === 'chefe' ? 1 : r.type === 'armas' ? 3 : k === 'w' ? tune.bench_max : 60;
const BENCHES = 4, spotMax = (r, k) => k === 'w' ? (r.w.length ? BENCHES : 0) : TYPES[r.type].max;
const spotOpen = (r, k, i) => k === 'w' ? i * tune.spot_step : 1 + (i - slotStart(r)) * tune.spot_step; // the room level that opens a spot
const spotCost = (r, k) => k === 'w' ? upBase(r) * tune.bench_buy * tune.slot_growth ** (r.w.length - 1) : slotCost(r);
const items = r => ['p', 'w'].flatMap(k => r[k].map((l, i) => ({ r, k, i, l })));
const slotStart = r => r.type === 'cela' ? 3 : 1;
const slotCost = r => tune[r.type + '_up'] * tune.slot_cost * tune.slot_growth ** (r.slots - slotStart(r));
const START = { rec: 1, fich: 1, cela: 1 };
const countOf = type => S.rooms.filter(r => r.type === type).length;
const ready = type => S.rooms.filter(r => r.type === type && !r.build);
const buildCost = type => tune[type + '_build'] * tune.build_growth ** (countOf(type) - (START[type] || 0));
const buildMax = type => ['chefe', 'armas', 'cozi', 'enf', 'acad'].includes(type) ? 1 : type === 'copa' ? 2 : 4;
const buildTime = type => tune[type + '_wait'];
const openAt = type => tune[type + '_open']; // the station level that opens each room
const unlocked = type => S.lvl >= openAt(type);
const arms = () => { const a = ready('armas')[0]; return a ? a.lv : 0; };
const plot = () => PLOTS.indexOf(S.cols); // how many plots were bought
const support = (type, base, step) => { const r = ready(type)[0]; return r ? (base + step * (r.lv - 1)) * (1 + spec(r)) : 0; };
const kitchen = () => support('cozi', tune.cozi_calm, tune.cozi_calm_lv), clinic = () => support('enf', tune.enf_heal, tune.enf_heal_lv), gym = () => support('acad', tune.acad_power, tune.acad_power_lv);
const patience = () => tune.patience * (1 + kitchen());
const officers = () => S.nCars * 2 + S.rooms.reduce((n, r) => n + (r.type === 'chefe' ? 0 : r.type === 'cela' ? 1 : r.slots), 0); // the chief is not on the payroll
const wages = () => officers() * tune.wage * (1 + tune.train_wage * S.train);
const carCost = () => tune.car_cost * tune.car_growth ** (S.nCars - 1);
const patrolCost = () => tune.patrol_cost * tune.patrol_growth ** S.patrol;
const busCost = () => tune.bus_cost * tune.bus_growth ** (S.bus.lv - 1);
const busSeats = () => Math.round(tune.bus_seats + 2 * (S.bus.lv - 1));
const trainCost = () => tune.train_cost * tune.train_growth ** S.train;
const isRed = r => r.line.length >= tune.line_red + Math.max(0, r.w.length - 1) || r.line.some(p => p.wait > patience() * 0.6);
function pay(n) { if (S.cash < n) { emit('no', {}); return false; } S.cash -= n; return true; }
const act = {
  up(r, k, i) { // one desk, bed or bench
    const l = r[k][i]; if (r.build || !l || l >= lvMax(r, k) || !pay(upCost(r, k, l))) return false; const a = rank(r); r[k][i]++; fixRoom(r); layout();
    emit(k === 'p' && mult(l + 1) > mult(l) && r.type !== 'armas' ? 'mile' : 'up', { r, l: l + 1 }); if (r.w.length && rank(r) > a) emit('rank', { r, l: rank(r) }); return true;
  },
  spot(r, k) { const i = r[k].length, a = rank(r); if (r.build || i >= spotMax(r, k) || a < spotOpen(r, k, i) || !pay(spotCost(r, k))) return false; r[k].push(1); fixRoom(r); emit('up', { r }); if (rank(r) > a) emit('rank', { r, l: rank(r) }); return true; },
  style(r, i) { if (r.style === i || !pay(tune.style_cost)) return false; r.style = i; r.styled = 1; S.styled = S.rooms.filter(q => q.styled).length; emit('style', { r }); return true; },
  build(type, x, y, rot) { if (!unlocked(type) || countOf(type) >= buildMax(type) || canPlace(type, x, y, rot) || !pay(buildCost(type))) return null; const r = addRoom(type, x, y, rot); r.build = r.wait = buildTime(type); layout(); emit('place', { r }); return r; },
  car() { if (S.nCars >= 4 || !pay(carCost())) return false; S.cars.push(newCar(S.nCars, 0.5)); S.nCars++; emit('up', {}); return true; },
  patrol() { if (!pay(patrolCost())) return false; S.patrol++; emit('up', {}); return true; },
  train() { if (!pay(trainCost())) return false; S.train++; emit('up', {}); return true; },
  bus() { if (!pay(busCost())) return false; S.bus.lv++; emit('up', {}); return true; },
  land() { const i = plot(); if (i >= 3 || S.lvl < tune['land_open' + i] || !pay(tune['land_cost' + i])) return false; S.cols = PLOTS[i + 1]; layout(); emit('land', {}); return true; },
  recruit() { // money only: a new agent, or tokens for one already here
    if (!pay(recruitCost())) return false; S.recN++;
    let x = rng() * RARITY.reduce((n, r, i) => n + tune['odds' + i], 0), k = 0; while (k < 3 && (x -= tune['odds' + k]) >= 0) k++;
    const pool = AGENTS.filter(a => a.rar === k), fresh = pool.filter(a => !owned(a.id)), from = fresh.length && rng() < 0.7 ? fresh : pool, d = from[Math.floor(rng() * from.length)], a = owned(d.id);
    if (a) a.fi += tune.dup_tokens; else S.agents.push({ id: d.id, lv: 1, fi: 0, room: 0, rest: 0, busy: false }); emit('agent', { id: d.id, dup: !!a }); return true;
  },
  agentUp(a) { if (a.lv >= tune.agent_max || a.fi < agentTokens(a) || !pay(agentCost(a))) return false; a.fi -= agentTokens(a); a.lv++; layout(); emit('up', { agent: a.id }); return true; },
  assign(a, r) { if (a.busy || (r && !fits(a, r.type))) return false; if (r) for (const o of S.agents) if (o.room === r.id) o.room = 0; a.room = r ? r.id : 0; layout(); emit('assign', { r }); return true; },
  op(kind, i, team) { // sends a team out; the odds are the ones on screen
    const o = opInfo(kind, i); if (S.op || S.opCd > 0 || !team.length || !team.every(a => goesOut(a) && free(a)) || opBlock(kind, i)) return false;
    const chance = chanceOf(team, o.d); for (const a of team) a.busy = true; S.op = { kind, i, team: team.map(a => a.id), t: o.time, T: o.time, chance }; layout();
    const c = newCar(4, 0); Object.assign(c, { kind: 'van', once: true, st: 'go', x: c.stop, y: ROWS + 1.75, op: 1 }); S.cars.push(c); S.ops++; emit('op', {}); return true;
  },
  finish(r) { r.build = Math.min(r.build, 0.01); },
  ad(kind) {
    S.adCd = tune.ad_cooldown;
    if (kind === 'boost') S.boost = tune.ad_boost_time;
    if (kind === 'free') { const r = S.rooms.filter(q => WORK.includes(q.type)).sort((a, b) => a.lv - b.lv)[0]; const i = r.p.indexOf(Math.min(...r.p)); r.p[i] = Math.min(lvMax(r), r.p[i] + 2); fixRoom(r); layout(); emit('up', { r }); }
  },
};

// ---- People ------------------------------------------------------------------------------------
function person(o) { const p = { id: S.nid++, x: 0, y: 0, dx: 0, dy: 1, moving: 0, lane: (rng() - 0.5) * 0.34, ...o }; S.people.push(p); return p; }
function goTo(p, x, y, dt, k) { // straight there; true on arrival
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy), s = tune.walk * (k || 1) * dt;
  if (d <= s) { p.x = x; p.y = y; return true; }
  p.x += dx / d * s; p.y += dy / d * s; p.dx = dx; p.dy = dy; p.moving = 0.12; return false;
}
function follow(p, f, dt, k) { // tile by tile along a field; true when on its last tile
  const x = Math.floor(p.x), y = Math.floor(p.y);
  if (!p.to) {
    if (f.get(key(x, y)) === 0) return true;
    let n = nextTile(f, x, y);
    if (!n) { let bd = 1e9; for (const [q] of f) { const a = q % 32, b = q >> 5, d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; n = [a, b]; } } } // a room landed on them: step out
    if (!n) return false; p.to = [n[0] + 0.5 + p.lane, n[1] + 0.5 + p.lane];
  }
  if (goTo(p, p.to[0], p.to[1], dt, k)) { p.to = null; return f.get(key(Math.floor(p.x), Math.floor(p.y))) === 0; }
  return false;
}
function spot(r, i) { return r.type === 'cela' ? inRoom(r, 0.42 + (i % 4) * 0.72, i < 4 ? 0.95 : 1.55) : inRoom(r, 0.5 + i, 1.52); }
function seatSpots(r) { // the benches stand against the room's front wall, on both sides of its door
  const D = Math.floor(TYPES[r.type].w / 2) + 0.5, b = blockedBy(S.rooms), doors = new Set(S.rooms.map(q => key(...doorTile(q)))), out = [];
  for (let k = 0; k < 5 && out.length < BENCHES; k++) for (const s of [-1, 1]) {
    const [x, y] = inRoom(r, D + s * (0.8 + k * 0.58), 2.32), t = key(Math.floor(x), Math.floor(y));
    if (out.length < BENCHES && x > 0.2 && y > 0.2 && x < S.cols - 0.2 && y < ROWS - 0.2 && !b.has(t) && !(doors.has(t) && t !== key(...doorTile(r))) && t !== key(EX, ROWS - 1) && t !== key(BX, 0)) out.push([x, y]);
  }
  for (let i = 2; out.length < BENCHES; i++) out.push(lineSpot(r, i)); return out;
}
function lineSpot(r, i) { const u = i * 0.55, k = Math.min(Math.floor(u), r.chain.length - 1), a = r.chain[k], b = r.chain[Math.min(k + 1, r.chain.length - 1)], t = u - Math.floor(u); return [a[0] + 0.5 + (b[0] - a[0]) * t, a[1] + 0.5 + (b[1] - a[1]) * t]; }
const STAGES = ['rec', 'fich', 'inter', 'cela'];
function sendNext(p) { // the quickest room of the next stage, counting the walk and the line
  while (p.stage < 4) {
    const type = STAGES[p.stage]; if (type === 'inter' && p.tier === 0) { p.stage++; continue; }
    let best = null, bt = 1e9;
    for (const r of S.rooms) if (r.type === type && !r.build) {
      const w = r.f.get(key(Math.floor(p.x), Math.floor(p.y))) ?? 30, coming = S.people.filter(q => q.room === r && q.st === 'walk').length;
      const e = w / tune.walk + (r.line.length + r.inn.length + coming) / roomFlow(r); if (e < bt) { bt = e; best = r; }
    }
    if (best) { p.room = best; p.st = 'walk'; p.wait = 0; p.to = null; return; }
    p.stage++;
  }
  close(p);
}
function gain(n, x, y) { n *= S.boost > 0 ? tune.ad_boost : 1; S.cash += n; S.earned += n; S.pays.push([S.t, n]); emit('cash', { n, x, y }); }
function close(p) {
  S.closed++; S.n[p.tier]++; p.to = null; p.free = true; addXp(1 + p.tier);
  p.st = S.back.has(key(Math.floor(p.x), Math.floor(p.y))) ? 'toback' : 'exit';
  for (const m of S.ms) { const M = mission(m.id); if (M.on && M.on(p)) m.p++; }
  if (p.want !== undefined) { const W = WANTED[p.want]; S.want[p.want] = 2; const n = tune['want' + p.want + '_cash']; S.cash += n; S.earned += n; addXp(tune.want_xp * (p.want + 1)); emit('wanted', { i: p.want, n, x: p.x, y: p.y }); if (W.boss) { S.won = true; emit('boss', { x: p.x, y: p.y }); } }
}
const YARD = new Set(['toback', 'yard']);
const inYard = () => S.people.reduce((n, p) => n + (YARD.has(p.st) ? 1 : 0), 0);
const keeps = p => p.boss || p.want !== undefined; // the wanted never slip away from a line
function stepPerson(p, dt) {
  p.moving = Math.max(0, p.moving - dt); const hurry = p.boss ? 0.8 : 1; if (stepWalker(p, dt)) return;
  if (p.st === 'enter') { if (goTo(p, EX + 0.5, ROWS + 0.5, dt)) p.cop ? p.st = 'escort' : sendNext(p); return; }
  if (p.st === 'escort') { const r = ready('rec')[0]; if (follow(p, r.f, dt)) { p.st = 'exit'; p.to = null; if (p.stay) p.dead = true; } return; }
  if (p.st === 'walk') {
    const r = p.room, d = r.f.get(key(Math.floor(p.x), Math.floor(p.y)));
    if (follow(p, r.f, dt, hurry) || (d !== undefined && d <= Math.floor(r.line.length * 0.55) && !p.to)) { p.st = 'line'; r.line.push(p); }
    return;
  }
  if (p.st === 'line') {
    const r = p.room, i = r.line.indexOf(p), next = i === 0 && r.inn.length < r.slots, before = r.line.slice(0, i).filter(q => q.seat === undefined).length;
    if (!next && p.seat === undefined && !before) for (let s = 0; s < r.w.length; s++) if (!r.line.some(q => q.seat === s)) { p.seat = s; break; }
    const sits = !next && p.seat !== undefined, a = sits ? r.seats[p.seat] : lineSpot(r, next ? 0 : before + 1), at = goTo(p, a[0], a[1], dt); p.sit = sits && at;
    if (p.sit) { p.dx = r.rot ? 1 : 0; p.dy = r.rot ? 0 : 1; p.eased = benchWork(r.w[p.seat]); } // who sat down is calmer, and quicker to attend
    p.wait += p.sit ? dt / (1 + benchCalm(r.w[p.seat])) : dt;
    if (i === 0 && at && r.inn.length < r.slots) { r.line.shift(); p.slot = r.p.map((l, s) => [l, s]).filter(([, s]) => !r.inn.some(q => q.slot === s)).sort((a, b) => b[0] - a[0])[0][1]; r.inn.push(p); p.seat = undefined; p.sit = false; p.st = 'in'; p.work = 0; p.inDoor = false; return; }
    if (p.wait > patience() && !keeps(p)) { r.line.splice(i, 1); p.seat = undefined; p.sit = false; S.lost++; for (const m of S.ms) if (mission(m.id).streak && !m.ok) m.p = 0; const f = Math.min(S.cash, postPay(r, 0) * tune.tier_pay ** p.tier * tune.fine); S.cash -= f; emit('lost', { x: p.x, y: p.y, n: f }); p.st = 'exit'; p.to = null; p.angry = true; }
    return;
  }
  if (p.st === 'in') {
    const r = p.room; if (!p.inDoor) { const [w] = [TYPES[r.type].w]; const d = inRoom(r, Math.floor(w / 2) + 0.5, 1.8); if (goTo(p, d[0], d[1], dt)) p.inDoor = true; return; }
    const a = spot(r, p.slot); if (!goTo(p, a[0], a[1], dt)) return;
    if (r.type !== 'cela') { p.dx = r.x - p.x; p.dy = r.y - p.y; }
    p.need = postTime(r, p.slot) * (1 + tune.tier_slow * p.tier) * (p.boss ? tune.boss_slow : 1) / (1 + (p.eased || 0)); p.work += dt; r.busy = 0.3;
    p.hold = p.work >= p.need && r.type === 'cela' && S.back.size > 0 && inYard() >= tune.yard_max; if (p.hold) return; // no room outside: waits for the bus
    if (p.work >= p.need) { r.inn.splice(r.inn.indexOf(p), 1); gain(postPay(r, p.slot) * tune.tier_pay ** p.tier, p.x, p.y); p.st = 'leave'; p.eased = 0; p.from = r; }
    return;
  }
  if (p.st === 'leave') { const [dx, dy] = doorTile(p.from); if (goTo(p, dx + 0.5, dy + 0.5, dt)) { p.stage++; p.to = null; p.stage >= 4 ? close(p) : sendNext(p); } return; }
  if (p.st === 'toback') { if (follow(p, S.back, dt)) { p.st = 'yard'; p.out = false; } else if (!S.back.size) p.st = 'exit'; return; }
  if (p.st === 'yard') {
    if (!p.out) { if (goTo(p, BX + 0.5, -1.3, dt)) p.out = true; return; }
    let i = 0; for (const q of S.people) { if (q === p) break; if (q.st === 'yard') i++; } p.at = goTo(p, BX + 1.3 + (i % 6) * 0.55, -1.6 - Math.floor(i / 6) * 0.45, dt); if (p.at) { p.dx = 0; p.dy = -1; } return;
  }
  if (p.st === 'board') { if (goTo(p, S.bus.x + 0.9, -2.75, dt, 1.6)) { p.dead = true; gain(tune.bus_pay * (1 + tune.bus_step * (S.bus.lv - 1)) * tune.tier_pay ** p.tier, p.x, p.y); } return; }
  if (p.st === 'exit') { if (follow(p, S.exit, dt, p.angry ? 1.6 : 1.2)) p.st = 'away'; return; }
  if (p.st === 'away') { if (goTo(p, -3.5, ROWS + 0.55, dt, 1.2)) p.dead = true; }
}

// ---- Cars ---------------------------------------------------------------------------------------
const STOPS = [0, -2.7, 2.7, -5.4, 5.6];
function stepBus(dt) { // the prison bus, on the street behind
  const b = S.bus, stop = BX + 1.6; b.wait -= dt;
  if (b.st === 'away') { if (b.wait <= 0) { b.st = 'come'; b.x = -12; b.n = 0; } return; }
  if (b.st === 'come') { b.x += tune.car_speed * Math.min(1, 0.15 + (stop - b.x) / 5) * dt; if (b.x >= stop - 0.03) { b.st = 'load'; b.wait = 0.5; emit('door', { x: b.x, y: -2.8 }); } return; }
  if (b.st === 'load') { if (b.wait > 0) return; const p = b.n < busSeats() && S.people.find(q => q.st === 'yard' && q.at); if (p) { p.st = 'board'; b.n++; b.wait = 0.35; } else if (!S.people.some(q => q.st === 'board' || (b.n < busSeats() && YARD.has(q.st)))) { b.st = 'go'; } return; }
  b.x += tune.car_speed * dt; if (b.x > 34) { b.st = 'away'; b.wait = tune.bus_cycle * (1 - tune.bus_quick) ** (b.lv - 1); }
}
function newCar(i, wait) { return { id: S.nid++, i, kind: 'patrol', st: 'street', wait, x: -11, y: ROWS + 3, stop: EX + 0.5 + STOPS[i] }; }
function stepCar(c, dt) {
  const park = ROWS + 1.75, lane = ROWS + 2.9; if (stepCallCar(c, dt)) return;
  if (c.st === 'street') { c.wait -= dt; if (c.call) c.pick = true; if ((c.wait <= 0 || c.pick) && (c.pick || c.load || S.people.length < tune.crowd_max)) { c.st = 'come'; c.x = -11; } return; }
  if (c.st === 'come' || c.st === 'go') {
    const d = c.st === 'come' ? c.stop - c.x : 30, v = tune.car_speed * (c.st === 'come' ? Math.min(1, 0.18 + d / 4) : 1); c.x += v * dt;
    const n = c.st === 'come' ? Math.max(0, Math.min(1, d / 3.5)) : Math.max(0, Math.min(1, (c.x - c.stop) / 3)); c.y = park + (lane - park) * n;
    if (c.st === 'come' && c.x >= c.stop - 0.03) { c.st = 'drop'; c.wait = 0.4; c.left = c.pick || c.out ? 0 : c.load ? c.load.length : 1 + Math.floor(S.patrol * tune.patrol_step + rng()); c.pick = false; }
    if (c.st === 'go' && c.x > 30) { if (c.once) c.dead = true; else { c.st = 'street'; c.wait = tune.car_cycle; } }
    return;
  }
  c.wait -= dt; if (c.wait > 0) return;
  if (c.left > 0) {
    const top = arms(), L = c.load && c.load[c.load.length - c.left], tier = L ? L.tier : Math.min(top, Math.floor(rng() ** 1.15 * (top + 1)));
    person({ kind: TIER_KIND[tier], tier, boss: L && L.boss, want: L ? L.want : undefined, st: 'enter', stage: 0, x: c.x, y: ROWS + 1.1 }); c.left--; c.wait = 0.55;
    if (!c.left) person({ kind: 'patrulheiro', cop: true, st: 'enter', x: c.x - 0.7, y: ROWS + 1.1 }); emit('door', { x: c.x, y: ROWS + 1.1 });
  } else { c.st = 'go'; }
}

// ---- Agents: people with a name, a rarity and a level --------------------------------------------
const RARITY = ['Comum', 'Raro', 'Épico', 'Lendário'];
const AGENTS = [
  { id: 'zeca', name: 'Zeca Moura', k: 'patrulheiro', rar: 0, o: { skin: '#c98d62', ex: 'beard' } }, { id: 'lia', name: 'Lia Prado', k: 'atendente', rar: 0, o: { hair: '#2b2233', ex: 'bow' } },
  { id: 'caio', name: 'Caio Lemos', k: 'perito', rar: 0, o: { skin: '#f2c39c', hair: '#b8622e' } }, { id: 'tonho', name: 'Tonho Brás', k: 'carcereiro', rar: 0, o: { skin: '#e6b088', ex: 'beard' } },
  { id: 'cida', name: 'Dona Cida', k: 'cozinheiro', rar: 0, o: { skin: '#8f5f42', ex: 'bow' } }, { id: 'rui', name: 'Rui Falcão', k: 'detetive', rar: 1, o: { top: '#8a97ad', ex: 'scarf' } },
  { id: 'bento', name: 'Bento Reis', k: 'atendente', rar: 1, o: { skin: '#8f5f42', hair: '#1f1a26', top: '#8fdcc4' } }, { id: 'nina', name: 'Nina Sales', k: 'patrulheiro', rar: 1, o: { skin: '#f2c39c', top: '#3f86d6', ex: 'pony' } },
  { id: 'marta', name: 'Marta Rocha', k: 'carcereiro', rar: 1, o: { skin: '#b97d56', top: '#5a57b8', ex: 'pony' } }, { id: 'davi', name: 'Dr. Davi Luz', k: 'medico', rar: 1, o: { skin: '#c98d62' } },
  { id: 'iris', name: 'Íris Vidal', k: 'perito', rar: 2, o: { skin: '#f0bd92', hair: '#a33d6b', ex: 'pony' } }, { id: 'raul', name: 'Chef Raul', k: 'cozinheiro', rar: 2, o: { ex: 'beard' } },
  { id: 'otavio', name: 'Otávio Leme', k: 'patrulheiro', rar: 2, o: { skin: '#8f5f42', top: '#33415f', ex: 'scarf' } }, { id: 'dalia', name: 'Dália Nunes', k: 'detetive', rar: 3, o: { skin: '#c98d62', top: '#a8344a', ex: 'pony' } },
  { id: 'aurora', name: 'Capitã Aurora', k: 'patrulheiro', rar: 3, o: { skin: '#f2c39c', top: '#22397a', ex: 'cape' } },
];
const agentDef = id => AGENTS.find(a => a.id === id), owned = id => S.agents.find(a => a.id === id);
const free = a => !a.busy && a.rest <= 0;
const goesOut = a => ['patrulheiro', 'carcereiro'].includes(agentDef(a.id).k); // only these go out on operations
const agentBonus = a => { const d = agentDef(a.id); return tune['bonus' + d.rar] * (1 + tune.bonus_lv * (a.lv - 1)) ; };
const fits = (a, type) => agentDef(a.id).k === TYPES[type].who; // each room takes one trade only
const fitRoom = () => S.rooms.find(r => !r.build && S.agents.some(a => fits(a, r.type)));
function spec(r) { const a = S.agents.find(q => q.room === r.id); return a && free(a) ? agentBonus(a) : 0; }
const armory = () => { const r = ready('armas')[0]; return r ? tune.power_arms * r.lv * (1 + spec(r)) : 0; }; // strength the armoury adds to a team
const power = a => { const d = agentDef(a.id); return tune['power' + d.rar] * (1 + tune.power_lv * (a.lv - 1)) * (d.k === 'patrulheiro' ? 1 : tune.power_other) * (1 + armory()) * (1 + gym()); };
const agentTokens = a => tune.token_step * a.lv, agentCost = a => tune.agent_cost * (1 + agentDef(a.id).rar) * tune.agent_growth ** (a.lv - 1);
const recruitCost = () => tune.recruit_cost * tune.recruit_growth ** S.recN;

// ---- Operations and the wanted -------------------------------------------------------------------
const OPS = [{ name: 'Batida no beco', tier: 0 }, { name: 'Assalto ao banco', tier: 1 }, { name: 'Carga no porto', tier: 2 }, { name: 'Galpão da quadrilha', tier: 3 }];
const WANTED = [
  { name: 'Mão Leve', tier: 0, o: { ex: 'beard' }, say: 'Some com carteiras no centro.' }, { name: 'Rita Faísca', tier: 1, o: { skin: '#f0bd92', hair: '#c2452d', ex: 'pony' }, say: 'Abre cofres com maçarico.' }, { name: 'Vulto do Cais', tier: 1, o: { skin: '#8f5f42', top: '#4a5568', ex: 'scarf' }, say: 'Assalta barcos de madrugada.' },
  { name: 'Barão do Porto', tier: 2, o: { top: '#5a57b8', ex: 'beard' }, say: 'Comanda a carga ilegal.' }, { name: 'Tanque', tier: 3, o: { skin: '#b97d56', top: '#b3202c' }, say: 'Chefe dos capangas.' }, { name: 'Dom Barroso', tier: 4, boss: true, say: 'O Chefão da cidade.' },
];
function opInfo(kind, i) {
  if (kind === 'want') return { ...WANTED[i], d: tune['want' + i + '_d'], cash: tune['want' + i + '_cash'], time: tune.want_time, n: 1, tokens: tune.op_tokens * 2 };
  const lv = S.opLv[i]; return { ...OPS[i], lv, d: tune['op' + i + '_d'] * tune.op_growth ** (lv - 1), cash: tune['op' + i + '_cash'] * tune.op_cash_growth ** (lv - 1), time: tune['op' + i + '_time'], n: tune['op' + i + '_n'], tokens: Math.round(tune.op_tokens * (1 + i * 0.5)) };
}
function opBlock(kind, i) { // '' when it can go, or what is missing
  const o = kind === 'want' ? WANTED[i] : OPS[i], need = Math.min(3, o.tier); if (kind === 'want' && S.lvl < tune['want' + i + '_lv']) return `Delegacia nível ${tune['want' + i + '_lv']}`;
  if (kind === 'want' && S.want[i]) return S.want[i] === 2 ? 'Preso' : 'Na delegacia'; return arms() < need ? `Arsenal nível ${need}` : '';
}
function chanceOf(team, d) { const p = team.reduce((n, a) => n + power(a), 0); return p ? Math.max(0.05, Math.min(0.97, 1 / (1 + 0.8 * (d / p) ** 1.6))) : 0; }
function stepOp(dt) {
  for (const a of S.agents) if (a.rest > 0) { a.rest -= dt * (1 + clinic()); if (a.rest <= 0) { a.rest = 0; a.tired = false; layout(); } }
  const q = S.op; if (!q) return; q.t -= dt; if (q.t > 0) return;
  const o = opInfo(q.kind, q.i), team = q.team.map(owned), win = rng() < q.chance; S.op = null; S.opCd = tune.op_cooldown;
  for (const a of team) { a.busy = false; if (win) a.fi += o.tokens; else a.rest = tune.op_rest; } layout();
  if (win) for (const a of S.agents) if (a.room && !goesOut(a)) a.fi += Math.round(o.tokens * tune.op_tokens_room); // the ones who hold the station learn too
  const c = newCar(4, 0); Object.assign(c, { kind: 'van', once: true, op: 1, load: [] }); S.cars.push(c);
  if (win) {
    S.opsWon++; if (q.kind === 'want') { S.want[q.i] = 1; c.load = [{ tier: o.tier, want: q.i, boss: o.boss }]; } else { S.opLv[q.i]++; c.load = Array.from({ length: o.n }, () => ({ tier: o.tier })); S.cash += o.cash; S.earned += o.cash; }
    for (const m of S.ms) if (m.id.startsWith('ops')) m.p++; addXp(2 + o.tier * 2);
  }
  emit('opend', { win, name: o.name, cash: q.kind === 'want' ? 0 : o.cash, tokens: o.tokens });
}

// ---- The station's level -------------------------------------------------------------------------
const xpNeed = l => Math.round(tune.xp_base * l ** tune.xp_pow);
function addXp(n) { S.xp += n; while (S.xp >= xpNeed(S.lvl)) { S.xp -= xpNeed(S.lvl); S.lvl++; emit('lvl', { l: S.lvl }); } }

// ---- Missions: three at a time -------------------------------------------------------------------
const best = (type, k) => Math.max(0, ...ready(type).map(r => r[k]));
const mLevel = (id, type, n, lv) => ({ id, lv, t: () => `${POST[type][1]} ${OF[type]} no nível ${n}`, n: () => n, p: () => best(type, 'lv'), go: type, it: 'top' });
const mBuild = (id, type, n) => ({ id, type, t: () => n > 1 ? `Construa um segundo ${TYPES[type].name}` : `Construa ${THE[type]}`, n: () => n, p: () => ready(type).length, go: '#build' });
const mWant = (id, i) => ({ id, want: i, t: () => `Prenda ${WANTED[i].name}`, n: () => 1, p: () => S.want[i] === 2 ? 1 : 0, go: '#want' });
const mCount = (id, t, n, on, x) => ({ id, t, n, on, ...x });
const mLand = (id, i) => ({ id, land: i, t: () => i ? 'Compre mais um terreno' : 'Compre o terreno ao lado', n: () => 1, p: () => plot() > i ? 1 : 0, go: '#build' });
// The piece each room is upgraded by: its drawing and its name
const POST = { rec: ['counter', 'Balcão'], fich: ['desk', 'Mesa'], inter: ['table', 'Mesa'], cela: ['bunk', 'Cama'], armas: ['crate', 'Armamento'], copa: ['coffee', 'Cafeteira'], cozi: ['stove', 'Fogão'], enf: ['bunk', 'Maca'], acad: ['bag', 'Aparelhos'] };
const OF = { rec: 'da Recepção', fich: 'do Fichamento', inter: 'do Interrogatório', cela: 'da Cela', armas: 'do Arsenal', copa: 'da Copa', cozi: 'da Cozinha', enf: 'da Enfermaria', acad: 'da Academia' };
const THE = { rec: 'a Recepção', fich: 'o Fichamento', inter: 'o Interrogatório', cela: 'a Cela', armas: 'o Arsenal', copa: 'a Copa', cozi: 'a Cozinha', enf: 'a Enfermaria', acad: 'a Academia' };
const any = () => true;
const MISSIONS = [
  mLevel('fich3', 'fich', 3), mBuild('fich2', 'fich', 2), mLevel('rec3', 'rec', 3),
  { id: 'call1', call: true, t: () => 'Atenda 1 chamado', n: () => 1, go: '#calls' },
  mCount('cases', () => `Feche ${tune.m_cases} casos`, () => tune.m_cases, any), { id: 'bench', t: () => `Banco da Recepção no nível ${tune.m_bench}`, n: () => tune.m_bench, p: () => Math.max(0, ...ready('rec').flatMap(r => r.w)), go: 'rec', it: 'bench' },
  { id: 'room', t: () => `Fichamento no nível ${tune.m_room} de sala`, n: () => tune.m_room, p: () => Math.max(0, ...ready('fich').map(rank)), go: 'fich' }, { id: 'ops1', t: () => 'Vença 1 operação', n: () => 1, go: '#ops' },
  { id: 'patrol2', t: () => 'Melhore as viaturas até o nível 2', n: () => 2, p: () => S.patrol, go: '#cars' }, { id: 'beds', t: () => `Aumente uma Cela para ${tune.m_beds} vagas`, n: () => tune.m_beds, p: () => best('cela', 'slots'), go: 'cela', it: 'new' },
  mBuild('inter', 'inter', 1), { id: 'recruit', t: () => 'Recrute 1 agente', n: () => 1, p: () => S.recN, go: '#agents' }, { id: 'assign', t: () => 'Aloque um especialista em uma sala', n: () => 1, p: () => S.agents.filter(a => a.room).length, can: () => !!fitRoom(), get go() { const r = fitRoom(); return r ? r.type : '#agents'; }, tab: 'crew' },
  { id: 'calls5', call: true, t: () => `Atenda ${tune.m_calls} chamados`, n: () => tune.m_calls, go: '#calls' },
  mLevel('cela6', 'cela', 6), mWant('want0', 0), { id: 'style', t: () => 'Troque o visual de 2 salas', n: () => 2, p: () => S.styled, go: 'rec', tab: 'look' },
  mCount('streak', () => `Feche ${tune.m_streak} casos sem perder nenhum`, () => tune.m_streak, any, { streak: true }), mBuild('armas', 'armas', 1), { id: 'cars2', t: () => 'Tenha 2 viaturas', n: () => 2, p: () => S.nCars, go: '#cars' },
  mLevel('fich10', 'fich', 10), mCount('robbers', () => `Feche ${tune.m_robbers} casos de roubo ou maiores`, () => tune.m_robbers, p => p.tier >= 1), { id: 'agent3', t: () => 'Leve um agente ao nível 3', n: () => 3, p: () => Math.max(...S.agents.map(a => a.lv)), go: '#agents' },
  mWant('want1', 1), mLand('land', 0), mBuild('copa', 'copa', 1), { id: 'bus3', t: () => 'Melhore o ônibus até o nível 3', n: () => 3, p: () => S.bus.lv, go: '#cars' },
  { id: 'coffee', t: () => `Deixe ${tune.m_coffee} salas no alcance da Copa`, n: () => tune.m_coffee, p: () => S.rooms.filter(r => r.coffee > 0).length, go: 'copa' }, mLevel('inter10', 'inter', 10),
  mCount('rush', () => `Feche ${tune.m_rush_cases} casos em ${tune.m_rush_time / 60} minutos`, () => tune.m_rush_cases, any, { time: () => tune.m_rush_time }), mBuild('cozi', 'cozi', 1), mWant('want2', 2),
  { id: 'ops4', t: () => `Vença ${tune.m_ops} operações`, n: () => tune.m_ops, go: '#ops' }, mLevel('cela15', 'cela', 15), mLevel('armas2', 'armas', 2), mBuild('enf', 'enf', 1),
  mCount('dealers', () => `Feche ${tune.m_dealers} casos de tráfico ou maiores`, () => tune.m_dealers, p => p.tier >= 2), { id: 'patrol8', t: () => 'Melhore as viaturas até o nível 8', n: () => 8, p: () => S.patrol, go: '#cars' }, mWant('want3', 3),
  mLand('land2', 1), { id: 'calm', t: () => `Fique ${tune.m_calm_time} s sem luz vermelha, com 3 viaturas`, n: () => tune.m_calm_time, p: () => Math.floor(S.calm), go: '#cars' }, mBuild('acad', 'acad', 1), mLevel('rec18', 'rec', 18),
  { id: 'agent6', t: () => 'Leve um agente ao nível 6', n: () => 6, p: () => Math.max(...S.agents.map(a => a.lv)), go: '#agents' }, mLevel('armas3', 'armas', 3),
  mCount('big', () => `Feche ${tune.m_big} casos grandes sem perder nenhum`, () => tune.m_big, p => p.tier >= 2, { streak: true }), mWant('want4', 4), mLevel('fich25', 'fich', 25), mLand('land3', 2), mWant('boss', 5),
];
for (const M of MISSIONS) { M.own = !M.p; }
const mOpen = M => M.can ? M.can() : M.type ? S.lvl >= openAt(M.type) : M.want !== undefined ? S.lvl >= tune['want' + M.want + '_lv'] : M.land !== undefined ? S.lvl >= tune['land_open' + M.land] : !(M.go in THE) || ready(M.go).length > 0;
const gens = {};
function mission(id) { // a listed one, or an endless "raise this room" one: g:type:level
  if (!id.startsWith('g:')) return MISSIONS.find(M => M.id === id);
  if (!gens[id]) { const [, type, n] = id.split(':'); gens[id] = mLevel(id, type, +n); } return gens[id];
}
const mVal = m => { const M = mission(m.id); return M.own ? m.p : M.p(); };
const mPay = m => { if (m.id.startsWith('g:')) return m.pay; return tune.prize_base * tune.prize_growth ** MISSIONS.slice(0, MISSIONS.findIndex(M => M.id === m.id)).filter(M => !M.call).length; }; // call missions do not push the later prizes up
function refill() {
  while (S.ms.length < 3) {
    const on = id => S.ms.some(m => m.id === id), M = MISSIONS.find(q => !S.done.includes(q.id) && !on(q.id) && mOpen(q));
    if (M) { S.ms.push({ id: M.id, p: 0, t: 0 }); if (M.id === 'calm') S.calm = 0; continue; }
    const r = S.rooms.filter(q => !q.build && WORK.includes(q.type) && best(q.type, 'lv') === q.lv && q.lv < 58 && !S.ms.some(m => m.id.startsWith('g:' + q.type))).sort((a, b) => a.lv - b.lv)[0];
    if (!r) return; S.ms.push({ id: `g:${r.type}:${r.lv + 3}`, p: 0, t: 0, pay: upCost(r) * tune.prize_room });
  }
}
function stepMission(dt) {
  if (S.ms.some(m => m.id === 'calm' && !m.ok)) S.calm = S.nCars >= 3 && !S.rooms.some(isRed) ? S.calm + dt : 0;
  for (const m of [...S.ms]) {
    const M = mission(m.id); if (m.ok) { m.wait -= dt; if (m.wait <= 0) claim(m); continue; } m.t += dt;
    if (M.time && m.t > M.time()) { m.t = 0; m.p = 0; emit('retry', {}); }
    if (mVal(m) >= M.n()) { m.ok = true; m.wait = tune.claim_wait; emit('ready', {}); }
  }
  refill();
}
function claim(m) {
  if (!m || !m.ok || !S.ms.includes(m)) return; const n = mPay(m); S.cash += n; S.ms.splice(S.ms.indexOf(m), 1); if (!m.id.startsWith('g:')) S.done.push(m.id); emit('claim', { n }); addXp(tune.prize_xp); refill();
}
function simStep(dt) {
  S.t += dt; S.cash = Math.max(0, S.cash - wages() * dt);
  S.boost = Math.max(0, S.boost - dt); S.adCd = Math.max(0, S.adCd - dt); S.opCd = Math.max(0, S.opCd - dt);
  for (const r of S.rooms) if (r.build) { r.build -= dt; if (r.build <= 0) { r.build = 0; layout(); emit('built', { r }); } }
  for (const c of S.cars) stepCar(c, dt); stepBus(dt); for (const p of [...S.people]) stepPerson(p, dt);
  for (const r of S.rooms) r.busy = Math.max(0, r.busy - dt);
  if (S.people.some(p => p.dead)) S.people = S.people.filter(p => !p.dead); if (S.cars.some(c => c.dead)) S.cars = S.cars.filter(c => !c.dead);
  while (S.pays.length && S.pays[0][0] < S.t - 30) S.pays.shift();
  S.rate = S.pays.reduce((n, a) => n + a[1], 0) / Math.min(30, Math.max(8, S.t));
  for (const c of S.traf) c.x -= c.v * dt; S.traf = S.traf.filter(c => c.x > -15);
  if (S.traf.length < 2 && rng() < dt * 0.16) S.traf.push({ id: S.nid++, kind: ['civA', 'civB', 'civC'][Math.floor(rng() * 3)], x: 34, v: 3 + rng() * 1.5 });
  stepOp(dt); stepCalls(dt); stepMission(dt);
}

// ---- Save and the time away ------------------------------------------------------------------------
const SAVE = 'chefe-de-plantao-1';
function save() {
  try {
    const o = { v: 1, mv: 5, when: Date.now(), rate: S.rate }; for (const k of ['t', 'cash', 'earned', 'closed', 'lost', 'cols', 'nCars', 'patrol', 'train', 'styled', 'n', 'won', 'wonSeen', 'ops', 'opsWon', 'xp', 'lvl', 'done', 'recN', 'opLv', 'want']) o[k] = S[k];
    o.ms = S.ms.map(m => ({ ...m })); o.busLv = S.bus.lv; o.agents = S.agents.map(a => ({ id: a.id, lv: a.lv, fi: a.fi, rest: a.rest, tired: a.tired, at: S.rooms.findIndex(r => r.id === a.room) }));
    o.rooms = S.rooms.map(r => ({ type: r.type, x: r.x, y: r.y, rot: r.rot, p: r.p, w: r.w, style: r.style, styled: r.styled, build: r.build, wait: r.wait }));
    Object.assign(o, saveCalls()); localStorage.setItem(SAVE, JSON.stringify(o));
  } catch (e) { /* no storage: the run just is not kept */ }
}
function readSave() { try { const o = JSON.parse(localStorage.getItem(SAVE)); return o && o.v === 1 && o.rooms.length ? o : null; } catch (e) { return null; } }
function awayPay(rate, sec) { const s = Math.min(sec, tune.away_cap_h * 3600); return { sec, n: Math.max(0, (rate - wages()) * s * tune.away_rate) }; }
function loadRun(o) {
  newRun(); const { rooms, when, rate, v, mv, m, busLv, agents, fixes, ...rest } = o; Object.assign(S, rest); S.rooms = []; if (!(mv >= 4)) S.cols += 4; // the station was four tiles narrower and shorter before iteration 5
  for (const r of rooms) { const n = Object.assign(addRoom(r.type, r.x, r.y, r.rot), r); if (!r.p) n.p = Array(r.slots).fill(r.lv); fixRoom(n); } // one level for the whole room, before iteration 4
  if (mv >= 3) { S.bus.lv = busLv; S.agents = agents.map(({ at, ...a }) => ({ ...a, busy: false, room: S.rooms[at] && fits(a, S.rooms[at].type) ? S.rooms[at].id : 0 })); S.want = S.want.map(w => w === 1 ? 0 : w); }
  else { S.ms = []; addXp(S.closed); if (S.won) S.want[5] = 2; for (const M of MISSIONS) if (!M.own && !M.id.startsWith('want') && M.id !== 'boss' && M.p() >= M.n()) S.done.push(M.id); OUT.length = 0; } // a save from before iteration 3
  S.cars = []; for (let i = 0; i < S.nCars; i++) S.cars.push(newCar(i, 0.5 + i)); layout(); loadCalls(fixes); layout(); refill();
  return awayPay(rate || 0, (Date.now() - when) / 1000);
}
