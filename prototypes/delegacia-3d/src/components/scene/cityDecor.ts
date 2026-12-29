// PROTOTYPE - NOT FOR PRODUCTION
/** Ruas, calçadas e prédios em volta da delegacia. Só visual. Cada quarteirão é uma malha, para a câmera descartar o que não aparece. */
import { CITY, EAST_ROAD, NORTH_ROAD, POLICE_LANE_END, SOUTH_ROAD, STOP_GAP, WEST_ROAD, type Road } from '../../config/streets.ts';
import { rngOf } from './personGenerator.ts';
import { propKit, type PropKit } from './propKit.ts';

const EAST = Math.PI / 2;
const SIDEWALK = '#cec3b5', CURB = '#b3a898', GRASS = '#8eb35d', LAWN = '#a3c06f', PAVED = '#b9b0a4';
const LINE = '#eee5d6', YELLOW = '#e0ae3e', ASPHALT = '#5f5b57';
const WALLS = ['#d9b48a', '#c98a6b', '#b9c2c4', '#e3d3b4', '#a9b7a0', '#c7a08c', '#9fb0bd', '#e0c7a2'];
const ROOFS = ['#b0593f', '#8f4b3a', '#6d7a86', '#a86a45'];
const AWNINGS = ['#c0483b', '#3f6fa5', '#4f8f6a', '#e0a63a'];
const GLASS = ['#6f93a8', '#7fa6bb', '#5f8398'];
const TRIM = '#efe6d6';

const flat = (k: PropKit, x0: number, x1: number, z0: number, z1: number, y: number, h: number, color: string) =>
  k.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, h, z1 - z0, color);

/** Árvore de calçada, como as do pátio. */
export function streetTree(k: PropKit, size: number, turn: number) {
  k.at(0, 0, 0, turn, () => {
    k.tube(0, 0, 0, 0.1 * size, 0.16 * size, 1 * size, '#7a5638', 6);
    k.tube(0, 0.75 * size, 0, 0.8 * size, 0.45 * size, 0.55 * size, '#6f9e45', 7);
    k.tube(0, 1.3 * size, 0, 0.5 * size, 0.8 * size, 0.6 * size, '#7aab4d', 7);
    k.tube(0, 1.9 * size, 0, 0.12 * size, 0.5 * size, 0.5 * size, '#86b657', 7);
  });
}

/** Poste com braço para a rua (+z). */
function lamp(k: PropKit) {
  k.tube(0, 0, 0, 0.06, 0.1, 3.6, '#4a525c', 6);
  k.box(0, 3.55, 0.5, 0.07, 0.07, 1.1, '#4a525c');
  k.box(0, 3.45, 1, 0.22, 0.1, 0.42, '#39434f');
  k.box(0, 3.43, 1, 0.16, 0.03, 0.34, '#fff0bd');
}

interface Plan { w: number; d: number; h: number; house: boolean; seed: number }

