// PROTOTYPE - NOT FOR PRODUCTION
// Question: posicionar e melhorar salas, vendo as filas se desfazerem, dá sensação de progresso constante?
// Date: 2026-12-26
// The chief's office: the phone brings simple calls, the computer keeps every one of them, and a car or
// a team on foot goes out to solve it. Rules only, no drawing. A call never kills anyone: at worst an
// agent comes back tired or the car needs a repair.
'use strict';
// One table of states for the phone, the computer and the rules
const CALL_ST = { novo: 'Novo', aceito: 'Aceito', andamento: 'Em andamento', concluido: 'Concluído', recusado: 'Recusado', expirado: 'Expirado' };
// car: needs one, and it brings its own two officers; foot: how many agents walk there instead
const CALLS = {
  som: { name: 'Perturbação do sossego', car: true, foot: 0, need: '1 viatura e 2 policiais', says: [
    { t: 'Festa que não acaba', d: 'Moradores reclamam de som alto desde a madrugada.', end: 'O som foi desligado e a rua voltou a dormir.' },
    { t: 'Briga por causa do muro', d: 'Dois vizinhos discutem aos gritos na calçada.', end: 'Os vizinhos conversaram e fizeram um acordo.' },
    { t: 'Ensaio na garagem', d: 'Uma banda toca com o portão aberto, e ninguém consegue descansar.', end: 'A banda aceitou ensaiar de tarde.' }] },
  furto: { name: 'Furto em estabelecimento', car: true, foot: 0, need: '1 viatura e 1 policial', says: [
    { t: 'Mochila cheia no mercado', d: 'Os seguranças seguraram um homem na saída do mercado.', end: 'A mercadoria voltou para a prateleira.' },
    { t: 'Tênis novos demais', d: 'Uma loja de calçados deteve um cliente que não passou no caixa.', end: 'A loja recuperou os tênis e agradeceu.' },
    { t: 'Sumiço na farmácia', d: 'O gerente flagrou alguém escondendo produtos no casaco.', end: 'Os produtos foram devolvidos ao gerente.' }] },
  transito: { name: 'Acidente de trânsito', car: true, foot: 0, need: '1 viatura', says: [
    { t: 'Batida no cruzamento', d: 'Dois carros bateram. Ninguém se feriu, mas a rua parou.', end: 'Os carros foram retirados e a rua foi liberada.' },
    { t: 'Caminhão atravessado', d: 'Um caminhão ficou preso na curva e bloqueou a avenida.', end: 'O caminhão saiu com ajuda e o trânsito andou.' },
    { t: 'Poste no caminho', d: 'Um carro encostou num poste. O motorista está bem.', end: 'O local foi sinalizado até a chegada do guincho.' }] },
  apoio: { name: 'Apoio comunitário', car: false, foot: 2, need: '2 agentes, a pé', says: [
    { t: 'Feira da escola', d: 'A escola do bairro pede ajuda para organizar a entrada da feira.', end: 'A feira foi tranquila e as crianças adoraram a visita.' },
    { t: 'Corrida do bairro', d: 'Os organizadores pedem escolta para os corredores.', end: 'Todos cruzaram a chegada em segurança.' },
    { t: 'Travessia dos idosos', d: 'Um grupo de idosos vai ao parque e pede companhia.', end: 'O grupo chegou bem e pediu para repetir.' }] },
};
const fleet = () => S.cars.filter(c => !c.once).sort((a, b) => a.i - b.i), unit = i => S.cars.find(c => !c.once && c.i === i);
const carFree = c => !c.call && c.st !== 'fix';
const callOf = id => S.calls.find(k => k.id === id) || S.callLog.find(k => k.id === id);
const ringing = () => S.calls.filter(k => k.st === 'novo');
const callHelp = team => team.reduce((n, a) => n + tune.call_help * (1 + tune.call_help_lv * (a.lv - 1)), 0);
const callTime = (k, team) => tune[`call_${k.type}_time`] / (1 + callHelp(team));
const callRisk = team => tune.call_risk * tune.call_calm ** team.length;

