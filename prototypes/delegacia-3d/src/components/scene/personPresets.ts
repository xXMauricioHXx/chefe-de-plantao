// PROTOTYPE - NOT FOR PRODUCTION
/** Fichas do gerador para cada função da delegacia. O corpo, o rosto e o cabelo são sorteados; o uniforme é da função. */
import { EXTRAS, OPTIONS, RANGES, rngOf, type PersonSpec } from './personGenerator.ts';

export const ROLES = ['civil', 'patrulha', 'chefe', 'detento', 'detetive', 'tático', 'atendente', 'rádio', 'cozinha', 'médico', 'enfermagem', 'perícia', 'treinador', 'paciente'] as const;
export type PersonRole = (typeof ROLES)[number];

export const SKINS = ['#F6D3B8', '#EBB994', '#CF9668', '#A66A3F', '#7A4A2C', '#5A3522'];
export const HAIRS = ['#1F1814', '#3B2519', '#6B4024', '#A5572B', '#D7A64A', '#55585F', '#C9CBCF'];
const SHIRTS = ['#C94C4C', '#6B5B95', '#4F9A58', '#EFE8DC', '#D9934E', '#3F8FB5', '#E0B93C', '#B8567F'];
const PANTS = ['#2F3A4A', '#4B5563', '#1D4E89', '#78624E', '#5B7FA6'];

const NO_EXTRAS = Object.fromEntries(EXTRAS.map((key) => [key, false])) as Record<(typeof EXTRAS)[number], boolean>;

type Uniform = Partial<Omit<PersonSpec, 'colors'>> & { colors?: Partial<PersonSpec['colors']> };
const UNIFORM: Record<Exclude<PersonRole, 'civil'>, Uniform> = {
  patrulha: { top: 'camiseta', bottom: 'calça', hat: 'quepe', belt: true, badge: true, colors: { top: '#2E74B5', bottom: '#1D3F6E', hat: '#1D3F6E', inner: '#FFFFFF' } },
  chefe: { top: 'jaqueta', bottom: 'calça', hat: 'nenhum', badge: true, tie: true, epaulets: true, colors: { top: '#234C86', bottom: '#1B3358', hat: '#1B3358', inner: '#F1EFE8', extra: '#15181E' } },
  detento: { top: 'camiseta', bottom: 'calça', hat: 'nenhum', colors: { top: '#E07B32', bottom: '#D06C26', shoes: '#E9E5DA' } },
  detetive: { top: 'sobretudo', bottom: 'calça', hat: 'chapéu', tie: true, colors: { top: '#A98255', bottom: '#4A4138', hat: '#5B4636', inner: '#F1EFE8', extra: '#8C2F2F' } },
  tático: { top: 'manga longa', bottom: 'calça', hat: 'capacete', vest: true, belt: true, colors: { top: '#46525F', bottom: '#333C47', hat: '#27303B', extra: '#1F3A5F' } },
  atendente: { top: 'manga longa', bottom: 'calça', hat: 'nenhum', tie: true, colors: { top: '#EFE8DC', bottom: '#4A5665', extra: '#1D4E89' } },
  rádio: { top: 'manga longa', bottom: 'calça', hat: 'fone', colors: { top: '#6FA3CF', bottom: '#37424F' } },
  cozinha: { top: 'manga longa', bottom: 'calça', hat: 'cozinha', apron: true, colors: { top: '#E9E9E4', bottom: '#4B5563', hat: '#F7F7F2' } },
  médico: { top: 'jaleco', bottom: 'calça', hat: 'nenhum', stethoscope: true, tie: true, colors: { top: '#F4F4EE', bottom: '#2B4C6F', inner: '#A9CBE0', extra: '#1D3F6E' } },
  enfermagem: { top: 'camiseta', bottom: 'calça', hat: 'touca', stethoscope: true, colors: { top: '#58B3A9', bottom: '#58B3A9', hat: '#3F978D', shoes: '#F1F1EC' } },
  perícia: { top: 'jaleco', bottom: 'calça', hat: 'touca', glasses: true, colors: { top: '#F4F4EE', bottom: '#4B5563', inner: '#55707F', hat: '#8FC1D8' } },
  treinador: { top: 'regata', bottom: 'bermuda', hat: 'boné', colors: { top: '#3F5F75', bottom: '#27303B', hat: '#C94C4C', shoes: '#E9E5DA' } },
  paciente: { top: 'camiseta', bottom: 'bermuda', hat: 'nenhum', colors: { top: '#A9CBE0', bottom: '#A9CBE0', shoes: '#F1F1EC' } },
};

