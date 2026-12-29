// PROTOTYPE - NOT FOR PRODUCTION
/** Gerador de viaturas low-poly: carroceria, vidros, rodas e acessórios são formas feitas aqui. Frente para +z, chão em y = 0. */
export const CAR_OPTIONS = {
  shape: ['sedã', 'esportivo', 'hatch', 'utilitário', 'blindado', 'furgão', 'picape', 'ônibus'],
  livery: ['lisa', 'faixa lateral', 'capô e tampa', 'duas cores', 'faixa central'],
} as const;
export type CarShape = (typeof CAR_OPTIONS)['shape'][number];
export const CAR_EXTRAS = ['siren', 'bullbar', 'spoiler', 'rack', 'antenna', 'spare', 'bars', 'badge'] as const;
export const CAR_RANGES = {
  length: { label: 'Comprimento', min: 0.85, max: 1.15 },
  width: { label: 'Largura', min: 0.9, max: 1.1 },
  height: { label: 'Altura', min: 0.9, max: 1.2 },
  wheel: { label: 'Rodas', min: 0.85, max: 1.25 },
} as const;
export type CarSpec = Record<keyof typeof CAR_RANGES, number> & Record<(typeof CAR_EXTRAS)[number], boolean> & {
  shape: CarShape;
  livery: (typeof CAR_OPTIONS)['livery'][number];
  colors: { body: string; second: string; trim: string; glass: string; rim: string };
};

type Point = [number, number, number];
/** Triângulos soltos: 9 números por triângulo, e uma cor para cada. */
export interface Mesh { position: number[]; color: string[] }
export interface CarModel {
  body: Mesh;
  /** Um par de rodas, com o eixo na origem; gira em torno de x. */
  axle: Mesh;
  axles: { y: number; z: number }[];
  wheelRadius: number;
  /** Centro da base do giroflex, ou nada. */
  siren: Point | null;
  /** Do chão ao teto. */
  height: number;
}

/** Corte da carroceria: altura do ombro e do meio (capô, tampa), e meia largura. */
interface Cut { z: number; shoulder: number; top: number; w: number }
interface Cabin { rear: number; front: number; roofRear: number; roofFront: number; roof: number; base: number; roofW: number; pillars: readonly number[] }
interface Frame { floor: number; cuts: readonly Cut[]; cabin: Cabin; axles: readonly [number, number]; wheel: number; flares?: boolean; bed?: readonly [number, number] }