/** Prédio com a base no centro. Janelas só nos dois lados que a câmera vê (+z e +x). */
function building(k: PropKit, { w, d, h, house, seed }: Plan) {
  const rng = rngOf(seed);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rng() * list.length)];
  const wall = pick(WALLS), glass = pick(GLASS);
  const FLOOR = 1.9;
  const floors = Math.max(1, Math.round(h / FLOOR));
  const height = floors * FLOOR + 0.3;
  k.box(0, 0, 0, w + 0.12, 0.3, d + 0.12, '#8d857b');
  k.box(0, 0, 0, w, height, d, wall);
  /** Uma face; `size` = largura dela. */
  const face = (size: number, front: boolean) => {
    const columns = Math.max(2, Math.floor(size / 1.9));
    const step = size / columns;
    for (let f = 0; f < floors; f++) {
      const y = 0.3 + f * FLOOR + 0.55;
      if (f === 0 && front && !house) {
        // Loja: vitrine, porta e toldo
        k.pane(0, 0.35, 0.02, size - 0.8, 1.25, '#37516a');
        for (let c = 1; c < columns; c++) k.pane((c / columns - 0.5) * (size - 0.8), 0.35, 0.03, 0.09, 1.25, TRIM);
        k.at(0, 1.55, 0, 0, () => k.box(0, 0, 0.42, size - 0.5, 0.07, 0.9, pick(AWNINGS)), 0.22);
        continue;
      }
      for (let c = 0; c < columns; c++) {
        const x = (c + 0.5) * step - size / 2;
        if (f === 0 && house && front && c === 0) { k.pane(x, 0.3, 0.02, 0.75, 1.4, '#7a4c30'); continue; }
        k.pane(x, y - 0.07, 0.02, step * 0.62 + 0.14, 1.09, TRIM);
        k.pane(x, y, 0.03, step * 0.62, 0.95, rng() < 0.12 ? '#f0d58c' : glass);
      }
    }
  };
  k.at(0, 0, d / 2, 0, () => face(w, true));
  k.at(w / 2, 0, 0, EAST, () => face(d, false));
  if (house) {
    const roof = pick(ROOFS);
    k.box(0, height, 0, w + 0.5, 0.12, d + 0.5, TRIM);
    k.taper(0, height + 0.12, 0, [w + 0.5, d + 0.5], w > d ? [w * 0.55, 0.15] : [0.15, d * 0.55], 1.3, roof);
    k.box(w * 0.28, height + 0.5, -d * 0.12, 0.45, 1.1, 0.45, '#9c5c46');
    return;
  }
  // Cobertura com mureta, ar-condicionado e caixa-d'água
  k.box(0, height, 0, w + 0.16, 0.12, d + 0.16, TRIM);
  k.box(0, height + 0.12, 0, w - 0.3, 0.02, d - 0.3, '#a39b90');
  for (const z of [-1, 1]) k.box(0, height + 0.1, z * (d / 2 - 0.05), w + 0.1, 0.32, 0.16, wall);
  for (const x of [-1, 1]) k.box(x * (w / 2 - 0.05), height + 0.1, 0, 0.16, 0.32, d + 0.1, wall);
  for (let i = 0; i < 2; i++) k.at((rng() - 0.5) * w * 0.55, height + 0.14, (rng() - 0.5) * d * 0.5, 0, () => { k.box(0, 0, 0, 1.1, 0.6, 0.85, '#c3cad0'); k.tube(0, 0.6, 0, 0.3, 0.3, 0.05, '#59636e', 10); });
  if (h > 6) k.at(-w * 0.25, height + 0.14, -d * 0.22, 0, () => { k.box(0, 0, 0, 1.8, 0.7, 1.8, '#a39b90'); k.tube(0, 0.7, 0, 0.75, 0.75, 1.1, '#6f93a8', 10); k.tube(0, 1.8, 0, 0.2, 0.78, 0.25, '#5f8398', 10); });
}

interface Block { x: Road; z: Road; seed: number; /** Na frente da câmera: só construções baixas, para não tapar a rua. */ low: boolean }

/** Quarteirão com calçada em volta e lotes em fileiras. */
function drawBlock(k: PropKit, { x, z, seed, low }: Block) {
  const rng = rngOf(seed);
  flat(k, x.from, x.to, z.from, z.to, 0, 0.05, CURB);
  flat(k, x.from + 0.15, x.to - 0.15, z.from + 0.15, z.to - 0.15, 0.05, 0.02, SIDEWALK);
  flat(k, x.from + 2.4, x.to - 2.4, z.from + 2.4, z.to - 2.4, 0.07, 0.02, low ? LAWN : PAVED);
  // As fileiras partem da rua mais perto da delegacia.
  const nearZ = Math.abs(z.to + 15) < Math.abs(z.from + 15) && z.to < 0 ? -1 : 1;
  const depth = z.to - z.from - 5;
  const rows = Math.max(1, Math.floor(depth / 13));
  for (let r = 0; r < rows; r++) {
    const pitch = depth / rows;
    const cz = nearZ === -1 ? z.to - 2.5 - pitch * (r + 0.5) : z.from + 2.5 + pitch * (r + 0.5);
    // Os lotes saem sempre da esquina mais perto da delegacia.
    const west = x.to === WEST_ROAD.from;
    let used = 0;
    const room = x.to - x.from - 5.8;
    while (used < room - 5) {
      const w = Math.min(7 + rng() * 5, room - used);
      const at = west ? x.to - 2.9 - used - w : x.from + 2.9 + used;
      const d = Math.min(pitch - 2.6, 7.5 + rng() * 3);
      const house = low && rng() < 0.65;
      const h = low ? (r === 0 ? 1.9 : 3.8) : (r === 0 ? 5.7 : 9.5) + rng() * 7;
      const cx = at + w / 2;
      // Lote de árvores de vez em quando
      if (rng() < 0.14) {
        flat(k, at, at + w, cz - d / 2, cz + d / 2, 0.09, 0.02, GRASS);
        for (let i = 0; i < 5; i++) k.at(at + 1 + rng() * (w - 2), 0.1, cz + (rng() - 0.5) * (d - 2), 0, () => streetTree(k, 1.1 + rng() * 0.6, rng() * 6));
      } else k.at(cx, 0.09, nearZ === -1 ? cz + (pitch - 2.6 - d) / 2 : cz, 0, () => building(k, { w, d, h, house, seed: seed * 1000 + r * 100 + Math.round(at) }));
      used += w + 1.4 + rng() * 1.6;
    }
  }
  // Árvores e postes na calçada, do lado que se vê
  for (let sx = x.from + 4; sx < x.to - 3; sx += 9) {
    const edge = nearZ === -1 ? z.to - 1 : z.from + 1;
    k.at(sx, 0.07, edge, 0, () => streetTree(k, low ? 0.9 : 1.2, sx));
    k.at(sx + 4.5, 0.07, edge, nearZ === -1 ? 0 : Math.PI, () => lamp(k));
  }
  if (x.to === WEST_ROAD.from || x.from === EAST_ROAD.to) for (let sz = z.from + 4; sz < z.to - 3; sz += 9) {
    const west = x.to === WEST_ROAD.from;
    const edge = west ? x.to - 1 : x.from + 1;
    k.at(edge, 0.07, sz, 0, () => streetTree(k, low ? 0.9 : 1.2, sz));
    k.at(edge, 0.07, sz + 4.5, west ? EAST : -EAST, () => lamp(k));
  }
}