function newCall() {
  const able = S.agents.filter(goesOut).length, last = S.lastCall, pool = Object.keys(CALLS).filter(t => t !== last && able >= CALLS[t].foot);
  const type = pool[Math.floor(rng() * pool.length)], C = CALLS[type], v = Math.floor(rng() * C.says.length);
  const k = { id: S.callN++, type, v, st: 'novo', t: tune.call_ring, car: null, team: [], phase: '', time: 0, risk: 0, hurt: '', log: ['O telefone tocou'],
    cash: Math.round(tune[`call_${type}_cash`] * tune.call_growth ** (S.lvl - 1)), rep: Math.ceil(tune[`call_${type}_rep`] * xpNeed(S.lvl)) }; // the prize is fixed now: what the phone says is what it pays
  S.lastCall = type; S.calls.push(k); emit('ring', { id: k.id }); return k;
}
function fileCall(k, st, why) { // out of the active list, into the history
  k.st = st; k.log.push(why); S.calls.splice(S.calls.indexOf(k), 1); S.callLog.unshift(k); if (S.callLog.length > 12) S.callLog.pop();
}
Object.assign(act, {
  callYes(k) { if (!k || k.st !== 'novo') return false; k.st = 'aceito'; k.t = tune.call_wait; k.log.push('Você aceitou o chamado'); return true; },
  callNo(k) { if (!k || k.st !== 'novo') return false; fileCall(k, 'recusado', 'Você recusou o chamado'); return true; },
  callGo(k, i, team) {
    if (!k || callBlock(k, i, team)) return false; const C = CALLS[k.type]; k.st = 'andamento'; k.phase = 'ida'; k.time = callTime(k, team); k.risk = callRisk(team); k.team = team.map(a => a.id); for (const a of team) a.busy = true;
    if (C.car) { k.car = i; unit(i).call = k.id; unit(i).out = false; } else footOut(k);
    k.log.push(`Você enviou ${[C.car ? `a viatura ${i + 1}` : '', ...team.map(a => agentDef(a.id).name)].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1')}`); layout(); emit('sent', {}); return true;
  },
});
function callBlock(k, i, team) { // '' when it can go, or what is missing
  const C = CALLS[k.type], c = i === null ? null : unit(i); if (k.st !== 'aceito') return 'Aceite o chamado primeiro';
  if (C.car && !c) return fleet().some(carFree) ? 'Escolha uma viatura' : 'Sem viatura livre'; if (C.car && !carFree(c)) return 'Viatura ocupada';
  if (team.length > 2 || !team.every(a => a && goesOut(a) && free(a))) return 'Agente ocupado'; return team.length < C.foot ? `Escolha ${C.foot} agentes` : '';
}
const OUTX = EX + 9, walkers = (k, st) => S.people.some(p => p.callId === k.id && p.st === st);
const kindsOf = k => { const t = k.team.map(id => agentDef(id).k); while (t.length < (k.type === 'som' ? 2 : 1)) t.push('patrulheiro'); return t; }; // the car's own officers fill the places left
function footOut(k) { kindsOf(k).forEach((kind, i) => person({ kind, callId: k.id, st: 'foot', x: EX + 0.5, y: ROWS - 0.4 - i * 0.6 })); }
function toCar(k, c) { kindsOf(k).forEach((kind, i) => person({ kind, callId: k.id, st: 'tocar', tx: c.stop - 0.2 + i * 0.4, x: EX + 0.5, y: ROWS - 0.4 - i * 0.6 })); }
function comeHome(k, x, y, st) { kindsOf(k).forEach((kind, i) => person({ kind, callId: k.id, cop: true, stay: true, st, x: x - i * 0.6, y })); }
function stepWalker(p, dt) { // officers on a call, between the door and the street; true when it moved one
  if (p.st === 'tocar' || p.st === 'foot') {
    if (!p.outside) { if (goTo(p, EX + 0.5, ROWS + 0.5, dt, 1.4)) p.outside = true; return true; }
    if (goTo(p, p.st === 'foot' ? OUTX : p.tx, ROWS + (p.st === 'foot' ? 0.55 : 1.1), dt, 1.4)) p.dead = true; return true;
  }
  if (p.st === 'home') { if (goTo(p, EX + 0.5, ROWS + 0.55, dt, 1.4)) p.st = 'enter'; return true; }
  return false;
}
function stepCallCar(c, dt) { // a car on a call; true when the usual patrol must not move it
  if (c.st === 'fix') { c.wait -= dt; if (c.wait <= 0) { c.st = 'go'; emit('fixed', { i: c.i }); } return true; }
  const k = c.call && callOf(c.call); if (!k) return false;
  if (c.st === 'board') { if (!walkers(k, 'tocar')) { c.st = 'go'; c.out = true; emit('siren', {}); } return true; }
  if (c.st === 'field') { c.wait -= dt; k.t = Math.max(0, c.wait); if (c.wait <= 0) { k.phase = 'volta'; c.st = 'come'; c.x = -11; } return true; }
  if (c.st === 'go' && c.out && c.x > 29.8) { // just before the usual patrol would take the car back
    c.st = 'field'; c.wait = k.t = k.time; k.phase = 'local'; k.log.push('A equipe chegou ao local'); return true; }
  if (c.st === 'drop' && !c.left) {
    c.wait -= dt; if (c.wait > 0) return true;
    if (k.phase === 'volta') { comeHome(k, c.x, ROWS + 1.1, 'enter'); if (k.type === 'furto') person({ kind: TIER_KIND[0], tier: 0, st: 'enter', stage: 0, x: c.x + 0.6, y: ROWS + 1.1 }); // the thief comes along, and is one more case
      c.call = 0; c.out = false; endCall(k); if (k.hurt === 'car') { c.st = 'fix'; c.wait = c.fixT = tune.call_fix; } else c.st = 'go'; }
    else { c.st = 'board'; toCar(k, c); }
    return true;
  }
  return false;
}
function endCall(k) {
  const C = CALLS[k.type], team = k.team.map(owned); S.cash += k.cash; S.earned += k.cash; addXp(k.rep); for (const a of team) { a.busy = false; a.fi += tune.call_tokens; }
  if (rng() < k.risk) { if (team.length && (!C.car || rng() < 0.5)) { const a = team[Math.floor(rng() * team.length)]; a.rest = tune.call_tired; a.tired = true; k.hurt = a.id; } else if (C.car) k.hurt = 'car'; }
  k.phase = ''; fileCall(k, 'concluido', C.says[k.v].end); if (k.hurt) k.log.push(hurtText(k)); S.callsWon++; for (const m of S.ms) if (mission(m.id).call) m.p++; layout(); emit('callend', { id: k.id });
}
const hurtText = k => k.hurt === 'car' ? `A viatura ${k.car + 1} foi para reparo` : k.hurt ? `${agentDef(k.hurt).name} voltou com cansaço e vai descansar` : '';
function stepCalls(dt) {
  S.callT -= dt; const n = ringing().length; if (!S.calls.length && S.ms.some(m => mission(m.id).call && !m.ok)) S.callT = Math.min(S.callT, 8); // a mission asks for one: do not make it wait
  if (S.callT <= 0) { S.callT = tune.call_every * (0.8 + rng() * 0.4); if (n < tune.call_queue) newCall(); }
  for (const k of [...S.calls]) {
    if (k.st !== 'andamento') { k.t -= dt; if (k.t <= 0) { const was = k.st; fileCall(k, 'expirado', was === 'novo' ? 'Ninguém atendeu a tempo' : 'Nenhuma equipe saiu a tempo'); emit('late', { id: k.id }); } continue; }
    if (k.car !== null) continue; // the car moves these along
    if (k.phase === 'ida') { if (!walkers(k, 'foot')) { k.phase = 'local'; k.t = k.time; k.log.push('A equipe chegou ao local'); } }
    else if (k.phase === 'local') { k.t -= dt; if (k.t <= 0) { k.phase = 'volta'; comeHome(k, -3.5, ROWS + 0.55, 'home'); } }
    else if (!walkers(k, 'home')) endCall(k);
  }
}
// ---- Kept between sessions: a team on the street is found at the scene again ------------------
const saveCalls = () => ({ calls: S.calls, callLog: S.callLog, callT: S.callT, callN: S.callN, callsWon: S.callsWon, lastCall: S.lastCall, fixes: fleet().map(c => c.st === 'fix' ? c.wait : 0) });
function loadCalls(fixes) {
  (fixes || []).forEach((w, i) => { const c = unit(i); if (w > 0 && c) Object.assign(c, { st: 'fix', wait: w, fixT: tune.call_fix, x: c.stop, y: ROWS + 1.75 }); });
  for (const k of S.calls) if (k.st === 'andamento') {
    for (const id of k.team) owned(id).busy = true; const t = k.phase === 'ida' ? k.time : k.phase === 'local' ? k.t : 0.1; if (k.phase === 'ida') k.log.push('A equipe chegou ao local'); k.phase = 'local'; k.t = t;
    if (k.car !== null) Object.assign(unit(k.car), { call: k.id, out: true, st: 'field', wait: t });
  }
  if (!S.rooms.some(r => r.type === 'chefe')) placeChief(); // a save from before the office
}
function placeChief() { // the first free spot, near the entrance if it can be; the phone button works without the room
  let b = null, bd = 1e9; for (const rot of [0, 1]) for (let x = 0; x < S.cols; x++) for (let y = 0; y < ROWS; y++) { const d = Math.hypot(x - 2, y - 9) + rot; if (d < bd && !canPlace('chefe', x, y, rot)) { bd = d; b = [x, y, rot]; } }
  if (b) { addRoom('chefe', ...b); layout(); }
}
