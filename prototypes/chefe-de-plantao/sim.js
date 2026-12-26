// PROTOTYPE - NOT FOR PRODUCTION
// The rules: rooms on a grid, suspects walking through them, cars, money and missions.
// No drawing here. The view reads S and the events in OUT.
'use strict';
const ROWS = 9, COLS0 = 9, COLS1 = 13, EX = 4; // the entrance is on the street side, at column EX
const CASE = ['Furto', 'Roubo', 'Tráfico', 'Quadrilha', 'Chefão'];
let S, OUT = []; // the run, and what just happened
const emit = (k, d) => { OUT.push({ k, ...d }); if (OUT.length > 200) OUT.shift(); };
const key = (x, y) => y * 32 + x;

function newRun() {
  S = { t: 0, cash: tune.start_cash, earned: 0, rate: 0, closed: 0, lost: 0, cols: COLS0, nid: 1, rooms: [], people: [], cars: [], traf: [],
    nCars: 1, patrol: 0, train: 0, m: { i: 0, t: 0, p: 0, done: 0 }, opCd: 0, bossOut: false, won: false, wonSeen: false,
    boost: 0, adCd: 0, styled: 0, n: [0, 0, 0, 0, 0], pays: [], calm: 0 };
  addRoom('rec', 3, 5, 0); addRoom('fich', 6, 2, 0); addRoom('cela', 1, 1, 0);
  layout(); S.cars.push(newCar(0, 0.5));
  return S;
}
function addRoom(type, x, y, rot) {
  const r = { id: S.nid++, type, x, y, rot, lv: 1, slots: type === 'cela' ? 3 : 1, style: 0, line: [], inn: [], busy: 0 };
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
  const b = blockedBy(S.rooms); S.exit = field(EX, ROWS, b);
  for (const r of S.rooms) {
    const [dx, dy] = doorTile(r); r.f = field(dx, dy, b);
    r.chain = [[dx, dy]]; // the line runs from the door back toward the entrance
    for (let i = 0, [x, y] = [dx, dy]; i < 12; i++) { const n = nextTile(S.exit, x, y); if (!n || n[1] === ROWS) break; r.chain.push(n); [x, y] = n; }
    const [w, h] = dims(r.type, r.rot); r.cx = r.x + w / 2; r.cy = r.y + h / 2;
  }
  for (const r of S.rooms) r.coffee = Math.max(0, ...S.rooms.filter(c => c.type === 'copa' && r.type !== 'copa' && Math.hypot(c.cx - r.cx, c.cy - r.cy) <= tune.copa_radius).map(c => tune.copa_boost + tune.copa_boost_lv * (c.lv - 1)));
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
  const ex = field(EX, ROWS, nb); for (const r of all) if (!ex.has(key(...doorTile(r)))) return r === g ? 'A porta fica sem caminho' : 'Fecha o caminho de outra sala';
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
const roomPay = r => tune[r.type + '_pay'] * (1 + tune.up_pay * (r.lv - 1)) * tune.milestone_mult ** mult(r.lv);
const roomSpeed = r => (1 + tune.up_speed * (r.lv - 1)) * (1 + tune.train_step * S.train) * (1 + (r.coffee || 0));
const roomTime = r => tune[r.type + '_time'] / roomSpeed(r);
const upCost = r => r.type === 'armas' ? tune.armas_up * tune.armas_growth ** (r.lv - 1) : tune[r.type + '_up'] * tune.up_growth ** (r.lv - 1);
const lvMax = r => r.type === 'armas' ? 3 : 60;
const slotStart = r => r.type === 'cela' ? 3 : 1;
const slotCost = r => tune[r.type + '_up'] * tune.slot_cost * tune.slot_growth ** (r.slots - slotStart(r));
const START = { rec: 1, fich: 1, cela: 1 };
const countOf = type => S.rooms.filter(r => r.type === type).length;
const buildCost = type => tune[type + '_build'] * tune.build_growth ** (countOf(type) - (START[type] || 0));
const buildMax = type => type === 'armas' ? 1 : type === 'copa' ? 2 : 4;
const UNLOCK = { rec: 'beds', fich: 'fich2', inter: 'inter', cela: 'beds', armas: 'style', copa: 'streak' }; // the mission that opens each
const unlocked = type => S.m.i >= mAt(UNLOCK[type]);
const arms = () => { const a = S.rooms.find(r => r.type === 'armas'); return a ? a.lv : 0; };
const officers = () => S.nCars * 2 + S.rooms.reduce((n, r) => n + (r.type === 'cela' ? 1 : r.slots), 0);
const wages = () => officers() * tune.wage * (1 + tune.train_wage * S.train);
const carCost = () => tune.car_cost * tune.car_growth ** (S.nCars - 1);
const patrolCost = () => tune.patrol_cost * tune.patrol_growth ** S.patrol;
const trainCost = () => tune.train_cost * tune.train_growth ** S.train;
const isRed = r => r.line.length >= tune.line_red || r.line.some(p => p.wait > tune.patience * 0.6);
function pay(n) { if (S.cash < n) { emit('no', {}); return false; } S.cash -= n; return true; }
const act = {
  up(r) { if (r.lv >= lvMax(r) || !pay(upCost(r))) return false; const a = mult(r.lv); r.lv++; layout(); emit(mult(r.lv) > a && r.type !== 'armas' ? 'mile' : 'up', { r }); return true; },
  slot(r) { if (r.slots >= TYPES[r.type].max || !pay(slotCost(r))) return false; r.slots++; emit('up', { r, slot: 1 }); return true; },
  style(r, i) { if (r.style === i || !pay(tune.style_cost)) return false; r.style = i; r.styled = 1; S.styled = S.rooms.filter(q => q.styled).length; emit('style', { r }); return true; },
  build(type, x, y, rot) { if (!unlocked(type) || countOf(type) >= buildMax(type) || canPlace(type, x, y, rot) || !pay(buildCost(type))) return null; const r = addRoom(type, x, y, rot); layout(); emit('place', { r }); return r; },
  car() { if (S.nCars >= 4 || !pay(carCost())) return false; S.cars.push(newCar(S.nCars, 0.5)); S.nCars++; emit('up', {}); return true; },
  patrol() { if (!pay(patrolCost())) return false; S.patrol++; emit('up', {}); return true; },
  train() { if (!pay(trainCost())) return false; S.train++; emit('up', {}); return true; },
  land() { if (S.m.i < mAt('land') || S.cols === COLS1 || !pay(tune.land_cost)) return false; S.cols = COLS1; layout(); emit('land', {}); return true; },
  op() {
    if (!arms() || S.opCd > 0) return false; const boss = mIs('boss') && arms() >= 3 && !S.bossOut && !S.won;
    S.opCd = tune.op_cooldown; const c = newCar(4, 1.5); c.kind = 'van'; c.op = boss ? 2 : 1; c.once = true; S.cars.push(c); if (boss) S.bossOut = true;
    S.ops = (S.ops || 0) + 1; if (mIs('ops')) S.m.p++; emit('op', { boss }); return true;
  },
  ad(kind) {
    S.adCd = tune.ad_cooldown;
    if (kind === 'boost') S.boost = tune.ad_boost_time;
    if (kind === 'free') { const r = S.rooms.filter(q => q.type !== 'armas' && q.type !== 'copa').sort((a, b) => a.lv - b.lv)[0]; r.lv += 2; layout(); emit('up', { r }); }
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
function lineSpot(r, i) { const u = i * 0.55, k = Math.min(Math.floor(u), r.chain.length - 1), a = r.chain[k], b = r.chain[Math.min(k + 1, r.chain.length - 1)], t = u - Math.floor(u); return [a[0] + 0.5 + (b[0] - a[0]) * t, a[1] + 0.5 + (b[1] - a[1]) * t]; }
const STAGES = ['rec', 'fich', 'inter', 'cela'];
function sendNext(p) { // the quickest room of the next stage, counting the walk and the line
  while (p.stage < 4) {
    const type = STAGES[p.stage]; if (type === 'inter' && p.tier === 0) { p.stage++; continue; }
    let best = null, bt = 1e9;
    for (const r of S.rooms) if (r.type === type) {
      const w = r.f.get(key(Math.floor(p.x), Math.floor(p.y))) ?? 30, coming = S.people.filter(q => q.room === r && q.st === 'walk').length;
      const e = w / tune.walk + (r.line.length + r.inn.length + coming) * roomTime(r) / r.slots; if (e < bt) { bt = e; best = r; }
    }
    if (best) { p.room = best; p.st = 'walk'; p.wait = 0; p.to = null; return; }
    p.stage++;
  }
  close(p);
}
function gain(n, x, y) { n *= S.boost > 0 ? tune.ad_boost : 1; S.cash += n; S.earned += n; S.pays.push([S.t, n]); emit('cash', { n, x, y }); }
function close(p) {
  S.closed++; S.n[p.tier]++; p.st = 'exit'; p.to = null; p.free = true;
  const M = MISSIONS[S.m.i]; if (M && M.on && M.on(p)) S.m.p++;
  if (p.boss) { S.won = true; emit('boss', { x: p.x, y: p.y }); }
}
function stepPerson(p, dt) {
  p.moving = Math.max(0, p.moving - dt); const hurry = p.boss ? 0.8 : 1;
  if (p.st === 'enter') { if (goTo(p, EX + 0.5, ROWS + 0.5, dt)) p.cop ? p.st = 'escort' : sendNext(p); return; }
  if (p.st === 'escort') { const r = S.rooms.find(q => q.type === 'rec'); if (follow(p, r.f, dt)) { p.st = 'exit'; p.to = null; } return; }
  if (p.st === 'walk') {
    const r = p.room, d = r.f.get(key(Math.floor(p.x), Math.floor(p.y)));
    if (follow(p, r.f, dt, hurry) || (d !== undefined && d <= Math.floor(r.line.length * 0.55) && !p.to)) { p.st = 'line'; r.line.push(p); }
    return;
  }
  if (p.st === 'line') {
    const r = p.room, i = r.line.indexOf(p), a = lineSpot(r, i), at = goTo(p, a[0], a[1], dt); p.wait += dt;
    if (i === 0 && at && r.inn.length < r.slots) { r.line.shift(); let s = 0; while (r.inn.some(q => q.slot === s)) s++; p.slot = s; r.inn.push(p); p.st = 'in'; p.work = 0; p.inDoor = false; return; }
    if (p.wait > tune.patience && !p.boss) { r.line.splice(i, 1); S.lost++; if (MISSIONS[S.m.i] && MISSIONS[S.m.i].streak && !S.m.ok) S.m.p = 0; const f = Math.min(S.cash, roomPay(r) * tune.tier_pay ** p.tier * tune.fine); S.cash -= f; emit('lost', { x: p.x, y: p.y, n: f }); p.st = 'exit'; p.to = null; p.angry = true; }
    return;
  }
  if (p.st === 'in') {
    const r = p.room; if (!p.inDoor) { const [w] = [TYPES[r.type].w]; const d = inRoom(r, Math.floor(w / 2) + 0.5, 1.8); if (goTo(p, d[0], d[1], dt)) p.inDoor = true; return; }
    const a = spot(r, p.slot); if (!goTo(p, a[0], a[1], dt)) return;
    if (r.type !== 'cela') { p.dx = r.x - p.x; p.dy = r.y - p.y; }
    p.need = roomTime(r) * (1 + tune.tier_slow * p.tier) * (p.boss ? tune.boss_slow : 1); p.work += dt; r.busy = 0.3;
    if (p.work >= p.need) { r.inn.splice(r.inn.indexOf(p), 1); gain(roomPay(r) * tune.tier_pay ** p.tier, p.x, p.y); p.st = 'leave'; p.from = r; }
    return;
  }
  if (p.st === 'leave') { const [dx, dy] = doorTile(p.from); if (goTo(p, dx + 0.5, dy + 0.5, dt)) { p.stage++; p.to = null; p.stage >= 4 ? close(p) : sendNext(p); } return; }
  if (p.st === 'exit') { if (follow(p, S.exit, dt, p.angry ? 1.6 : 1.2)) p.st = 'away'; return; }
  if (p.st === 'away') { if (goTo(p, -3.5, ROWS + 0.55, dt, 1.2)) p.dead = true; }
}

// ---- Cars ---------------------------------------------------------------------------------------
const STOPS = [0, -2.7, 2.7, -5.4, 5.6];
function newCar(i, wait) { return { id: S.nid++, i, kind: 'patrol', st: 'street', wait, x: -11, y: ROWS + 3, stop: EX + 0.5 + STOPS[i] }; }
function stepCar(c, dt) {
  const park = ROWS + 1.75, lane = ROWS + 2.9;
  if (c.st === 'street') { c.wait -= dt; if (c.wait <= 0 && (c.op || S.people.length < tune.crowd_max)) { c.st = 'come'; c.x = -11; } return; }
  if (c.st === 'come' || c.st === 'go') {
    const d = c.st === 'come' ? c.stop - c.x : 30, v = tune.car_speed * (c.st === 'come' ? Math.min(1, 0.18 + d / 4) : 1); c.x += v * dt;
    const n = c.st === 'come' ? Math.max(0, Math.min(1, d / 3.5)) : Math.max(0, Math.min(1, (c.x - c.stop) / 3)); c.y = park + (lane - park) * n;
    if (c.st === 'come' && c.x >= c.stop - 0.03) { c.st = 'drop'; c.wait = 0.4; c.left = c.op ? tune.op_size : 1 + Math.floor(S.patrol * tune.patrol_step + rng()); if (c.op === 2) c.left = 4; }
    if (c.st === 'go' && c.x > 21) { if (c.once) c.dead = true; else { c.st = 'street'; c.wait = tune.car_cycle; } }
    return;
  }
  c.wait -= dt; if (c.wait > 0) return;
  if (c.left > 0) {
    const top = arms(), boss = c.op === 2 && c.left === 4, tier = boss ? 4 : c.op ? top : Math.min(top, Math.floor(rng() ** 1.15 * (top + 1)));
    person({ kind: TIER_KIND[tier], tier, boss, st: 'enter', stage: 0, x: c.x, y: ROWS + 1.1 }); c.left--; c.wait = 0.55;
    if (!c.left) person({ kind: 'patrulheiro', cop: true, st: 'enter', x: c.x - 0.7, y: ROWS + 1.1 }); emit('door', { x: c.x, y: ROWS + 1.1 });
  } else { c.st = 'go'; }
}

// ---- Missions ------------------------------------------------------------------------------------
const best = (type, k) => Math.max(0, ...S.rooms.filter(r => r.type === type).map(r => r[k]));
const MISSIONS = [
  { id: 'fich3', t: () => 'Melhore o Fichamento até o nível 3', h: 'Toque na sala amarela e em Melhorar', n: () => 3, p: () => best('fich', 'lv'), at: 'fich' },
  { id: 'fich2', t: () => 'Construa um segundo Fichamento', h: 'Abra Construir e arraste a sala até um espaço livre', n: () => 2, p: () => countOf('fich'), at: 'build' },
  { id: 'cases', t: () => `Feche ${tune.m_cases} casos`, h: 'O caso fecha quando o preso sai da cela', n: () => tune.m_cases, on: () => true },
  { id: 'beds', t: () => `Aumente uma Cela para ${tune.m_beds} vagas`, h: 'Cela cheia trava a delegacia inteira', n: () => tune.m_beds, p: () => best('cela', 'slots'), at: 'cela' },
  { id: 'level', t: () => `Leve uma sala ao nível ${tune.m_level}`, h: 'Nos marcos a sala passa a pagar mais', n: () => tune.m_level, p: () => Math.max(...S.rooms.map(r => r.lv)), open: 'Interrogatório liberado' },
  { id: 'inter', t: () => 'Construa o Interrogatório', h: 'Casos maiores vão precisar dele', n: () => 1, p: () => countOf('inter'), at: 'build', open: 'Arsenal liberado' },
  { id: 'style', t: () => 'Troque o visual de 2 salas', h: 'Toque numa sala e escolha um estilo', n: () => 2, p: () => S.styled, open: 'Copa liberada' },
  { id: 'streak', t: () => `Feche ${tune.m_streak} casos sem perder nenhum`, h: 'Um caso perdido zera a contagem', n: () => tune.m_streak, on: () => true, streak: true },
  { id: 'robbers', t: () => `Feche ${tune.m_robbers} casos de roubo ou maiores`, h: 'Construa o Arsenal para armar a patrulha', n: () => tune.m_robbers, on: p => p.tier >= 1, at: 'armas' },
  { id: 'team', t: () => `Tenha 2 viaturas e Patrulha nível ${tune.m_patrol}`, h: 'Abra Equipe para reforçar a rua', n: () => 2 + tune.m_patrol, p: () => Math.min(2, S.nCars) + Math.min(tune.m_patrol, S.patrol), open: 'Terreno ao lado à venda' },
  { id: 'land', t: () => 'Compre o terreno ao lado', h: 'Abra Construir e amplie a delegacia', n: () => 1, p: () => S.cols === COLS1 ? 1 : 0, at: 'build' },
  { id: 'rush', t: () => `Feche ${tune.m_rush_cases} casos em ${tune.m_rush_time / 60} minutos`, h: 'Se o tempo acabar, a contagem recomeça', n: () => tune.m_rush_cases, on: () => true, time: () => tune.m_rush_time },
  { id: 'copa', t: () => `Deixe ${tune.m_coffee} salas no alcance da Copa`, h: 'Construa a Copa e aproxime as salas dela', n: () => tune.m_coffee, p: () => S.rooms.filter(r => r.coffee > 0).length, at: 'copa' },
  { id: 'dealers', t: () => `Feche ${tune.m_dealers} casos de tráfico ou maiores`, h: 'Precisa do Arsenal nível 2', n: () => tune.m_dealers, on: p => p.tier >= 2, at: 'armas' },
  { id: 'ops', t: () => `Faça ${tune.m_ops} operações`, h: 'Toque em Operação e prepare as salas', n: () => tune.m_ops },
  { id: 'calm', t: () => `Fique ${tune.m_calm_time} s sem luz vermelha, com 3 viaturas`, h: 'Reforce a sala que acende vermelho', n: () => tune.m_calm_time, p: () => Math.floor(S.calm) },
  { id: 'big', t: () => `Feche ${tune.m_big} casos grandes sem perder nenhum`, h: 'Tráfico ou maiores. Caso perdido zera a contagem', n: () => tune.m_big, on: p => p.tier >= 2, streak: true },
  { id: 'boss', t: () => 'Prenda o Chefão e feche o caso dele', h: 'Arsenal nível 3 e o botão Operação', n: () => 1, p: () => S.won ? 1 : 0, at: 'armas' },
];
for (const M of MISSIONS) { M.p = M.p || (() => S.m.p); Object.defineProperty(M, 'pay', { get: () => tune['pay_' + M.id] }); }
const mAt = id => MISSIONS.findIndex(M => M.id === id), mIs = id => S.m.i === mAt(id);
const OLD_M = ['fich3', 'fich2', 'cases', 'beds', 'inter', 'style', 'robbers', 'land', 'rush', 'dealers', 'calm', 'boss']; // saves from before iteration 2
function stepMission(dt) {
  const m = S.m, M = MISSIONS[m.i]; if (!M) return; m.t += dt;
  if (mIs('calm')) S.calm = S.nCars >= 3 && !S.rooms.some(isRed) ? S.calm + dt : m.ok ? S.calm : 0;
  if (M.time && !m.ok && m.t > M.time()) { m.t = 0; m.p = 0; emit('retry', {}); }
  if (!m.ok && M.p() >= M.n()) { m.ok = true; m.wait = 6; emit('ready', {}); }
  if (m.ok) { m.wait -= dt; if (m.wait <= 0) claim(); }
}
function claim() {
  const m = S.m, M = MISSIONS[m.i]; if (!M || !m.ok) return; S.cash += M.pay; emit('claim', { n: M.pay, open: M.open });
  S.m = { i: m.i + 1, t: 0, p: 0 }; S.calm = 0;
}
function simStep(dt) {
  S.t += dt; S.cash = Math.max(0, S.cash - wages() * dt);
  S.boost = Math.max(0, S.boost - dt); S.adCd = Math.max(0, S.adCd - dt); S.opCd = Math.max(0, S.opCd - dt);
  for (const c of S.cars) stepCar(c, dt); for (const p of [...S.people]) stepPerson(p, dt);
  for (const r of S.rooms) r.busy = Math.max(0, r.busy - dt);
  if (S.people.some(p => p.dead)) S.people = S.people.filter(p => !p.dead); if (S.cars.some(c => c.dead)) S.cars = S.cars.filter(c => !c.dead);
  while (S.pays.length && S.pays[0][0] < S.t - 30) S.pays.shift();
  S.rate = S.pays.reduce((n, a) => n + a[1], 0) / Math.min(30, Math.max(8, S.t));
  for (const c of S.traf) c.x -= c.v * dt; S.traf = S.traf.filter(c => c.x > -15);
  if (S.traf.length < 2 && rng() < dt * 0.16) S.traf.push({ id: S.nid++, kind: ['civA', 'civB', 'civC'][Math.floor(rng() * 3)], x: 27, v: 3 + rng() * 1.5 });
  stepMission(dt);
}

// ---- Save and the time away ------------------------------------------------------------------------
const SAVE = 'chefe-de-plantao-1';
function save() {
  try {
    const o = { v: 1, mv: 2, when: Date.now(), rate: S.rate }; for (const k of ['t', 'cash', 'earned', 'closed', 'lost', 'cols', 'nCars', 'patrol', 'train', 'styled', 'n', 'won', 'wonSeen', 'ops']) o[k] = S[k];
    o.m = { ...S.m }; o.rooms = S.rooms.map(r => ({ type: r.type, x: r.x, y: r.y, rot: r.rot, lv: r.lv, slots: r.slots, style: r.style, styled: r.styled }));
    localStorage.setItem(SAVE, JSON.stringify(o));
  } catch (e) { /* no storage: the run just is not kept */ }
}
function readSave() { try { const o = JSON.parse(localStorage.getItem(SAVE)); return o && o.v === 1 && o.rooms.length ? o : null; } catch (e) { return null; } }
function awayPay(rate, sec) { const s = Math.min(sec, tune.away_cap_h * 3600); return { sec, n: Math.max(0, (rate - wages()) * s * tune.away_rate) }; }
function loadRun(o) {
  newRun(); const { rooms, when, rate, v, mv, ...rest } = o; Object.assign(S, rest);
  if (mv !== 2) S.m = { i: OLD_M[S.m.i] ? mAt(OLD_M[S.m.i]) : MISSIONS.length, t: 0, p: 0 }; S.rooms = [];
  for (const r of rooms) Object.assign(addRoom(r.type, r.x, r.y, r.rot), r);
  S.cars = []; for (let i = 0; i < S.nCars; i++) S.cars.push(newCar(i, 0.5 + i)); layout();
  return awayPay(rate || 0, (Date.now() - when) / 1000);
}
