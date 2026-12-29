// PROTOTYPE - NOT FOR PRODUCTION
/** Gerador de pessoas low-poly: do corpo aos acessórios, tudo é forma feita aqui, em anéis ligados por facetas. */
import type { PersonColors, PersonModel, PersonPart } from './personMesh.ts';

export const OPTIONS = {
  hairStyle: ['careca', 'raspado', 'curto', 'topete', 'calvo', 'crespo', 'cachos', 'chanel', 'longo', 'coque', 'rabo'],
  beard: ['nenhuma', 'bigode', 'cavanhaque', 'cheia'],
  top: ['camiseta', 'regata', 'manga longa', 'colete social', 'jaqueta', 'jaleco', 'sobretudo'],
  bottom: ['calça', 'bermuda', 'saia'],
  hat: ['nenhum', 'quepe', 'boné', 'chapéu', 'cozinha', 'touca', 'capacete', 'fone'],
} as const;
/** Acessórios que a pessoa tem ou não. */
export const EXTRAS = ['glasses', 'sunglasses', 'goggles', 'vest', 'belt', 'badge', 'epaulets', 'tie', 'stethoscope', 'apron'] as const;
type Option<K extends keyof typeof OPTIONS> = (typeof OPTIONS)[K][number];

export const RANGES = {
  height: { label: 'Altura', min: 0.9, max: 1.1 },
  weight: { label: 'Largura do corpo', min: 0.85, max: 1.35 },
  shoulders: { label: 'Ombros', min: 0.85, max: 1.25 },
  waist: { label: 'Cintura', min: 0.75, max: 1.3 },
  hips: { label: 'Quadril', min: 0.85, max: 1.25 },
  bust: { label: 'Peito', min: 0, max: 1 },
  belly: { label: 'Barriga', min: 0, max: 1 },
  head: { label: 'Cabeça', min: 0.9, max: 1.3 },
  jaw: { label: 'Queixo', min: 0.75, max: 1.25 },
  facets: { label: 'Variação de cor', min: 0, max: 1 },
} as const;

export type PersonSpec = Record<keyof typeof RANGES, number> & {
  hairStyle: Option<'hairStyle'>; beard: Option<'beard'>; top: Option<'top'>; bottom: Option<'bottom'>; hat: Option<'hat'>;
} & Record<(typeof EXTRAS)[number], boolean> & {
  colors: PersonColors & { inner: string; hat: string; extra: string };
  /** Sorteio das facetas claras e escuras. */
  seed: number;
};

/** Gerador de números de 0 a 1 a partir de uma semente (mulberry32). */
export function rngOf(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Point = [number, number, number];
type Weight = [first: number, second: number, share: number];
type Skinning = (p: Point) => Weight;
/** Parte do corpo, ou uma cor fixa. */
type Paint = PersonPart | `#${string}`;
/** Anel deitado: altura, raios e centro. */
interface Ring { y: number; rx: number; rz: number; x?: number; z?: number }

const DARK = '#1f242c', GOLD = '#f2b705', WHITE = '#f4f4f0';
const BODY = 0, HEAD = 1, THIGH = 2, CALF = 4, UPPER_ARM = 6, FOREARM = 8;
/** Alturas do corpo de tamanho 1 (m). */
const Y = { knee: 0.44, hip: 0.8, belt: 0.88, shoulder: 1.2, elbow: 0.975, neck: 1.29 };
const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const only = (joint: number): Skinning => () => [joint, joint, 1];
/** Passa de `below` para `above` em volta da altura `y`. */
const bend = (below: number, above: number, y: number, half: number): Skinning => (p) => [above, below, clamp((p[1] - y + half) / (half * 2))];

/** Cabeça: do queixo ao topo. */
const SKULL: readonly Ring[] = [
  { y: 1.3, rx: 0.04, rz: 0.045, z: 0.03 }, { y: 1.335, rx: 0.078, rz: 0.09, z: 0.016 }, { y: 1.4, rx: 0.103, rz: 0.113, z: 0.004 },
  { y: 1.47, rx: 0.112, rz: 0.122 }, { y: 1.53, rx: 0.104, rz: 0.116, z: -0.004 }, { y: 1.578, rx: 0.07, rz: 0.082, z: -0.006 }, { y: 1.6, rx: 0.024, rz: 0.03, z: -0.006 },
];

function ringAt(rings: readonly Ring[], y: number): Required<Ring> {
  const i = clamp(rings.findIndex((r) => r.y >= y), 1, rings.length - 1);
  const [a, b] = y >= rings.at(-1)!.y ? [rings.at(-1)!, rings.at(-1)!] : [rings[i - 1], rings[i]];
  const t = a === b ? 0 : clamp((y - a.y) / (b.y - a.y));
  return { y, rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t), x: lerp(a.x ?? 0, b.x ?? 0, t), z: lerp(a.z ?? 0, b.z ?? 0, t) };
}