/** Do lado de fora das quatro ruas: oito quarteirões. */
const BANDS = {
  x: [{ from: CITY.xStart, to: WEST_ROAD.from }, { from: WEST_ROAD.to, to: EAST_ROAD.from }, { from: EAST_ROAD.to, to: CITY.xEnd }],
  z: [{ from: CITY.zStart, to: NORTH_ROAD.from }, { from: NORTH_ROAD.to, to: SOUTH_ROAD.from }, { from: SOUTH_ROAD.to, to: CITY.zEnd }],
};
export const BLOCKS: readonly Block[] = BANDS.z.flatMap((z, j) => BANDS.x.flatMap((x, i) => (i === 1 && j === 1 ? [] : [{ x, z, seed: 7 + j * 3 + i, low: j === 2 || i === 2 }])));

export function blockGeometry(block: Block) {
  const k = propKit();
  drawBlock(k, block);
  return k.build();
}

/** O quarteirão da delegacia: calçada em volta, gramado, árvores e duas lojas baixas a leste. */
export const HOME = { x: BANDS.x[1], z: BANDS.z[1] };
export function homeBlockGeometry() {
  const k = propKit();
  const { x, z } = HOME;
  // A calçada da frente fica fora: o pátio e a rua se encontram nela.
  flat(k, x.from, x.from + 2, z.from, z.to, 0, 0.04, SIDEWALK);
  flat(k, x.to - 2, x.to, z.from, z.to, 0, 0.04, SIDEWALK);
  flat(k, x.from + 2, x.to - 2, z.from, z.from + 2, 0, 0.04, SIDEWALK);
  flat(k, x.from + 2, x.to - 2, z.to - 2.5, z.to, 0, 0.04, SIDEWALK);
  flat(k, x.from + 2, x.to - 2, z.from + 2, 38, 0, 0.03, GRASS);
  flat(k, x.from + 2, 0, 38, z.to - 2.5, 0, 0.03, GRASS);
  flat(k, 43, x.to - 2, 38, z.to - 2.5, 0, 0.03, GRASS);
  for (let i = 0; i < 4; i++) k.at(53, 0.03, -6 + i * 14.5, 0, () => building(k, { w: 11, d: 9.5, h: 1.9, house: i % 2 === 1, seed: 90 + i }));
  const rng = rngOf(41);
  for (let i = 0; i < 8; i++) k.at(38 + rng() * 5.5, 0.03, -10 + i * 5.6 + rng() * 2, 0, () => streetTree(k, 1.1 + rng() * 0.5, i));
  for (let i = 0; i < 9; i++) k.at(-4.6 + rng() * 2.4, 0.03, -10 + i * 6.4 + rng() * 2, 0, () => streetTree(k, 0.95 + rng() * 0.45, i));
  for (let i = 0; i < 7; i++) k.at(1 + i * 6, 0.03, -10.8 + rng() * 0.8, 0, () => streetTree(k, 1 + rng() * 0.4, i));
  for (const lz of [-8, 6, 20, 34]) k.at(x.from + 0.8, 0.04, lz, -EAST, () => lamp(k));
  for (const lx of [-4, 14, 32, 50]) k.at(lx, 0.04, z.from + 0.8, Math.PI, () => lamp(k));
  return k.build();
}

