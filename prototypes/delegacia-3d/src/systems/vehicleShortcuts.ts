// PROTOTYPE - NOT FOR PRODUCTION
/** O que o jogador pode fazer na hora quando falta viatura. */
import { VEHICLES, type VehicleCategory } from '../config/vehicles.ts';
import type { Patrol } from '../store/dispatchStore.ts';
import { bayCount, capacityOf, nextBayCost, policeCars, type FleetState } from '../store/fleetStore.ts';

/** Só para as patrulhas não tomarem a tela. */
const MAX_PATROLS = 2;

export interface VehicleShortcuts {
  /** Patrulhas com lugares bastantes, primeiro a que perde menos: a que começou o ciclo por último. */
  patrols: readonly Patrol[];
  /** A mais barata que serve; null = não há vaga. */
  buy: VehicleCategory | null;
  /** Preço de mais uma vaga, só com o pátio cheio; null = há vaga ou o pátio está no máximo. */
  bayCost: number | null;
  /** Quando a próxima viatura que serve sai da oficina (ms); null = nenhuma lá. */
  repairedAt: number | null;
}

export function vehicleShortcuts(fleet: Pick<FleetState, 'vehicles' | 'extraBays'>, patrols: readonly Patrol[], minSeats: number): VehicleShortcuts {
  const cars = policeCars(fleet.vehicles);
  const fits = cars.filter((v) => capacityOf(v) >= minSeats);
  const full = cars.length >= bayCount(fleet);
  const repairs = fits.flatMap((v) => (v.status === 'maintenance' && v.busyUntil !== null ? [v.busyUntil] : []));
  const models = Object.values(VEHICLES).filter((v) => v.category !== 'transport_bus' && v.capacity >= minSeats).sort((a, b) => a.price - b.price);
  return {
    patrols: patrols.filter((p) => fits.some((v) => v.id === p.vehicleId)).sort((a, b) => b.endsAt - a.endsAt).slice(0, MAX_PATROLS),
    buy: full ? null : models[0]?.category ?? null,
    bayCost: full ? nextBayCost(fleet) ?? null : null,
    repairedAt: repairs.length > 0 ? Math.min(...repairs) : null,
  };
}