const cuts = (...rows: [z: number, shoulder: number, top: number, w: number][]): Cut[] => rows.map(([z, shoulder, top, w]) => ({ z, shoulder, top, w }));
const FRAMES: Record<CarShape, Frame> = {
  sedã: {
    floor: 0.24, wheel: 0.35, axles: [-1.3, 1.32],
    cuts: cuts([-2.14, 0.68, 0.72, 0.72], [-1.98, 0.83, 0.88, 0.82], [-1.3, 0.87, 0.93, 0.87], [0.8, 0.85, 0.92, 0.87], [1.5, 0.78, 0.85, 0.85], [1.98, 0.68, 0.74, 0.79], [2.14, 0.56, 0.6, 0.68]),
    cabin: { rear: -1.42, front: 0.98, roofRear: -0.82, roofFront: 0.2, roof: 1.43, base: 0.79, roofW: 0.6, pillars: [0.47] },
  },
  esportivo: {
    floor: 0.2, wheel: 0.34, axles: [-1.3, 1.32],
    cuts: cuts([-2.08, 0.72, 0.78, 0.76], [-1.9, 0.86, 0.9, 0.87], [-1.25, 0.86, 0.91, 0.91], [-0.2, 0.74, 0.84, 0.86], [0.9, 0.74, 0.8, 0.88], [1.55, 0.71, 0.76, 0.86], [1.95, 0.57, 0.61, 0.76], [2.12, 0.43, 0.45, 0.58]),
    cabin: { rear: -1.62, front: 1.0, roofRear: -0.62, roofFront: 0.06, roof: 1.2, base: 0.76, roofW: 0.54, pillars: [0.55] },
  },
  hatch: {
    floor: 0.24, wheel: 0.34, axles: [-1.16, 1.18],
    cuts: cuts([-1.86, 0.78, 0.82, 0.76], [-1.72, 0.9, 0.94, 0.83], [0.7, 0.86, 0.94, 0.86], [1.35, 0.78, 0.85, 0.84], [1.74, 0.66, 0.72, 0.76], [1.88, 0.52, 0.56, 0.62]),
    cabin: { rear: -1.76, front: 0.9, roofRear: -1.36, roofFront: 0.12, roof: 1.47, base: 0.78, roofW: 0.62, pillars: [0.3, 0.64] },
  },
  utilitário: {
    floor: 0.36, wheel: 0.42, axles: [-1.38, 1.42], flares: true,
    cuts: cuts([-2.2, 1, 1.04, 0.86], [-2.08, 1.08, 1.1, 0.91], [0.9, 1.06, 1.12, 0.92], [1.85, 1, 1.07, 0.9], [2.12, 0.92, 0.98, 0.85], [2.2, 0.78, 0.82, 0.8]),
    cabin: { rear: -2.12, front: 1.02, roofRear: -1.94, roofFront: 0.42, roof: 1.8, base: 0.85, roofW: 0.72, pillars: [0.33, 0.66] },
  },
  blindado: {
    floor: 0.46, wheel: 0.47, axles: [-1.42, 1.46], flares: true,
    cuts: cuts([-2.36, 1.12, 1.16, 0.92], [-2.24, 1.22, 1.24, 0.98], [0.95, 1.2, 1.26, 0.99], [1.7, 1.12, 1.2, 0.95], [2.26, 0.98, 1.04, 0.86], [2.36, 0.8, 0.84, 0.8]),
    cabin: { rear: -2.3, front: 1.12, roofRear: -2.14, roofFront: 0.66, roof: 2.06, base: 0.93, roofW: 0.76, pillars: [0.36, 0.68] },
  },
  furgão: {
    floor: 0.3, wheel: 0.38, axles: [-1.5, 1.52],
    cuts: cuts([-2.4, 1, 1.02, 0.9], [-2.3, 1.08, 1.1, 0.95], [1.5, 1.05, 1.1, 0.95], [2.1, 0.94, 1, 0.9], [2.34, 0.78, 0.82, 0.8], [2.42, 0.62, 0.64, 0.72]),
    cabin: { rear: -2.34, front: 1.86, roofRear: -2.24, roofFront: 1.0, roof: 2.1, base: 0.9, roofW: 0.76, pillars: [0.35, 0.7] },
  },
  picape: {
    floor: 0.36, wheel: 0.42, axles: [-1.45, 1.5], flares: true, bed: [-2.2, -0.75],
    cuts: cuts([-2.36, 0.98, 1, 0.86], [-2.26, 1.06, 1.07, 0.92], [0.95, 1.02, 1.08, 0.92], [1.8, 0.96, 1.04, 0.9], [2.22, 0.86, 0.92, 0.84], [2.34, 0.72, 0.76, 0.76]),
    cabin: { rear: -0.72, front: 1.12, roofRear: -0.5, roofFront: 0.42, roof: 1.76, base: 0.85, roofW: 0.7, pillars: [0.46] },
  },
  ônibus: {
    floor: 0.36, wheel: 0.46, axles: [-2.05, 1.7],
    cuts: cuts([-2.9, 1.16, 1.18, 1.02], [-2.8, 1.24, 1.26, 1.08], [2.55, 1.24, 1.26, 1.08], [2.8, 1.18, 1.2, 1.03], [2.9, 1.02, 1.04, 0.95]),
    cabin: { rear: -2.84, front: 2.8, roofRear: -2.74, roofFront: 2.54, roof: 2.36, base: 1.05, roofW: 0.92, pillars: [0.17, 0.34, 0.51, 0.68, 0.84] },
  },
};