/** Corpo de cintura marcada ou de ombros largos. */
export type Build = 'curvy' | 'broad';

/** Sorteia uma pessoa da função dada. A mesma semente dá sempre a mesma pessoa. */
export function randomPerson(role: PersonRole, seed: number, build?: Build): PersonSpec {
  const rng = rngOf(seed);
  const pick = <T,>(options: readonly T[]) => options[Math.floor(rng() * options.length)];
  /** Perto do meio da faixa com mais frequência que nas pontas. */
  const between = (min: number, max: number) => +(min + ((rng() + rng()) / 2) * (max - min)).toFixed(2);
  const roll = rng() < 0.5;
  const feminine = build ? build === 'curvy' : roll;
  const round = rng() < 0.25;
  const hair = pick(HAIRS);
  const civil = role === 'civil';
  const uniform: Uniform = role === 'civil' ? {} : UNIFORM[role];
  const hairStyle = feminine ? pick(['chanel', 'longo', 'coque', 'rabo', 'crespo', 'curto'] as const) : pick(['raspado', 'curto', 'topete', 'crespo', 'careca', 'calvo'] as const);
  const base: PersonSpec = {
    height: between(feminine ? 0.93 : 0.97, feminine ? 1.03 : 1.08), weight: round ? between(1.1, 1.3) : between(0.9, 1.1),
    shoulders: feminine ? between(0.86, 0.98) : between(1, 1.18), waist: feminine ? between(0.78, 0.95) : between(0.95, 1.1),
    hips: feminine ? between(1, 1.18) : between(0.88, 1), bust: feminine ? between(0.4, 1) : between(0, 0.3), belly: round ? between(0.4, 1) : between(0, 0.3),
    head: 1.12, jaw: feminine ? between(0.78, 0.95) : between(0.95, 1.2), facets: 0.6,
    hairStyle, beard: feminine ? 'nenhuma' : pick(['nenhuma', 'nenhuma', 'bigode', 'cavanhaque', 'cheia'] as const),
    top: pick(['camiseta', 'camiseta', 'manga longa', 'jaqueta'] as const), bottom: pick(feminine ? ['calça', 'calça', 'saia', 'bermuda'] as const : ['calça', 'calça', 'bermuda'] as const),
    hat: civil && rng() < 0.15 ? 'boné' : 'nenhum', ...NO_EXTRAS, glasses: rng() < 0.2, seed,
    colors: { skin: pick(SKINS), hair, top: pick(SHIRTS), bottom: pick(PANTS), shoes: pick(['#23272E', '#5A3B28', '#E9E5DA']), inner: pick(['#F1EFE8', '#C9DCE6', '#3A4654']), hat: pick(SHIRTS), extra: '#1D4E89' },
  };
  return { ...base, ...uniform, colors: { ...base.colors, ...(!civil && { shoes: '#23272E' }), ...uniform.colors } };
}

/** A mesma pessoa com o uniforme de outra função. */
export const dress = (person: PersonSpec, role: Exclude<PersonRole, 'civil'>): PersonSpec =>
  ({ ...person, ...NO_EXTRAS, glasses: person.glasses, ...UNIFORM[role], colors: { ...person.colors, ...UNIFORM[role].colors } });

/** Lê uma ficha colada ou guardada. Devolve `null` se faltar algo ou se um valor não fizer sentido. */
export function parseSpec(text: string): PersonSpec | null {
  let raw: PersonSpec;
  try { raw = JSON.parse(text); } catch { return null; }
  if (typeof raw !== 'object' || raw === null || typeof raw.colors !== 'object' || raw.colors === null) return null;
  const model = randomPerson('civil', 1);
  const spec = { ...model, colors: { ...model.colors } };
  for (const key of Object.keys(RANGES) as (keyof typeof RANGES)[]) {
    if (!Number.isFinite(raw[key])) return null;
    spec[key] = Math.min(RANGES[key].max, Math.max(RANGES[key].min, raw[key]));
  }
  for (const key of Object.keys(OPTIONS) as (keyof typeof OPTIONS)[]) {
    if (!(OPTIONS[key] as readonly string[]).includes(raw[key])) return null;
    Object.assign(spec, { [key]: raw[key] });
  }
  for (const key of EXTRAS) spec[key] = raw[key] === true;
  for (const key of Object.keys(spec.colors) as (keyof PersonSpec['colors'])[]) {
    if (!/^#[0-9a-f]{6}$/i.test(raw.colors[key])) return null;
    spec.colors[key] = raw.colors[key];
  }
  spec.seed = Number.isFinite(raw.seed) ? raw.seed : 1;
  return spec;
}
