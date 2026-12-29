// PROTOTYPE - NOT FOR PRODUCTION
/** Trajeto dos veículos da frota na cena. Só visual: quem decide o estado é o fleetStore. Coordenadas em metros. */
import { FLEET_YARD, type Bounds, type TilePos } from '../config/zones.ts';
import { policeCars, type FleetVehicle } from '../store/fleetStore.ts';
import { NORTH, walk, type Mover } from '../store/npc.ts';

/** Faixa da rua e os pontos fora da tela por onde entram e saem. */
const LANE_Z = 51;
const ENTER_X = 60;
const EXIT_X = -32;
/** Pista entre a rua e as vagas da lateral, que ficam ao norte de `SIDE_Z`. */
const { laneX: LANE_X, bounds: { zStart: SIDE_Z } } = FLEET_YARD;
/** Frente para o prédio. */
const WEST = -Math.PI / 2;

const center = (b: Bounds): TilePos => ({ x: (b.xStart + b.xEnd) / 2, z: (b.zStart + b.zEnd) / 2 });
export const BAYS: readonly TilePos[] = [...FLEET_YARD.bays, ...FLEET_YARD.extraBays].map(center);
export const WORKSHOP: readonly TilePos[] = FLEET_YARD.workshopSpots.map(center);

/** Boxe da oficina de cada veículo quebrado. Quem já tem boxe não troca; sem boxe livre, espera na própria vaga. */
export function assignWorkshop(vehicles: readonly FleetVehicle[], previous: Readonly<Record<string, number>>): Record<string, number> {
  const broken = vehicles.filter((v) => v.status === 'maintenance');
  const spots: Record<string, number> = {};
  for (const { id } of broken) if (id in previous) spots[id] = previous[id];
  for (const { id } of broken) {
    if (id in spots) continue;
    const free = WORKSHOP.findIndex((_, i) => !Object.values(spots).includes(i));
    if (free >= 0) spots[id] = free;
  }
  return spots;
}

/** Onde cada veículo deve estar; null = na rua. O ônibus fica de fora: ele não sai. */
export function parkingSpots(vehicles: readonly FleetVehicle[], workshop: Readonly<Record<string, number>>) {
  return policeCars(vehicles).map((vehicle, i) => ({
    vehicle,
    spot: vehicle.status === 'parked' ? BAYS[i] : vehicle.status !== 'maintenance' ? null : WORKSHOP[workshop[vehicle.id]] ?? BAYS[i],
  }));
}

export const createMover = (spot: TilePos | null): Mover => ({ ...(spot ?? { x: EXIT_X, z: LANE_Z }), angle: spot && spot.z < SIDE_Z ? WEST : NORTH, path: [] });
/** Os veículos da frota que estão na cena agora: o trânsito e os pedestres dão passagem a eles. */
export const fleetMovers = new Set<Mover>();
/** Fora de cena: já saiu e ainda não começou a voltar. */
export const isGone = (m: Mover) => m.path.length === 0 && m.z === LANE_Z;

/** Quem está na lateral só chega à rua, e da rua à vaga, pela pista. */
const toStreet = ({ x, z }: TilePos): TilePos[] => (z < SIDE_Z ? [{ x: LANE_X, z }, { x: LANE_X, z: LANE_Z }] : [{ x, z: LANE_Z }]);
const fromStreet = (spot: TilePos): TilePos[] => (spot.z < SIDE_Z ? [{ x: LANE_X, z: LANE_Z }, { x: LANE_X, z: spot.z }, spot] : [{ x: spot.x, z: LANE_Z }, spot]);

/** Traça o caminho até a vaga, ou para fora com null. Pode ser chamado no meio de outro trajeto. */
export function driveTo(m: Mover, spot: TilePos | null) {
  if (spot && m.x === spot.x && m.z === spot.z) m.path = [];
  else if (spot && isGone(m)) {
    m.x = ENTER_X;
    m.path = fromStreet(spot);
  } else if (spot) m.path = [...toStreet(m), ...fromStreet(spot)];
  else if (!isGone(m)) m.path = [...toStreet(m), { x: EXIT_X, z: LANE_Z }];
}

/** Anda `step` metros. Ao deixar a vaga vai de ré: para a rua, em baixo, ou para a pista, na lateral. Na pista, desce de frente. */
export function advanceMover(m: Mover, step: number) {
  const { x, z } = m;
  walk(m, step);
  if (m.z > z && x !== LANE_X && m.x !== LANE_X) m.angle = NORTH;
  else if (m.z < SIDE_Z && m.x > x) m.angle = WEST;
}