/** Pinturas do asfalto e postes dos semáforos. */
export function roadGeometry() {
  const k = propKit();
  const { xStart, xEnd, zStart, zEnd } = CITY;
  for (const r of [NORTH_ROAD, SOUTH_ROAD]) flat(k, xStart, xEnd, r.from, r.to, 0, 0.012, ASPHALT);
  for (const r of [WEST_ROAD, EAST_ROAD]) flat(k, r.from, r.to, zStart, zEnd, 0, 0.011, ASPHALT);
  const roadsX = [WEST_ROAD, EAST_ROAD], roadsZ = [NORTH_ROAD, SOUTH_ROAD];
  const M = STOP_GAP;
  /** Trechos entre cruzamentos. */
  const gaps = (from: number, to: number, cross: readonly Road[]) => { const out: [number, number][] = []; let a = from; for (const c of cross) { out.push([a, c.from - M]); a = c.to + M; } out.push([a, to]); return out; };
  const line = (axis: 'x' | 'z', at: number, a: number, b: number, w: number, color: string) => (axis === 'x' ? flat(k, a, b, at - w / 2, at + w / 2, 0.012, 0.012, color) : flat(k, at - w / 2, at + w / 2, a, b, 0.012, 0.012, color));
  const dashes = (axis: 'x' | 'z', at: number, color: string) => { for (const [a, b] of gaps(axis === 'x' ? xStart : zStart, axis === 'x' ? xEnd : zEnd, axis === 'x' ? roadsX : roadsZ)) for (let p = a + 1; p + 2 < b; p += 4.5) line(axis, at, p, p + 2.2, 0.18, color); };
  dashes('x', -19, YELLOW);
  dashes('z', -14, YELLOW);
  dashes('z', 66, YELLOW);
  for (const [a, b] of gaps(xStart, xEnd, roadsX)) { for (const o of [-0.14, 0.14]) line('x', 56.5 + o, a, b, 0.12, YELLOW); line('x', POLICE_LANE_END + 0.1, a, b, 0.2, LINE); }
  // Faixas de pedestres e linha de parada
  for (const x of roadsX) for (const z of roadsZ) {
    for (const [edge, out] of [[x.from, -1], [x.to, 1]] as const) for (let p = z.from + 0.6; p < z.to - 0.4; p += 1.1) flat(k, Math.min(edge + out * 0.4, edge + out * 2.2), Math.max(edge + out * 0.4, edge + out * 2.2), p, p + 0.55, 0.012, 0.012, LINE);
    for (const [edge, out] of [[z.from, -1], [z.to, 1]] as const) for (let p = x.from + 0.6; p < x.to - 0.4; p += 1.1) flat(k, p, p + 0.55, Math.min(edge + out * 0.4, edge + out * 2.2), Math.max(edge + out * 0.4, edge + out * 2.2), 0.012, 0.012, LINE);
    for (const { x: px, z: pz } of lightPosts(x, z)) { k.tube(px, 0, pz, 0.06, 0.09, 2.9, '#39434f', 6); k.box(px, 2.5, pz, 0.34, 0.95, 0.34, '#22272d'); }
  }
  return k.build();
}

/** Dois semáforos por cruzamento, em cantos opostos. */
export const lightPosts = (x: Road, z: Road) => [{ x: x.from - 0.7, z: z.from - 0.7 }, { x: x.to + 0.7, z: z.to + 0.7 }];

/** As lentes: `x` = as que valem para as ruas leste-oeste, viradas para +x; `z` = as da outra direção, viradas para +z. */
export function lensGeometry(axis: 'x' | 'z', upper: boolean) {
  const k = propKit();
  for (const rx of [WEST_ROAD, EAST_ROAD]) for (const rz of [NORTH_ROAD, SOUTH_ROAD]) for (const p of lightPosts(rx, rz)) k.at(p.x, upper ? 3.18 : 2.78, p.z, axis === 'x' ? EAST : 0, () => k.disc(0, 0, 0.18, 0.13, 0.04, '#ffffff', 10));
  return k.build();
}
