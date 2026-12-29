// PROTOTYPE - NOT FOR PRODUCTION
/** Fichas das viaturas do jogo, com as cores dos ícones da Frota, e o sorteio da página de desenvolvimento. */
import type { VehicleCategory } from '../../config/vehicles.ts';
import { CAR_EXTRAS, CAR_OPTIONS, CAR_RANGES, type CarSpec } from './carGenerator.ts';
import { rngOf } from './personGenerator.ts';

const PLAIN = {
  length: 1, width: 1, height: 1, wheel: 1,
  siren: true, bullbar: false, spoiler: false, rack: false, antenna: false, spare: false, bars: false, badge: true,
} as const;
const GLASS = '#33485a', TRIM = '#2b3038', RIM = '#a9b1ba';

export const FLEET_CARS: Record<VehicleCategory, CarSpec> = {
  patrol: { ...PLAIN, shape: 'sedã', livery: 'capô e tampa', bullbar: true, antenna: true, colors: { body: '#f3f1ea', second: '#2f6db5', trim: TRIM, glass: GLASS, rim: RIM } },
  rapid_response: { ...PLAIN, shape: 'esportivo', livery: 'faixa central', spoiler: true, badge: false, colors: { body: '#2a5fa8', second: '#f6bd2b', trim: TRIM, glass: GLASS, rim: RIM } },
  tactical: { ...PLAIN, shape: 'blindado', livery: 'lisa', bullbar: true, rack: true, antenna: true, colors: { body: '#2f5284', second: '#59626d', trim: '#383f49', glass: '#2b3b4a', rim: '#6d7681' } },
  transport_bus: { ...PLAIN, shape: 'ônibus', livery: 'faixa lateral', siren: false, bars: true, badge: false, colors: { body: '#efe7d3', second: '#2f6db5', trim: '#3f464f', glass: GLASS, rim: RIM } },
};

const civilian = (shape: CarSpec['shape'], body: string, second = body, livery: CarSpec['livery'] = 'lisa'): CarSpec =>
  ({ ...PLAIN, shape, livery, siren: false, badge: false, colors: { body, second, trim: TRIM, glass: GLASS, rim: RIM } });
/** Carros de passagem. Nenhum tem as cores das viaturas. */
export const CIVILIAN_CARS: readonly CarSpec[] = [
  civilian('sedã', '#b8433a'), civilian('hatch', '#e3b23c'), civilian('utilitário', '#5d7f5a'), civilian('sedã', '#c9ced2'),
  civilian('furgão', '#e8e2d4', '#c97b3a', 'faixa lateral'), civilian('hatch', '#7f9fae'), civilian('picape', '#8a5a3c'), civilian('ônibus', '#e07f3a', '#f3efe4', 'faixa lateral'),
];

const PAINTS: readonly [body: string, second: string][] = [
  ['#f3f1ea', '#2f6db5'], ['#24282e', '#f3f1ea'], ['#2a5fa8', '#f6bd2b'], ['#f3f1ea', '#24282e'], ['#c23b33', '#f3f1ea'], ['#4a5b46', '#d9c98f'], ['#e8b93a', '#24282e'], ['#6e7782', '#2f6db5'],
];
/** Sorteia uma viatura. A mesma semente dá sempre a mesma. */
export function randomCar(seed: number): CarSpec {
  const rng = rngOf(seed);
  const pick = <T,>(options: readonly T[]) => options[Math.floor(rng() * options.length)];
  const near = () => +(0.95 + rng() * 0.1).toFixed(2);
  const [body, second] = pick(PAINTS);
  const shape = pick(CAR_OPTIONS.shape);
  const heavy = shape === 'utilitário' || shape === 'blindado' || shape === 'picape';
  return {
    ...PLAIN, shape, livery: pick(CAR_OPTIONS.livery), length: near(), width: near(), height: near(), wheel: +(0.95 + rng() * 0.2).toFixed(2),
    bullbar: heavy ? rng() < 0.7 : rng() < 0.3, spoiler: shape === 'esportivo' && rng() < 0.7, rack: heavy && shape !== 'picape' && rng() < 0.6, antenna: rng() < 0.5,
    spare: shape === 'utilitário' && rng() < 0.6, bars: shape === 'ônibus' && rng() < 0.5, badge: rng() < 0.7,
    colors: { body, second, trim: TRIM, glass: GLASS, rim: pick([RIM, '#59626d', '#d9dde2']) },
  };
}

/** Lê uma ficha colada. Devolve `null` se faltar algo ou se um valor não fizer sentido. */
export function parseCar(text: string): CarSpec | null {
  let raw: CarSpec;
  try { raw = JSON.parse(text); } catch { return null; }
  if (typeof raw !== 'object' || raw === null || typeof raw.colors !== 'object' || raw.colors === null) return null;
  const spec: CarSpec = { ...FLEET_CARS.patrol, colors: { ...FLEET_CARS.patrol.colors } };
  for (const key of Object.keys(CAR_RANGES) as (keyof typeof CAR_RANGES)[]) {
    if (!Number.isFinite(raw[key])) return null;
    spec[key] = Math.min(CAR_RANGES[key].max, Math.max(CAR_RANGES[key].min, raw[key]));
  }
  for (const key of Object.keys(CAR_OPTIONS) as (keyof typeof CAR_OPTIONS)[]) {
    if (!(CAR_OPTIONS[key] as readonly string[]).includes(raw[key])) return null;
    Object.assign(spec, { [key]: raw[key] });
  }
  for (const key of CAR_EXTRAS) spec[key] = raw[key] === true;
  for (const key of Object.keys(spec.colors) as (keyof CarSpec['colors'])[]) {
    if (!/^#[0-9a-f]{6}$/i.test(raw.colors[key])) return null;
    spec.colors[key] = raw.colors[key];
  }
  return spec;
}