const TIRE = '#23262b', CHROME = '#59626d', LAMP = '#fff3cf', AMBER = '#f0982e', BRAKE = '#c8352c', PLATE = '#e9ecef', GOLD = '#f2b705';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Monta a viatura. A mesma ficha dá sempre o mesmo carro. */
export function generateCar(spec: CarSpec): CarModel {
  const { colors } = spec;
  const frame = FRAMES[spec.shape];
  const [sx, sy, sz] = [spec.width, spec.height, spec.length];
  const floor = frame.floor;
  const wheelRadius = frame.wheel * spec.wheel;
  const at = frame.cuts.map((c) => ({ z: c.z * sz, shoulder: floor + (c.shoulder - floor) * sy, top: floor + (c.top - floor) * sy, w: c.w * sx }));
  const [back, nose] = [at[0], at.at(-1)!];
  const c = frame.cabin;
  const cabin = { ...c, rear: c.rear * sz, front: c.front * sz, roofRear: c.roofRear * sz, roofFront: c.roofFront * sz, roof: floor + (c.roof - floor) * sy, base: c.base * sx, roofW: c.roofW * sx };
  const body: Mesh = { position: [], color: [] };

  /** Faceta em sentido anti-horário para quem olha de fora. */
  const face = (mesh: Mesh, points: readonly Point[], color: string) => {
    for (let i = 2; i < points.length; i++) {
      mesh.position.push(...points[0], ...points[i - 1], ...points[i]);
      mesh.color.push(color);
    }
  };
  const add = (points: readonly Point[], color: string) => face(body, points, color);
  const mirrored = (points: readonly Point[]) => points.map(([x, y, z]): Point => [-x, y, z]).reverse();
  /** A mesma faceta dos dois lados do carro. Escrita para o lado +x. */
  const both = (points: readonly Point[], color: string) => { add(points, color); add(mirrored(points), color); };
  const box = ([x, y, z]: Point, [w, h, d]: Point, color: string) => {
    const p = (a: number, b: number, e: number): Point => [x + (a * w) / 2, y + (b * h) / 2, z + (e * d) / 2];
    add([p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], color);
    add([p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)], color);
    add([p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)], color);
    add([p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)], color);
    add([p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)], color);
    add([p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)], color);
  };
  const pair = ([x, y, z]: Point, size: Point, color: string) => { box([x, y, z], size, color); box([-x, y, z], size, color); };

  /** Corte em qualquer z. */
  const cutAt = (z: number) => {
    const i = Math.min(at.length - 1, Math.max(1, at.findIndex((k) => k.z >= z) < 0 ? at.length - 1 : at.findIndex((k) => k.z >= z)));
    const [a, b] = [at[i - 1], at[i]];
    const t = Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z)));
    return { shoulder: lerp(a.shoulder, b.shoulder, t), top: lerp(a.top, b.top, t), w: lerp(a.w, b.w, t) };
  };
  /** Meio perfil: soleira, vinco, ombro e borda do capô. */
  const profile = ({ shoulder, top, w }: { shoulder: number; top: number; w: number }, z: number): Point[] =>
    [[w * 0.93, floor, z], [w, lerp(floor, shoulder, 0.55), z], [w * 0.955, shoulder, z], [w * 0.8, top, z]];
  /** Ponto da lateral: `t` de 0 (soleira) a 1 (ombro), um pouco para fora da lataria. */
  const side = (z: number, t: number, out = 0.008): Point => {
    const k = profile(cutAt(z), z);
    const p = t < 0.55 ? mix(k[0], k[1], t / 0.55) : mix(k[1], k[2], (t - 0.55) / 0.45);
    return [p[0] + out, p[1], z];
  };
  /** Faixa na lateral, dobrando com ela. */
  const stripe = (z0: number, z1: number, t0: number, t1: number, color: string, out?: number) => {
    const zs = [z0, ...at.map((k) => k.z).filter((z) => z > z0 && z < z1), z1];
    const ts = [t0, ...(t0 < 0.55 && t1 > 0.55 ? [0.55] : []), t1];
    for (let i = 0; i + 1 < zs.length; i++) for (let j = 0; j + 1 < ts.length; j++) {
      both([side(zs[i + 1], ts[j], out), side(zs[i], ts[j], out), side(zs[i], ts[j + 1], out), side(zs[i + 1], ts[j + 1], out)], color);
    }
  };

  // Carroceria.
  const hoodStart = cabin.front - 0.15, trunkEnd = cabin.rear + 0.15;
  const painted = (z: number) => spec.livery === 'capô e tampa' && (z > hoodStart || z < trunkEnd);
  for (let i = 0; i + 1 < at.length; i++) {
    const [a, b] = [profile(at[i], at[i].z), profile(at[i + 1], at[i + 1].z)];
    const middle = (at[i].z + at[i + 1].z) / 2;
    const deck = painted(middle) ? colors.second : colors.body;
    const flank = spec.livery === 'duas cores' && (middle > cabin.front || middle < cabin.rear) ? colors.second : colors.body;
    for (let k = 0; k < 3; k++) both([b[k], a[k], a[k + 1], b[k + 1]], k === 2 ? (spec.livery === 'duas cores' ? flank : deck) : flank);
    add([[-a[3][0], a[3][1], a[3][2]], [-b[3][0], b[3][1], b[3][2]], b[3], a[3]], spec.livery === 'duas cores' ? flank : deck);
    add([a[0], b[0], [-b[0][0], b[0][1], b[0][2]], [-a[0][0], a[0][1], a[0][2]]], TIRE);
  }
  const ends = spec.livery === 'duas cores' || spec.livery === 'capô e tampa' && spec.shape !== 'sedã' ? colors.second : colors.body;
  const [tail, front] = [profile(back, back.z), profile(nose, nose.z)];
  add([...front, ...mirrored(front)], ends);
  add([...tail, ...mirrored(tail)].reverse(), ends);

  // Pintura.
  const doorRear = Math.max(cabin.rear + 0.25, frame.axles[0] * sz + wheelRadius + 0.1), doorFront = Math.min(cabin.front - 0.05, frame.axles[1] * sz - wheelRadius - 0.1);
  if (spec.livery === 'duas cores') stripe(doorRear, doorFront, 0.12, 1, colors.body, 0.004);
  if (spec.livery === 'faixa lateral') stripe(back.z + 0.02, nose.z - 0.1, 0.5, 0.72, colors.second);
  stripe(back.z + 0.05, nose.z - 0.08, 0, 0.14, colors.trim, 0.012);

  // Cabine: quatro cantos embaixo e quatro no teto.
  const sink = 0.03;
  const [rearY, frontY] = [cutAt(cabin.rear).top - sink, cutAt(cabin.front).top - sink];
  const bl: Point = [cabin.base, rearY, cabin.rear], fl: Point = [cabin.base, frontY, cabin.front];
  const br: Point = [cabin.roofW, cabin.roof - 0.05, cabin.roofRear], fr: Point = [cabin.roofW, cabin.roof - 0.05, cabin.roofFront];
  const flip = ([x, y, z]: Point): Point => [-x, y, z];
  const roofColor = colors.body;
  both([fl, bl, br, fr], roofColor);
  add([flip(fl), fl, fr, flip(fr)], roofColor);
  add([bl, flip(bl), flip(br), br], roofColor);
  const inset = 0.1 * sx;
  const top = (p: Point, dz: number): Point => [p[0] - inset, cabin.roof, p[2] + dz];
  const [tb, tf] = [top(br, 0.1), top(fr, -0.1)];
  both([fr, br, tb, tf], roofColor);
  add([flip(fr), fr, tf, flip(tf)], roofColor);
  add([br, flip(br), flip(tb), tb], roofColor);
  add([flip(tb), flip(tf), tf, tb], roofColor);

  /** Vidro num painel de quatro cantos (baixo-esquerda, baixo-direita, alto-direita, alto-esquerda), empurrado para fora. */
  const pane = ([a, b, d, e]: readonly Point[], [u0, u1, v0, v1]: readonly number[], push: Point, color: string, mirror = false) => {
    const spot = (u: number, v: number): Point => { const p = mix(mix(a, b, u), mix(e, d, u), v); return [p[0] + push[0], p[1] + push[1], p[2] + push[2]]; };
    (mirror ? both : add)([spot(u0, v0), spot(u1, v0), spot(u1, v1), spot(u0, v1)], color);
  };
  const shine = spec.shape === 'ônibus' ? 0.86 : 0.9;
  const windshield = [flip(fl), fl, fr, flip(fr)], rearWindow = [bl, flip(bl), flip(br), br];
  pane(windshield, [0.07, 0.93, 0.12, shine], [0, 0.008, 0.012], colors.glass);
  // Reflexo na diagonal do para-brisa.
  pane(windshield, [0.12, 0.32, 0.16, shine - 0.04], [0, 0.012, 0.018], lighten(colors.glass, 0.14));
  pane(rearWindow, spec.shape === 'furgão' ? [0.12, 0.88, 0.4, 0.85] : [0.1, 0.9, 0.16, 0.86], [0, 0.008, -0.012], colors.glass);
  const flank = [fl, bl, br, fr];
  const posts = [0, ...cabin.pillars.map((p) => 1 - p).sort((a, b) => a - b), 1];
  const sideY: [number, number] = [spec.shape === 'blindado' ? 0.34 : 0.14, spec.shape === 'blindado' ? 0.8 : 0.88];
  for (let i = 0; i + 1 < posts.length; i++) {
    // No furgão, só os bancos da frente têm janela.
    if (spec.shape === 'furgão' && i > 0) continue;
    const edge = spec.shape === 'ônibus' ? 0.014 : 0.03;
    const window = [posts[i] + (i === 0 ? edge + 0.02 : edge), posts[i + 1] - (i + 2 === posts.length ? edge + 0.03 : edge), ...sideY];
    pane(flank, window, [0.012, 0.004, 0], colors.glass, true);
    if (spec.bars) for (const u of [0.25, 0.5, 0.75]) { const m = lerp(window[0], window[1], u); pane(flank, [m - 0.004, m + 0.004, ...sideY], [0.026, 0.006, 0], CHROME, true); }
  }
  if (spec.livery === 'faixa central') {
    const w = 0.2 * sx;
    for (let i = 0; i + 1 < at.length; i++) {
      const [a, b] = [at[i], at[i + 1]];
      // Some por baixo da cabine.
      if (a.z > cabin.rear && b.z < cabin.front) continue;
      add([[-w, a.top + 0.008, a.z], [-w, b.top + 0.008, b.z], [w, b.top + 0.008, b.z], [w, a.top + 0.008, a.z]], colors.second);
    }
    add([[-w, floor + 0.14, nose.z + 0.008], [w, floor + 0.14, nose.z + 0.008], [w, nose.top, nose.z + 0.008], [-w, nose.top, nose.z + 0.008]], colors.second);
    add([[-w, cabin.roof + 0.008, tb[2]], [-w, cabin.roof + 0.008, tf[2]], [w, cabin.roof + 0.008, tf[2]], [w, cabin.roof + 0.008, tb[2]]], colors.second);
    add([[-w, fr[1] + 0.008, fr[2] + 0.01], [w, fr[1] + 0.008, fr[2] + 0.01], [w, cabin.roof + 0.008, tf[2]], [-w, cabin.roof + 0.008, tf[2]]], colors.second);
  }

  // Portas: frestas e maçanetas. O ônibus tem uma só, do lado do embarque.
  if (spec.shape === 'ônibus') {
    const z = -1.08 * sz, low = floor + 0.06, high = cabin.roof - 0.26, x = Math.max(...at.map((k) => k.w)) + 0.05;
    box([x - 0.15, (low + high) / 2, z], [0.3, high - low, 0.86], CHROME);
    for (const dz of [-0.2, 0.2]) box([x, lerp(low, high, 0.56), z + dz], [0.02, (high - low) * 0.74, 0.32], colors.glass);
  } else {
    const lines = [doorRear, ...(cabin.pillars.length ? [lerp(cabin.rear, cabin.front, cabin.pillars.at(-1)!)] : []), doorFront].filter((z, i, all) => z >= doorRear && z <= doorFront && all.indexOf(z) === i);
    for (const z of lines) stripe(z - 0.008, z + 0.008, 0.14, 1, colors.trim, 0.012);
    for (const z of lines.slice(1)) { const p = side(z - 0.18, 0.86, 0.02); pair(p, [0.025, 0.03, 0.13], colors.trim); }
  }

  // Arcos das rodas, do lado de fora da lataria.
  const axles = frame.axles.map((z) => ({ y: wheelRadius, z: z * sz }));
  for (const { z } of axles) {
    const r = wheelRadius + 0.06, x = cutAt(z).w + 0.012;
    // O arco não passa do ombro da lataria.
    const ceiling = cutAt(z).shoulder - 0.02;
    const arc = Array.from({ length: 9 }, (_, i): [number, number] => { const t = (i / 8) * Math.PI; return [Math.cos(t), Math.sin(t)]; });
    const rim = arc.map(([k, h]): Point => [x, Math.min(ceiling, Math.max(floor - 0.01, wheelRadius + h * r)), z - k * r]);
    both([...rim].reverse(), TIRE);
    if (frame.flares) for (let i = 0; i < 8; i++) {
      const [p, q] = [arc[i], arc[i + 1]];
      const point = ([k, h]: [number, number], radius: number, out: number): Point => [x + out, Math.min(ceiling + 0.03, Math.max(floor - 0.02, wheelRadius + h * radius)), z - k * radius];
      const wide = 0.1;
      both([point(q, r, 0.05), point(p, r, 0.05), point(p, r + wide, 0.05), point(q, r + wide, 0.05)].reverse(), colors.trim);
      both([point(q, r + wide, 0.05), point(p, r + wide, 0.05), point(p, r + wide, -0.05), point(q, r + wide, -0.05)].reverse(), colors.trim);
    }
  }

  // Frente e traseira.
  const lampY = lerp(floor, nose.shoulder, 0.72), tailY = lerp(floor, back.shoulder, 0.74);
  const wide = nose.w * 0.72;
  pair([wide, lampY, nose.z - 0.02], [nose.w * 0.4, 0.13, 0.08], LAMP);
  if (spec.shape !== 'esportivo') pair([nose.w * 0.97, lampY - 0.01, nose.z - 0.05], [0.07, 0.11, 0.1], AMBER);
  box([0, lampY - 0.01, nose.z], [nose.w * 0.92, 0.17, 0.05], colors.trim);
  for (const y of [-0.045, 0.02]) box([0, lampY + y, nose.z + 0.02], [nose.w * 0.84, 0.022, 0.03], CHROME);
  box([0, floor + 0.09, nose.z + 0.03], [nose.w * 2.02, 0.17, 0.14], colors.trim);
  box([0, floor + 0.1, nose.z + 0.105], [0.36, 0.1, 0.02], PLATE);
  pair([back.w * 0.84, tailY, back.z + 0.02], [back.w * 0.26, 0.14, 0.08], BRAKE);
  box([0, floor + 0.09, back.z - 0.03], [back.w * 2.04, 0.17, 0.14], colors.trim);
  box([0, tailY - 0.02, back.z - 0.01], [0.36, 0.1, 0.03], PLATE);
  const mirrorZ = cabin.front - (cabin.front - cabin.roofFront) * 0.22;
  const big = spec.shape === 'blindado' || spec.shape === 'ônibus' || spec.shape === 'furgão';
  pair([cabin.base + (big ? 0.12 : 0.08), frontY + (big ? 0.24 : 0.1), mirrorZ], big ? [0.12, 0.28, 0.1] : [0.18, 0.1, 0.09], colors.trim);
  // Haste até a coluna.
  pair([cabin.base, frontY + (big ? 0.18 : 0.09), mirrorZ - 0.03], [0.2, 0.035, 0.05], colors.trim);

  // Acessórios.
  if (spec.bullbar) {
    const [z, low, high] = [nose.z + 0.13, floor + 0.04, nose.top + 0.06];
    pair([nose.w * 0.4, (low + high) / 2, z], [0.07, high - low, 0.07], CHROME);
    for (const y of [high - 0.04, lerp(low, high, 0.45)]) box([0, y, z], [nose.w * 0.8, 0.055, 0.055], CHROME);
  }
  if (spec.spoiler) {
    const z = back.z + 0.14, y = cutAt(z).top;
    pair([back.w * 0.62, y + 0.07, z], [0.05, 0.18, 0.1], colors.trim);
    box([0, y + 0.18, z - 0.02], [back.w * 1.9, 0.04, 0.24], colors.trim);
  }
  const roofLength = tf[2] - tb[2], roofMiddle = (tf[2] + tb[2]) / 2;
  if (spec.rack) {
    const start = spec.siren ? tb[2] : tb[2] + 0.05, end = spec.siren ? tf[2] - 0.5 : tf[2] - 0.05;
    pair([tb[0] * 0.86, cabin.roof + 0.05, (start + end) / 2], [0.045, 0.05, end - start], colors.trim);
    for (let i = 0; i < 5; i++) box([0, cabin.roof + 0.06, lerp(start + 0.05, end - 0.05, i / 4)], [tb[0] * 1.72, 0.03, 0.045], colors.trim);
  }
  if (spec.antenna) box([tb[0] * 0.7, cabin.roof + 0.26, tb[2] + 0.06], [0.018, 0.52, 0.018], colors.trim);
  if (spec.spare) box([0, lerp(floor, back.shoulder, 0.85), back.z - 0.13], [0.62, 0.62, 0.2], TIRE);
  if (spec.badge) {
    // Escudo na porta da frente.
    const z = lerp(doorRear, doorFront, spec.shape === 'ônibus' ? 0.5 : 0.7), y = [0.3, 0.42, 0.76, 0.84];
    const p = (dz: number, t: number) => side(z + dz, t, 0.02);
// Duas metades, dobrando no vinco da porta.
    both([p(0, y[0]), p(-0.11, y[1]), p(-0.12, 0.55), p(0.12, 0.55), p(0.11, y[1])], GOLD);
    both([p(-0.12, 0.55), p(-0.12, y[2]), p(0, y[3]), p(0.12, y[2]), p(0.12, 0.55)], GOLD);
  }
  if (frame.bed) {
    // Caçamba: fundo escuro e bordas.
    const [z0, z1] = frame.bed.map((z) => z * sz), y = cutAt(z0).top;
    const w = cutAt(z0).w * 0.76;
    add([[-w, y + 0.01, z0], [-w, y + 0.01, z1], [w, y + 0.01, z1], [w, y + 0.01, z0]], TIRE);
    pair([w + 0.03, y + 0.05, (z0 + z1) / 2], [0.07, 0.1, z1 - z0], colors.body);
    box([0, y + 0.05, z0], [w * 2 + 0.13, 0.1, 0.07], colors.body);
  }

  // Rodas: pneu, aro e raios, para o giro aparecer.
  const axle: Mesh = { position: [], color: [] };
  const sides = 12, track = Math.max(...axles.map(({ z }) => cutAt(z).w)), tire = 0.24;
  const ring = (x: number, r: number) => Array.from({ length: sides }, (_, i): Point => { const t = (i / sides) * Math.PI * 2; return [x, Math.sin(t) * r, Math.cos(t) * r]; });
  const [outer, inner, lip, hub] = [ring(track + 0.03, wheelRadius), ring(track + 0.03 - tire, wheelRadius), ring(track + 0.035, wheelRadius * 0.66), ring(track + 0.015, wheelRadius * 0.6)];
  const wheel = (points: readonly Point[], color: string) => { face(axle, points, color); face(axle, mirrored(points), color); };
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    wheel([inner[i], inner[j], outer[j], outer[i]].reverse(), TIRE);
    wheel([outer[i], outer[j], lip[j], lip[i]].reverse(), TIRE);
    wheel([lip[i], lip[j], hub[j], hub[i]].reverse(), colors.rim);
    wheel([[track + 0.03, 0, 0], hub[j], hub[i]], i % 3 === 0 ? TIRE : colors.rim);
  }

  return {
    body, axle, axles, wheelRadius, height: cabin.roof,
    siren: spec.siren ? [0, cabin.roof, spec.shape === 'ônibus' ? tf[2] - 0.2 : roofMiddle + roofLength * (roofLength > 1.4 ? 0.36 : 0.08)] : null,
  };
}

function lighten(hex: string, by: number) {
  const n = parseInt(hex.slice(1), 16);
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * by).toString(16).padStart(2, '0')).join('');
}