/** Monta a pessoa. A mesma ficha dá sempre o mesmo boneco. */
export function generatePerson(spec: PersonSpec): PersonModel {
  const rng = rngOf(spec.seed);
  const { weight, colors } = spec;
  const model: PersonModel = { pivots: [], palette: [], position: [], joint: [], color: [], index: [] };
  const seen = new Map<string, number>();
  const tones = new Map<string, number>();

  const tone = (paint: Paint) => {
    // Poucos tons por cor: é o que dá o ar de recorte de papel.
    const shade = 1 + (Math.round(rng() * 4) - 2) * 0.055 * spec.facets;
    const key = paint.startsWith('#') ? paint : `${paint} ${shade.toFixed(3)}`;
    if (!tones.has(key)) tones.set(key, model.palette.push(paint.startsWith('#') ? ['keep', paint] : [paint as PersonPart, +shade.toFixed(3)]) - 1);
    return tones.get(key)!;
  };
  /** Faceta de 3 ou 4 cantos, em sentido anti-horário para quem olha de fora. */
  const face = (points: Point[], paint: Paint, skinning: Skinning) => {
    const color = tone(paint);
    const corners = points.map((p) => {
      let [first, second, share] = skinning(p);
      if (share < 0.5) [first, second, share] = [second, first, 1 - share];
      const onHead = first === HEAD ? share : second === HEAD ? 1 - share : 0;
      const k = 1 + (spec.head - 1) * onHead;
      const at = [p[0] * k, (Y.neck + (p[1] - Y.neck) * k) * spec.height, p[2] * k].map((v) => Math.round(v * 1000));
      const joint = [first, second, Math.round(share * 100)];
      const key = [...at, ...joint, color].join();
      if (!seen.has(key)) {
        seen.set(key, model.color.length);
        model.position.push(...at);
        model.joint.push(...joint);
        model.color.push(color);
      }
      return seen.get(key)!;
    });
    for (let i = 2; i < corners.length; i++) if (new Set([corners[0], corners[i - 1], corners[i]]).size === 3) model.index.push(corners[0], corners[i - 1], corners[i]);
  };
  /** Ponto do anel; 0 = frente, um quarto de volta = esquerda da pessoa. `square` acima de 2 deixa o contorno mais quadrado. */
  const onRing = ({ y, rx, rz, x = 0, z = 0 }: Ring, angle: number, square = 2): Point => {
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    const r = (Math.abs(s) ** square + Math.abs(c) ** square) ** (-1 / square);
    return [x + s * r * rx, y, z + c * r * rz];
  };
  type FacePaint = Paint | ((angle: number, level: number) => Paint | null);
  /** Liga os anéis, de baixo para cima. `paint` pode variar por faceta; `null` deixa aberto. */
  const loft = (rings: readonly Ring[], sides: number, paint: FacePaint, skinning: Skinning, { square = 2, bottom = true, top = true } = {}) => {
    const step = (Math.PI * 2) / sides;
    const points = rings.map((r) => Array.from({ length: sides }, (_, i) => onRing(r, (i + 0.5) * step, square)));
    const of = typeof paint === 'function' ? paint : () => paint;
    for (let l = 0; l + 1 < rings.length; l++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const angle = Math.atan2(Math.sin((i + 1) * step), Math.cos((i + 1) * step));
      const color = of(angle, l);
      if (color) face([points[l][i], points[l][j], points[l + 1][j], points[l + 1][i]], color, skinning);
    }
    const cap = of(Math.PI, 0), lid = of(Math.PI, rings.length - 2);
    if (bottom && cap) face([...points[0]].reverse(), cap, skinning);
    if (top && lid) face(points.at(-1)!, lid, skinning);
  };
  /** Caixa; `slope` empurra a parte de baixo para a frente. */
  const box = ([x, y, z]: Point, [w, h, d]: Point, paint: Paint, skinning: Skinning, slope = 0) => {
    const p = (sx: number, sy: number, sz: number): Point => [x + (sx * w) / 2, y + (sy * h) / 2, z + (sz * d) / 2 + (sy < 0 ? slope : 0)];
    const quad = (...c: [number, number, number][]) => face(c.map((k) => p(...k)), paint, skinning);
    quad([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]);
    quad([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]);
    quad([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]);
    quad([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]);
    quad([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]);
    quad([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]);
  };

  const long = spec.top === 'jaleco' || spec.top === 'sobretudo';
  const waistcoat = spec.top === 'colete social';
  const open = spec.top === 'jaqueta' || long;
  const sleeves = spec.top !== 'camiseta' && spec.top !== 'regata';
  const hipX = 0.082 * lerp(1, spec.hips, 0.6) * lerp(1, weight, 0.5);
  const armX = 0.18 * spec.shoulders * lerp(1, weight, 0.6);

  // Tronco, do quadril à base do pescoço.
  const torso: Ring[] = [
    { y: 0.755, rx: 0.07 * spec.hips * weight, rz: 0.06 * weight },
    { y: 0.815, rx: 0.15 * spec.hips * weight, rz: 0.104 * weight, z: -0.004 },
    { y: 0.88, rx: 0.144 * lerp(spec.hips, spec.waist, 0.4) * weight, rz: 0.1 * weight + spec.belly * 0.03, z: spec.belly * 0.025 },
    { y: 0.98, rx: 0.128 * spec.waist * weight, rz: 0.09 * weight + spec.belly * 0.05, z: spec.belly * 0.045 },
    { y: 1.1, rx: 0.152 * lerp(1, spec.shoulders, 0.6) * weight, rz: 0.102 * weight + spec.bust * 0.022 + spec.belly * 0.012, z: spec.bust * 0.024 + spec.belly * 0.012 },
    { y: 1.18, rx: 0.166 * spec.shoulders * weight, rz: 0.096 * weight + spec.bust * 0.006, z: spec.bust * 0.006 },
    { y: 1.238, rx: 0.128 * spec.shoulders * weight, rz: 0.074 * weight, z: -0.004 },
    { y: 1.268, rx: 0.062, rz: 0.056, z: -0.004 },
  ];
  /** O tronco com folga: roupa por cima. */
  const over = (y: number, gap: number): Required<Ring> => { const r = ringAt(torso, y); return { ...r, rx: r.rx + gap, rz: r.rz + gap }; };
  const bodySkin = only(BODY);

  loft([torso[0], torso[1], over(0.9, 0)], 10, 'bottom', bodySkin, { square: 2.4, top: false });
  const hem = 0.86;
  const front = Math.PI / 12 + 0.02;
  loft([over(hem, 0.009), over(0.98, 0.007), over(1.1, 0.006), over(1.18, 0.005), over(1.238, 0.004), torso[7]], 12,
    (angle, level) => (Math.abs(angle) < front ? (open || (waistcoat && level >= 2) ? colors.inner as Paint : level === 4 ? 'skin' : 'top') : 'top'), bodySkin, { square: 2.4, top: false });
  if (open && !waistcoat) {
    // Lapelas dos dois lados da abertura.
    for (const side of [-1, 1]) {
      const [low, high] = [onRing(over(1.06, 0.012), side * 0.27, 2.4), onRing(over(1.235, 0.014), side * 0.42, 2.4)];
      const [lowOut, highOut] = [onRing(over(1.1, 0.014), side * 0.6, 2.4), onRing(over(1.235, 0.016), side * 1, 2.4)];
      face(side > 0 ? [low, lowOut, highOut, high] : [low, high, highOut, lowOut], 'top', bodySkin);
    }
  }
  if (long) {
    // A barra acompanha as coxas, para o casaco abrir quando a pessoa senta.
    const skirt: Skinning = (p) => [BODY, p[0] > 0 ? THIGH : THIGH + 1, clamp((p[1] - 0.5) / 0.36, 0.25)];
    const width = 0.165 * Math.max(spec.hips, 1) * weight;
    loft([{ y: 0.5, rx: width + 0.02, rz: 0.142 * weight }, { y: 0.68, rx: width + 0.008, rz: 0.132 * weight }, over(hem + 0.02, 0.012)], 12,
      (angle) => (Math.abs(angle) < front ? null : 'top'), skirt, { square: 2.4, bottom: false, top: false });
  }

  // Pernas, sapatos e o que as cobre.
  const g = lerp(1, weight, 0.7);
  for (const side of [0, 1]) {
    const x = side === 0 ? hipX : -hipX;
    const legSkin: Skinning = (p) => (p[1] > 0.6 ? bend(THIGH + side, BODY, Y.hip + 0.02, 0.07)(p) : bend(CALF + side, THIGH + side, Y.knee, 0.045)(p));
    const leg: Ring[] = [
      { y: 0.065, rx: 0.04, rz: 0.046, z: -0.008 }, { y: 0.13, rx: 0.041, rz: 0.046, z: -0.008 }, { y: 0.3, rx: 0.058 * g, rz: 0.064 * g, z: -0.014 },
      { y: 0.4, rx: 0.055 * g, rz: 0.06 * g, z: -0.002 }, { y: 0.48, rx: 0.061 * g, rz: 0.066 * g, z: 0.004 },
      { y: 0.66, rx: 0.079 * g, rz: 0.088 * g }, { y: 0.8, rx: 0.08 * g, rz: 0.094 * g }, { y: 0.84, rx: 0.05 * g, rz: 0.06 * g },
    ].map((r) => ({ ...r, x }));
    const cover = (r: Ring, gap: number): Ring => ({ ...r, rx: r.rx + gap, rz: r.rz + gap });
    if (spec.bottom === 'calça') loft(leg.map((r, i) => cover(r, [0.016, 0.014, 0.006, 0.008, 0.006, 0.005, 0.004, 0][i])), 8, 'bottom', legSkin);
    else {
      loft(leg, 8, 'skin', legSkin, { bottom: false });
      if (spec.bottom === 'bermuda') loft([cover(ringAt(leg, 0.45), 0.022), cover(ringAt(leg, 0.6), 0.013), cover(leg[6], 0.007), leg[7]], 8, 'bottom', legSkin);
    }
    loft([{ y: 0, rx: 0.046, rz: 0.106, x, z: 0.036 }, { y: 0.034, rx: 0.049, rz: 0.108, x, z: 0.036 }, { y: 0.062, rx: 0.045, rz: 0.08, x, z: 0.018 }, { y: 0.094, rx: 0.044, rz: 0.05, x, z: -0.006 }], 8, 'shoes', only(CALF + side), { square: 2.6 });
  }
  if (spec.bottom === 'saia') {
    const skirt: Skinning = (p) => [BODY, p[0] > 0 ? THIGH : THIGH + 1, clamp((p[1] - 0.46) / 0.36, 0.1)];
    loft([{ y: 0.47, rx: 0.17 * spec.hips * weight, rz: 0.125 * weight }, { y: 0.66, rx: 0.168 * spec.hips * weight, rz: 0.124 * weight }, over(0.8, 0.01), over(0.9, 0.004)], 12, 'bottom', skirt, { square: 2.4, top: false });
  }

  // Braços, mangas e mãos.
  const a = lerp(1, weight, 0.6) * lerp(1, spec.shoulders, 0.5);
  for (const side of [0, 1]) {
    const sign = side === 0 ? 1 : -1;
    const x = sign * armX;
    const armSkin: Skinning = (p) => (p[1] > 1.12 ? bend(UPPER_ARM + side, BODY, Y.shoulder + 0.05, 0.06)(p) : bend(FOREARM + side, UPPER_ARM + side, Y.elbow, 0.04)(p));
    const arm: Ring[] = [
      { y: 0.755, rx: 0.026, rz: 0.029, z: 0.006 }, { y: 0.88, rx: 0.036 * a, rz: 0.039 * a, z: 0.002 }, { y: 0.945, rx: 0.036 * a, rz: 0.039 * a },
      { y: 1.005, rx: 0.038 * a, rz: 0.041 * a }, { y: 1.1, rx: 0.045 * a, rz: 0.05 * a }, { y: 1.18, rx: 0.049 * a, rz: 0.056 * a, x: -0.004 }, { y: 1.232, rx: 0.033 * a, rz: 0.04 * a, x: -0.016 },
    ].map((r) => ({ ...r, x: x + sign * (r.x ?? 0) }));
    const sleeve = (gap: number) => (r: Ring): Ring => ({ ...r, rx: r.rx + gap, rz: r.rz + gap });
    if (sleeves) loft(arm.map(sleeve(0.008)), 7, waistcoat ? colors.inner as Paint : 'top', armSkin);
    else if (spec.top === 'regata') loft(arm, 7, 'skin', armSkin);
    else {
      loft(arm.slice(0, 5), 7, 'skin', armSkin);
      loft([ringAt(arm, 1.04), arm[4], arm[5], arm[6]].map((r, i) => sleeve([0.014, 0.01, 0.006, 0.004][i])(r)), 7, 'top', armSkin);
    }
    const hand = only(FOREARM + side);
    loft([{ y: 0.625, rx: 0.014, rz: 0.024, x, z: 0.014 }, { y: 0.68, rx: 0.021, rz: 0.037, x, z: 0.01 }, { y: 0.735, rx: 0.023, rz: 0.036, x, z: 0.008 }, { y: 0.765, rx: 0.022, rz: 0.026, x, z: 0.006 }], 6, 'skin', hand);
    box([x - sign * 0.006, 0.71, 0.048], [0.018, 0.05, 0.02], 'skin', hand, 0.012);
  }

  // Pescoço e cabeça.
  loft([{ y: 1.235, rx: 0.052, rz: 0.052, z: -0.006 }, { y: 1.345, rx: 0.047, rz: 0.05, z: -0.004 }], 8, 'skin', bend(BODY, HEAD, 1.29, 0.04), { bottom: false, top: false });
  const headSkin = only(HEAD);
  const skull = SKULL.map((r, i) => (i < 3 ? { ...r, rx: r.rx * lerp(1, spec.jaw, [1, 1, 0.4][i]), rz: r.rz * lerp(1, spec.jaw, 0.3) } : r));
  loft(skull, 10, 'skin', headSkin);
  const faceZ = (y: number) => { const r = ringAt(skull, y); return r.z + r.rz * 0.955; };
  // Nariz em cunha, orelhas, olhos e sobrancelhas.
  const [bridge, tip, base] = [[0, 1.458, faceZ(1.458) - 0.004], [0, 1.408, faceZ(1.408) + 0.03], [0, 1.396, faceZ(1.396) - 0.004]] as Point[];
  const wing = (side: number): Point => [side * 0.02, 1.4, faceZ(1.4) - 0.006];
  face([wing(-1), tip, bridge], 'skin', headSkin);
  face([tip, wing(1), bridge], 'skin', headSkin);
  face([wing(-1), base, tip], 'skin', headSkin);
  face([base, wing(1), tip], 'skin', headSkin);
  for (const side of [-1, 1]) {
    box([side * 0.112, 1.432, -0.006], [0.02, 0.05, 0.032], 'skin', headSkin);
    box([side * 0.042, 1.447, faceZ(1.447) - 0.004], [0.02, 0.022, 0.012], DARK, headSkin);
    if (spec.hairStyle !== 'careca' || spec.beard !== 'nenhuma') box([side * 0.043, 1.474, faceZ(1.474) - 0.002], [0.042, 0.01, 0.014], 'hair', headSkin);
  }

  // Chapéu fechado achata o cabelo.
  const covered = spec.hat !== 'nenhum' && spec.hat !== 'fone';
  /**
   * Casca sobre a cabeça, da linha `from` até `to`, com a espessura dada: serve de cabelo e de barba.
   * `from` recebe a distância até a frente: 0 = testa, 1 = nuca.
   */
  const shell = (from: (back: number) => number, to: number, thickness: number, { reach = Math.PI, rough = 0, lid = true } = {}) => {
    const sides = 14, levels = 4, step = (Math.PI * 2) / sides;
    const point = (i: number, l: number): Point => {
      const angle = (i + 0.5) * step;
      const back = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) / Math.PI;
      const y = lerp(from(back), to, l / levels);
      const r = ringAt(skull, Math.min(y, 1.595));
      const bump = rough ? (((Math.imul(i * 7 + l * 13 + 5, 2654435761) >>> 0) / 4294967296) - 0.5) * rough : 0;
      // Afina na linha do cabelo e arredonda no alto.
      const gap = Math.max(0.008, thickness * (l === 0 && lid ? 0.55 : l === levels && lid ? 0.45 : 1)) + bump;
      const drop = l === levels && lid ? 0.8 : 1;
      return onRing({ y: l === levels && lid ? covered ? y + thickness : Math.max(y + thickness + 0.014, 1.607) : y, rx: r.rx * drop + gap, rz: r.rz * drop + gap, z: r.z }, angle);
    };
    const grid = Array.from({ length: levels + 1 }, (_, l) => Array.from({ length: sides }, (_, i) => point(i, l)));
    for (let l = 0; l < levels; l++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const angle = Math.atan2(Math.sin((i + 1) * step), Math.cos((i + 1) * step));
      if (Math.abs(angle) <= reach) face([grid[l][i], grid[l][j], grid[l + 1][j], grid[l + 1][i]], 'hair', headSkin);
    }
    if (lid) face(grid[levels], 'hair', headSkin);
  };
  /** Linha do cabelo: altura na testa, na orelha e na nuca. */
  const line = (brow: number, ear: number, nape: number) => (back: number) => (back < 0.3 ? brow : back < 0.62 ? ear : nape);
  const ceiling = covered ? 1.55 : 1.58;
  const thin = covered ? 0.006 : 0.014;
  switch (spec.hairStyle) {
    case 'careca': break;
    case 'raspado': shell(line(1.525, 1.47, 1.4), ceiling, 0.009); break;
    case 'curto': shell(line(1.52, 1.45, 1.385), ceiling, thin); break;
    case 'topete': shell(line(1.52, 1.46, 1.385), ceiling, thin); if (!covered) loft([{ y: 1.545, rx: 0.085, rz: 0.05, z: 0.066 }, { y: 1.6, rx: 0.09, rz: 0.062, z: 0.066 }, { y: 1.632, rx: 0.06, rz: 0.04, z: 0.04 }], 8, 'hair', headSkin); break;
    case 'calvo': shell(line(1.54, 1.45, 1.38), 1.525, 0.012, { lid: false }); break;
    case 'crespo': shell(line(1.52, 1.44, 1.37), ceiling, covered ? 0.014 : 0.046, { rough: covered ? 0 : 0.016 }); break;
    case 'cachos': shell(line(1.52, 1.33, 1.28), ceiling, covered ? 0.034 : 0.056, { rough: 0.02 }); break;
    case 'chanel': shell(line(1.515, 1.335, 1.32), ceiling, covered ? 0.014 : 0.022); break;
    case 'longo': shell(line(1.52, 1.35, 1.33), ceiling, covered ? 0.012 : 0.02);
      loft([{ y: 1.13, rx: 0.075, rz: 0.022, z: -0.118 }, { y: 1.24, rx: 0.104, rz: 0.034, z: -0.106 }, { y: 1.42, rx: 0.112, rz: 0.044, z: -0.09 }], 8, 'hair', bend(BODY, HEAD, 1.2, 0.12)); break;
    case 'coque': shell(line(1.52, 1.45, 1.38), ceiling, thin);
      loft([{ y: 1.47, rx: 0.026, rz: 0.026, z: -0.146 }, { y: 1.495, rx: 0.048, rz: 0.046, z: -0.15 }, { y: 1.53, rx: 0.046, rz: 0.044, z: -0.148 }, { y: 1.556, rx: 0.022, rz: 0.022, z: -0.142 }].map((r) => (covered ? { ...r, y: r.y - 0.07 } : r)), 8, 'hair', headSkin); break;
    case 'rabo': shell(line(1.52, 1.45, 1.38), ceiling, thin);
      loft([{ y: 1.23, rx: 0.012, rz: 0.012, z: -0.168 }, { y: 1.31, rx: 0.036, rz: 0.032, z: -0.17 }, { y: 1.4, rx: 0.04, rz: 0.036, z: -0.162 }, { y: 1.462, rx: 0.02, rz: 0.03, z: -0.125 }], 7, 'hair', headSkin); break;
  }
  if (spec.beard === 'cheia') shell(() => 1.3, 1.4, 0.013, { reach: 1.75, lid: false });
  if (spec.beard === 'cavanhaque') shell(() => 1.3, 1.362, 0.013, { reach: 0.5, lid: false });
  if (spec.beard !== 'nenhuma') box([0, 1.383, faceZ(1.383) + 0.004], [0.066, 0.016, 0.018], 'hair', headSkin);
  if (spec.beard === 'nenhuma') box([0, 1.37, faceZ(1.37) - 0.003], [0.038, 0.007, 0.008], '#9c5a4c', headSkin);
  if (spec.glasses || spec.sunglasses) {
    for (const side of [-1, 1]) {
      box([side * 0.044, 1.447, faceZ(1.447) + 0.008], [0.058, 0.042, 0.01], DARK, headSkin);
      box([side * 0.044, 1.447, faceZ(1.447) + 0.012], [0.044, 0.028, 0.006], spec.sunglasses ? '#343b47' : '#a9cbe0', headSkin);
      // Haste, da lente à orelha.
      const [lens, ear]: Point[] = [[side * 0.072, 1.452, faceZ(1.447) + 0.006], [side * 0.117, 1.452, 0.004]];
      const up = ([x, y, z]: Point): Point => [x, y + 0.012, z];
      face(side > 0 ? [lens, ear, up(ear), up(lens)] : [ear, lens, up(lens), up(ear)], DARK, headSkin);
    }
    box([0, 1.452, faceZ(1.452) + 0.008], [0.032, 0.01, 0.008], DARK, headSkin);
  }

  // Chapéus.
  const hat = colors.hat as Paint, extra = colors.extra as Paint;
  const visor = (y: number, length: number, paint: Paint) => {
    const at = (angle: number, out: number, drop: number): Point => onRing({ y: y - drop, rx: 0.118 + out * 0.2, rz: 0.12 + out, z: 0 }, angle);
    const angles = [-0.9, -0.45, 0, 0.45, 0.9];
    for (let i = 0; i + 1 < angles.length; i++) {
      const [p, q] = [angles[i], angles[i + 1]], [lp, lq] = [p, q].map((k) => length * Math.cos(k * 1.3));
      const [ip, iq, op, oq] = [at(p, 0, 0), at(q, 0, 0), at(p, lp, 0.022), at(q, lq, 0.022)];
      face([op, oq, iq, ip], paint, headSkin);
      const down = (k: Point): Point => [k[0], k[1] - 0.008, k[2]];
      face([down(ip), down(iq), down(oq), down(op)], paint, headSkin);
      face([down(op), down(oq), oq, op], paint, headSkin);
    }
  };
  switch (spec.hat) {
    case 'nenhum': break;
    case 'quepe':
      loft([{ y: 1.51, rx: 0.123, rz: 0.133 }, { y: 1.556, rx: 0.123, rz: 0.133 }], 12, DARK, headSkin);
      loft([{ y: 1.553, rx: 0.12, rz: 0.13 }, { y: 1.6, rx: 0.168, rz: 0.17, z: 0.004 }, { y: 1.637, rx: 0.13, rz: 0.13, z: -0.006 }], 12, hat, headSkin);
      visor(1.522, 0.062, DARK);
      box([0, 1.58, 0.148], [0.036, 0.042, 0.016], GOLD, headSkin, -0.012); break;
    case 'boné':
      loft([{ y: 1.505, rx: 0.123, rz: 0.131 }, { y: 1.57, rx: 0.115, rz: 0.124 }, { y: 1.62, rx: 0.07, rz: 0.08, z: -0.004 }, { y: 1.633, rx: 0.02, rz: 0.02, z: -0.004 }], 10, hat, headSkin);
      visor(1.52, 0.088, hat); break;
    case 'chapéu':
      loft([{ y: 1.522, rx: 0.205, rz: 0.215 }, { y: 1.536, rx: 0.21, rz: 0.22 }], 14, hat, headSkin);
      loft([{ y: 1.535, rx: 0.126, rz: 0.135 }, { y: 1.565, rx: 0.124, rz: 0.133 }], 12, DARK, headSkin, { top: false });
      loft([{ y: 1.565, rx: 0.122, rz: 0.131 }, { y: 1.64, rx: 0.106, rz: 0.115 }, { y: 1.655, rx: 0.075, rz: 0.09 }], 12, hat, headSkin); break;
    case 'cozinha':
      loft([{ y: 1.51, rx: 0.12, rz: 0.128 }, { y: 1.59, rx: 0.12, rz: 0.128 }], 12, WHITE, headSkin);
      loft([{ y: 1.585, rx: 0.13, rz: 0.138 }, { y: 1.64, rx: 0.168, rz: 0.172 }, { y: 1.7, rx: 0.155, rz: 0.16 }, { y: 1.73, rx: 0.09, rz: 0.095 }], 10, hat, headSkin); break;
    case 'touca':
      loft([{ y: 1.505, rx: 0.124, rz: 0.134 }, { y: 1.56, rx: 0.124, rz: 0.136, z: -0.006 }, { y: 1.61, rx: 0.085, rz: 0.1, z: -0.014 }, { y: 1.625, rx: 0.03, rz: 0.04, z: -0.014 }], 10, hat, headSkin); break;
    case 'capacete':
      loft([{ y: 1.43, rx: 0.13, rz: 0.12, z: -0.022 }, { y: 1.5, rx: 0.14, rz: 0.148, z: -0.004 }, { y: 1.565, rx: 0.132, rz: 0.142 }, { y: 1.625, rx: 0.085, rz: 0.095 }, { y: 1.642, rx: 0.03, rz: 0.035 }], 12,
        (angle, level) => (level === 0 && Math.abs(angle) < 1.1 ? null : hat), headSkin, { bottom: false });
      box([0, 1.535, 0.14], [0.17, 0.04, 0.03], DARK, headSkin); break;
    case 'fone':
      for (const side of [-1, 1]) box([side * 0.128, 1.435, 0], [0.03, 0.07, 0.066], DARK, headSkin);
      for (let i = 0; i < 8; i++) {
        // Arco por cima da cabeça, de uma orelha à outra.
        const at = (k: number, out: number, z: number): Point => { const t = (k / 8 - 0.5) * Math.PI; return [Math.sin(t) * (0.128 + out), 1.45 + Math.cos(t) * (0.172 + out), z]; };
        const quad = (a: Point, b: Point, c: Point, d: Point) => face([a, b, c, d], DARK, headSkin);
        quad(at(i, 0.014, 0.016), at(i + 1, 0.014, 0.016), at(i + 1, 0.014, -0.02), at(i, 0.014, -0.02));
        quad(at(i, 0, 0.016), at(i + 1, 0, 0.016), at(i + 1, 0.014, 0.016), at(i, 0.014, 0.016));
        quad(at(i + 1, 0, -0.02), at(i, 0, -0.02), at(i, 0.014, -0.02), at(i + 1, 0.014, -0.02));
      }
      box([0.105, 1.38, 0.074], [0.012, 0.012, 0.12], DARK, headSkin); break;
  }

  // O que vai por cima da roupa.
  const chest = (x: number, y: number, gap: number): Point => { const r = over(y, gap); return [x, y, r.z + r.rz * (1 - Math.min(1, Math.abs(x) / r.rx) ** 2.4) ** (1 / 2.4)]; };
  /** Fita sobre o peito, de cima para baixo: centro, altura e meia largura de cada ponto. */
  const strap = (points: readonly Point[], gap: number, paint: Paint) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [[x1, y1, w1], [x2, y2, w2]] = [points[i], points[i + 1]];
      face([chest(x2 - w2, y2, gap), chest(x2 + w2, y2, gap), chest(x1 + w1, y1, gap), chest(x1 - w1, y1, gap)], paint, bodySkin);
    }
  };
  if (spec.belt) {
    loft([over(0.862, 0.015), over(0.902, 0.014)], 12, DARK, bodySkin, { square: 2.4 });
    box(chest(0, 0.882, 0.018), [0.04, 0.034, 0.012], GOLD, bodySkin);
    const side = over(0.88, 0.03);
    for (const s of [-1, 1]) box([s * side.rx, s > 0 ? 0.85 : 0.825, 0.005], [0.034, s > 0 ? 0.07 : 0.13, 0.06], DARK, bodySkin);
  }
  if (spec.vest) {
    loft([over(0.91, 0.024), over(1, 0.024), over(1.1, 0.026), over(1.18, 0.02), over(1.225, 0.014)], 12, extra, bodySkin, { square: 2.6 });
    for (const x of [-0.075, 0, 0.075]) box(chest(x, 0.985, 0.036), [0.055, 0.07, 0.024], DARK, bodySkin);
  }
  if (spec.apron) {
    const apron: Skinning = (p) => [BODY, p[0] > 0 ? THIGH : THIGH + 1, clamp((p[1] - 0.5) / 0.36, 0.25)];
    loft([{ y: 0.56, rx: 0.17 * weight, rz: 0.14 * weight }, over(0.8, 0.028), over(0.98, 0.022), over(1.1, 0.018), over(1.16, 0.016)], 12,
      (angle, level) => (Math.abs(angle) < (level < 2 ? 1.4 : 0.6) ? WHITE : null), apron, { square: 2.4, bottom: false, top: false });
  }
  if (spec.goggles) {
    // Óculos de proteção erguidos na testa.
    loft([{ y: 1.512, rx: 0.13, rz: 0.139 }, { y: 1.532, rx: 0.13, rz: 0.139 }], 12, '#5b6470', headSkin);
    box([0, 1.522, 0.138], [0.16, 0.058, 0.03], '#7d8794', headSkin);
    box([0, 1.522, 0.15], [0.136, 0.038, 0.016], '#bfe3ee', headSkin);
  }
  if (spec.epaulets) for (const s of [-1, 1]) box([s * armX * 0.86, 1.25, -0.002], [0.075, 0.014, 0.05], GOLD, bodySkin);
  const layer = spec.vest ? 0.03 : 0.012;
  if (spec.badge) box(chest(0.075, 1.13, layer), [0.036, 0.044, 0.014], GOLD, bodySkin);
  if (spec.tie) {
    strap([[0, 1.245, 0.017], [0, 1.215, 0.011], [0, 1.15, 0.017], [0, 1.08, 0.022], [0, 1.0, 0.026], [0, 0.96, 0.002]], 0.02, extra);
  }
  if (spec.stethoscope) {
    for (const x of [-1, 1]) strap([[x * 0.056, 1.25, 0.008], [x * 0.07, 1.2, 0.008], [x * 0.066, 1.14, 0.008], [x * 0.062, 1.075, 0.008]], 0.026, DARK);
    box(chest(0.066, 1.062, 0.03), [0.034, 0.034, 0.014], '#c9ced6', bodySkin);
  }

  const joint = (x: number, y: number): [number, number, number] => [+x.toFixed(4), +(y * spec.height).toFixed(4), 0];
  model.pivots = [[0, 0, 0], joint(0, Y.neck), joint(hipX, Y.hip), joint(-hipX, Y.hip), joint(hipX, Y.knee), joint(-hipX, Y.knee), joint(armX, Y.shoulder), joint(-armX, Y.shoulder), joint(armX, Y.elbow), joint(-armX, Y.elbow)];
  return model;
}
