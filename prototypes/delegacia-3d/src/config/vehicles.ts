// PROTOTYPE - NOT FOR PRODUCTION
export type VehicleCategory = 'patrol' | 'rapid_response' | 'tactical' | 'transport_bus';
export type VehicleStatus = 'parked' | 'on_patrol' | 'on_call' | 'in_operation' | 'maintenance';
/** Tarefas que tiram um veículo do pátio. */
export type VehicleTask = Extract<VehicleStatus, 'on_patrol' | 'on_call' | 'in_operation'>;

export interface VehicleConfig {
  category: VehicleCategory;
  name: string;
  price: number;
  /** 1 = normal; 1,5 = tarefas em 1/1,5 do tempo. */
  speed: number;
  /** Policiais; no ônibus, detentos. */
  capacity: number;
  /** 0 a 1: parte do risco de manutenção que o veículo evita. */
  durability: number;
  /** Bônus por tarefa, em fração: na recompensa de patrulhas e chamados, na chance de sucesso das operações. */
  equipmentBonus: Partial<Record<VehicleTask, number>>;
}

export const VEHICLES: Record<VehicleCategory, VehicleConfig> = {
  patrol: { category: 'patrol', name: 'Viatura de patrulha', price: 2000, speed: 1, capacity: 2, durability: 0.5, equipmentBonus: { on_patrol: 0.1 } },
  rapid_response: { category: 'rapid_response', name: 'Resposta rápida', price: 4000, speed: 1.6, capacity: 2, durability: 0.4, equipmentBonus: { on_call: 0.15 } },
  tactical: { category: 'tactical', name: 'Viatura tática', price: 9000, speed: 0.9, capacity: 4, durability: 0.8, equipmentBonus: { in_operation: 0.15 } },
  transport_bus: { category: 'transport_bus', name: 'Ônibus de transporte', price: 6000, speed: 0.7, capacity: 4, durability: 0.7, equipmentBonus: {} },
};

export const STARTING_FLEET: readonly VehicleCategory[] = ['patrol', 'patrol', 'transport_bus'];

export const FLEET_RULES = {
  /** Vagas iniciais do pátio. O ônibus tem lugar próprio e não ocupa nenhuma. */
  bays: 5,
  /** Preço de cada vaga a mais. O tamanho da lista é o máximo; cada uma tem lugar em `FLEET_YARD.extraBays`. Provisório. */
  extraBayCosts: [1_500_000, 3_000_000, 7_300_000, 14_000_000],
  /** Parte do preço devolvida ao vender uma viatura. */
  resale: 0.5,
  maintenanceMinutes: 4,
  /** Velocidade na cena (m/s). */
  driveSpeed: 10,
  /** Lugares a mais e preço de cada melhoria do ônibus. */
  busUpgrade: { seats: 2, costs: [1500, 3000, 6000] },
} as const;
