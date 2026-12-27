// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { gemsToFinish } from '../config/monetization.ts';
import { FLEET_RULES, STARTING_FLEET, VEHICLES, type VehicleCategory, type VehicleStatus, type VehicleTask } from '../config/vehicles.ts';
import { fail, OK, type Result } from '../systems/result.ts';
import { minutes } from './debugStore.ts';
import { useGameStore } from './gameStore.ts';
import { leadBuff } from './staffStore.ts';

export interface FleetVehicle {
  id: string;
  category: VehicleCategory;
  status: VehicleStatus;
  /** Melhorias de capacidade; só no ônibus. */
  capacityLevel: number;
  /** Fim da manutenção (ms). */
  busyUntil: number | null;
}

/** Parte salva. `extraBays` falta nos saves antigos. */
export type FleetData = Pick<FleetState, 'vehicles' | 'nextVehicle'> & Partial<Pick<FleetState, 'extraBays'>>;

export interface FleetState {
  vehicles: readonly FleetVehicle[];
  /** Vagas compradas, além das iniciais. */
  extraBays: number;
  /** Número do próximo veículo. */
  nextVehicle: number;
  buyVehicle: (category: VehicleCategory) => Result;
  /** Vende por parte do preço e libera a vaga. Só viatura parada no pátio, e nunca a última. */
  sellVehicle: (id: string) => Result;
  /** Compra mais uma vaga. */
  buyBay: () => Result;
  upgradeBusCapacity: (id: string) => Result;
  /** Tira do pátio. Só aceita veículo estacionado. */
  dispatchVehicle: (id: string, task: VehicleTask) => Result;
  /** Volta da tarefa. `wearRisk` menos a resistência é a chance de ir para a oficina. Devolve se foi. */
  returnVehicle: (id: string, wearRisk: number, now?: number, random?: () => number) => boolean;
  /** Desgaste no meio de uma tarefa: sorteia como `returnVehicle`, mas quem não quebra continua em serviço. */
  wearVehicle: (id: string, wearRisk: number, now: number, random: () => number) => boolean;
  /** Termina o reparo agora, pagando em gemas pelo tempo que falta. */
  finishRepairWithGems: (id: string, now?: number) => Result;
  /** Encerra manutenções vencidas. */
  advanceFleet: (now: number) => void;
  resetFleet: (data?: FleetData) => void;
}

const newVehicle = (category: VehicleCategory, n: number): FleetVehicle =>
  ({ id: `vehicle_${n}`, category, status: 'parked', capacityLevel: 0, busyUntil: null });
const initial = () => ({ vehicles: STARTING_FLEET.map((c, i) => newVehicle(c, i + 1)), nextVehicle: STARTING_FLEET.length + 1, extraBays: 0 });

/** As viaturas do jogador, sem o ônibus: ele tem lugar próprio e não sai do pátio. */
export const policeCars = (vehicles: readonly FleetVehicle[]) => vehicles.filter((v) => v.category !== 'transport_bus');
/** Há viatura parada no pátio que leva `seats` policiais. */
export const hasFreeCar = (vehicles: readonly FleetVehicle[], seats: number) => policeCars(vehicles).some((v) => v.status === 'parked' && capacityOf(v) >= seats);

export const bayCount = ({ extraBays }: Pick<FleetState, 'extraBays'>) => FLEET_RULES.bays + extraBays;
/** Preço da próxima vaga; undefined = pátio no tamanho máximo. */
export const nextBayCost = ({ extraBays }: Pick<FleetState, 'extraBays'>): number | undefined => FLEET_RULES.extraBayCosts[extraBays];
export const resaleOf = (category: VehicleCategory) => Math.floor(VEHICLES[category].price * FLEET_RULES.resale);

export const capacityOf = (v: FleetVehicle) => VEHICLES[v.category].capacity + v.capacityLevel * FLEET_RULES.busUpgrade.seats;
/** Nome com número, para distinguir veículos iguais. */
export const vehicleName = (v: FleetVehicle) =>
  (v.category === 'transport_bus' ? VEHICLES.transport_bus.name : `${VEHICLES[v.category].name} ${v.id.replace('vehicle_', '')}`);
export const maintenanceChance = (category: VehicleCategory, wearRisk: number) => wearRisk * (1 - VEHICLES[category].durability);

export const useFleetStore = create<FleetState>()((set, get) => {
  const patch = (id: string, change: Partial<FleetVehicle>) =>
    set((s) => ({ vehicles: s.vehicles.map((v) => (v.id === id ? { ...v, ...change } : v)) }));
  const find = (id: string) => get().vehicles.find((v) => v.id === id);

  return {
    ...initial(),
    buyVehicle: (category) => {
      const { vehicles, nextVehicle } = get();
      if (category === 'transport_bus' && vehicles.some((v) => v.category === category)) return fail('Só há vaga para um ônibus.');
      if (category !== 'transport_bus' && policeCars(vehicles).length >= bayCount(get())) return fail('O pátio não tem vaga livre.');
      if (!useGameStore.getState().spend({ money: VEHICLES[category].price })) return fail('Dinheiro insuficiente.');
      set({ vehicles: [...vehicles, newVehicle(category, nextVehicle)], nextVehicle: nextVehicle + 1 });
      return OK;
    },
    sellVehicle: (id) => {
      const vehicle = find(id);
      if (!vehicle) return fail('Viatura desconhecida.');
      if (vehicle.category === 'transport_bus') return fail('O ônibus não pode ser vendido: ele leva os detentos.');
      if (vehicle.status !== 'parked') return fail('Só dá para vender uma viatura parada no pátio.');
      if (policeCars(get().vehicles).length === 1) return fail('Esta é a sua última viatura.');
      set((s) => ({ vehicles: s.vehicles.filter((v) => v.id !== id) }));
      useGameStore.getState().credit({ money: resaleOf(vehicle.category) });
      return OK;
    },
    buyBay: () => {
      const cost = nextBayCost(get());
      if (cost === undefined) return fail('O pátio já está no tamanho máximo.');
      if (!useGameStore.getState().spend({ money: cost })) return fail('Dinheiro insuficiente.');
      set((s) => ({ extraBays: s.extraBays + 1 }));
      return OK;
    },
    upgradeBusCapacity: (id) => {
      const vehicle = find(id);
      if (vehicle?.category !== 'transport_bus') return fail('Só o ônibus tem esta melhoria.');
      const cost: number | undefined = FLEET_RULES.busUpgrade.costs[vehicle.capacityLevel];
      if (cost === undefined) return fail('O ônibus já está na capacidade máxima.');
      if (!useGameStore.getState().spend({ money: cost })) return fail('Dinheiro insuficiente.');
      patch(id, { capacityLevel: vehicle.capacityLevel + 1 });
      return OK;
    },
    dispatchVehicle: (id, task) => {
      const vehicle = find(id);
      if (!vehicle) return fail('Viatura desconhecida.');
      if (vehicle.category === 'transport_bus') return fail('O ônibus só transporta detentos.');
      if (vehicle.status === 'maintenance') return fail('A viatura está em manutenção.');
      if (vehicle.status !== 'parked') return fail('A viatura já está em serviço.');
      patch(id, { status: task });
      return OK;
    },
    returnVehicle: (id, wearRisk, now = Date.now(), random = Math.random) => {
      const broken = get().wearVehicle(id, wearRisk, now, random);
      if (!broken) patch(id, { status: 'parked', busyUntil: null });
      return broken;
    },
    wearVehicle: (id, wearRisk, now, random) => {
      const vehicle = find(id);
      if (!vehicle || random() >= maintenanceChance(vehicle.category, wearRisk)) return false;
      patch(id, { status: 'maintenance', busyUntil: now + minutes(FLEET_RULES.maintenanceMinutes * (1 - leadBuff('patio'))) });
      return true;
    },
    finishRepairWithGems: (id, now = Date.now()) => {
      const vehicle = find(id);
      if (vehicle?.status !== 'maintenance') return fail('Esta viatura não está em manutenção.');
      if (!useGameStore.getState().spend({ gems: gemsToFinish(vehicle.busyUntil ?? now, now) })) return fail('Gemas insuficientes.');
      patch(id, { status: 'parked', busyUntil: null });
      return OK;
    },
    advanceFleet: (now) => get().vehicles
      .filter((v) => v.status === 'maintenance' && (v.busyUntil ?? 0) <= now)
      .forEach((v) => patch(v.id, { status: 'parked', busyUntil: null })),
    resetFleet: (data) => set(data ? { vehicles: data.vehicles, nextVehicle: data.nextVehicle, extraBays: data.extraBays ?? 0 } : initial()),
  };
});
