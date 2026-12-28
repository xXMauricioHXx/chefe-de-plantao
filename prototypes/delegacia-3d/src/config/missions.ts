// PROTOTYPE - NOT FOR PRODUCTION
import { BOOKING_LEVELS, moneyScale, RECEPTION_LEVELS, RECEPTION_MAX } from './economy.ts';
import { EQUIPMENT, EQUIPMENT_IDS, type EquipmentId } from './equipment.ts';
import { SUPPORT_ROOMS } from './rooms.ts';
import { slotsAtLevel } from './waypoints.ts';
import type { ZoneId } from './zones.ts';

/** Uma categoria por espaço da faixa, sempre nesta ordem. */
export const MISSION_CATEGORIES = ['economy', 'policing', 'growth'] as const;
export type MissionCategory = (typeof MISSION_CATEGORIES)[number];

/** Contam o que foi feito desde o início da missão. */
export type CountedType =
  | 'serve_citizens' | 'earn_money' | 'process_detainees' | 'complete_calls' | 'complete_patrols'
  | 'hire_staff' | 'evolve_staff' | 'upgrade_equipment' | 'earn_reputation';
/** Olham a situação de agora: o que já foi comprado antes vale na hora. */
export type StateType = 'upgrade_reception' | 'upgrade_booking' | 'add_beds' | 'build_support' | 'unlock_zone' | 'room_part' | 'equipment_level';
export type MissionType = CountedType | StateType;

/** Itens da Recepção e do Fichamento. Eles crescem com o nível da sala: `count` diz quanto há em cada nível. */
export const ROOM_PARTS = {
  reception_seats: { room: 'reception', count: (level: number) => slotsAtLevel('seat', level) },
  reception_desks: { room: 'reception', count: (level: number) => slotsAtLevel('service_desk', level) },
  reception_equipment: { room: 'reception', count: (level: number) => level },
  booking_desks: { room: 'booking', count: (level: number) => slotsAtLevel('booking', level) },
  booking_officers: { room: 'booking', count: (level: number) => BOOKING_LEVELS[level].officers },
  booking_equipment: { room: 'booking', count: (level: number) => level },
} as const satisfies Record<string, { room: 'reception' | 'booking'; count: (level: number) => number }>;
export type RoomPartId = keyof typeof ROOM_PARTS;

export interface MissionReward {
  money: number;
  reputation: number;
  /** Quase nunca: gemas são a moeda comprada com dinheiro real. Ver MISSION_GEM_BUDGET. */
  gems?: number;
  /** Fichas coringa. */
  wildcards?: number;
}

export interface MissionConfig {
  id: string;
  title: string;
  category: MissionCategory;
  type: MissionType;
  /** Quantidade a fazer, nível a alcançar, total de camas ou salas de apoio prontas. Em `unlock_zone`, sempre 1. */
  target: number;
  reward: MissionReward;
  /** Só em `unlock_zone`. */
  zoneId?: ZoneId;
  /** Só em `room_part`. */
  part?: RoomPartId;
  /** Só em `equipment_level`. */
  equipment?: EquipmentId;
}

/** Máximo de gemas que todas as missões juntas podem dar. Só marcos dão gemas, o bastante para o jogador experimentar a aceleração. */
export const MISSION_GEM_BUDGET = 20;

const queue = (category: MissionCategory) =>
  (id: string, title: string, type: MissionType, target: number, money: number, reputation: number, extra: Pick<MissionReward, 'gems' | 'wildcards'> = {}, zoneId?: ZoneId): MissionConfig =>
    ({ id, title, category, type, target, reward: { money, reputation, ...extra }, zoneId });
const [economy, policing, growth] = MISSION_CATEGORIES.map(queue);

/** Missão de um item da Recepção ou do Fichamento. */
const roomPart = (part: RoomPartId, ...rest: [id: string, title: string, target: number, money: number, reputation: number]): MissionConfig => {
  const [id, title, target, money, reputation] = rest;
  return { ...growth(id, title, 'room_part', target, money, reputation), part };
};

/** Um equipamento por missão, nos níveis 2 e 3, do mais barato ao mais caro. O prêmio é uma parte do preço da melhoria. */
const equipmentMissions = EQUIPMENT_IDS.flatMap((equipment) => {
  const { name, room, costs } = EQUIPMENT[equipment];
  return costs.map((cost, i) => ({
    cost, mission: { ...growth(`${equipment}_${i + 2}`, `${SUPPORT_ROOMS[room].name}: ${name} no nível ${i + 2}`, 'equipment_level', i + 2, Math.round(cost * 0.3), 4 + 2 * i), equipment },
  }));
}).sort((a, b) => a.cost - b.cost);
const equipmentBetween = (from: number, to: number) => equipmentMissions.filter(({ cost }) => cost > from && cost <= to).map(({ mission }) => mission);

/** Do nível 12 ao último, de dois em dois, uma missão por sala, alternando a sala inteira e os itens dela. O prêmio é uma parte do preço do nível pedido. */
function lateGrowth() {
  const share = (cost: number) => Math.round(cost * 0.15);
  return Array.from({ length: (RECEPTION_MAX - 10) / 2 }, (_, i) => 12 + 2 * i).flatMap((level) => {
    const [reception, booking] = [share(RECEPTION_LEVELS[level].upgradeCost), share(BOOKING_LEVELS[level].upgradeCost)];
    const { count } = ROOM_PARTS.booking_officers;
    const item = level % 4 === 2;
    return [
      item ? roomPart('reception_equipment', `reception_${level}`, `Recepção: equipamentos no nível ${level}`, level, reception, 30 + level)
        : growth(`reception_${level}`, `Recepção no nível ${level}`, 'upgrade_reception', level, reception, 30 + level),
      // Nos níveis que trazem mais gente, a missão é o policial novo.
      count(level) > count(level - 1) ? roomPart('booking_officers', `booking_${level}`, `Fichamento: ter ${count(level)} policiais`, count(level), booking, 30 + level)
        : item ? roomPart('booking_equipment', `booking_${level}`, `Fichamento: equipamentos no nível ${level}`, level, booking, 30 + level)
          : growth(`booking_${level}`, `Fichamento no nível ${level}`, 'upgrade_booking', level, booking, 30 + level),
    ];
  });
}

/** Uma fila por categoria, em ordem. O save guarda os ids: dá para inserir em qualquer lugar, mas não para renomear. */
export const MISSIONS: readonly MissionConfig[] = [
  economy('citizens_1', 'Atender civis', 'serve_citizens', 5, 150, 3),
  economy('earn_1', 'Arrecadar dinheiro', 'earn_money', 1000, 250, 4),
  economy('citizens_2', 'Atender civis', 'serve_citizens', 15, 600, 5),
  economy('earn_2', 'Arrecadar dinheiro', 'earn_money', 5000, 800, 8),
  economy('citizens_3', 'Atender civis', 'serve_citizens', 60, 1500, 10),
  economy('earn_3', 'Arrecadar dinheiro', 'earn_money', 20_000, 2500, 15),
  economy('citizens_4', 'Atender civis', 'serve_citizens', 200, 4000, 20),
  economy('earn_4', 'Arrecadar dinheiro', 'earn_money', 80_000, 8000, 25),

  policing('detainees_1', 'Processar detentos', 'process_detainees', 2, 250, 4),
  policing('calls_1', 'Concluir um chamado simples', 'complete_calls', 1, 200, 5),
  policing('patrols_1', 'Finalizar uma patrulha', 'complete_patrols', 1, 300, 5),
  policing('detainees_2', 'Processar detentos', 'process_detainees', 10, 600, 8),
  policing('calls_2', 'Concluir chamados simples', 'complete_calls', 3, 800, 10, { wildcards: 2 }),
  policing('patrols_2', 'Finalizar patrulhas', 'complete_patrols', 3, 1000, 10),
  policing('detainees_3', 'Processar detentos', 'process_detainees', 30, 3000, 15, { gems: 10 }),
  policing('calls_3', 'Concluir chamados simples', 'complete_calls', 5, 2500, 20, { wildcards: 3 }),
  policing('patrols_3', 'Finalizar patrulhas', 'complete_patrols', 8, 3000, 20),

  // Celas vêm antes do fichamento: com uma cela só, melhorá-lo quase não rende.
  growth('reception_3', 'Recepção no nível 3', 'upgrade_reception', 3, 300, 4),
  growth('cells_2_3', 'Construir as Celas 2 e 3', 'unlock_zone', 1, 500, 5, { gems: 5 }, 'cells'),
  growth('booking_3', 'Fichamento no nível 3', 'upgrade_booking', 3, 600, 5),
  growth('beds_4', 'Pôr uma cama extra em uma cela', 'add_beds', 4, 1000, 8),
  growth('hire_1', 'Contratar um funcionário', 'hire_staff', 1, 500, 5),
  roomPart('reception_seats', 'reception_seats_4', 'Recepção: ter 4 cadeiras', 4, 300, 5),
  roomPart('booking_officers', 'booking_officers_3', 'Fichamento: ter 3 policiais', 3, 600, 5),
  roomPart('reception_equipment', 'reception_5', 'Recepção: equipamentos no nível 5', 5, 800, 8),
  growth('build_1', 'Construir uma sala de apoio', 'build_support', 1, 800, 10),
  roomPart('booking_equipment', 'booking_5', 'Fichamento: equipamentos no nível 5', 5, 1800, 8),
  ...equipmentBetween(0, 1500),
  growth('interrogation', 'Construir o Interrogatório', 'unlock_zone', 1, 1500, 15, {}, 'interrogation'),
  growth('cells_4_5', 'Construir as Celas 4 e 5', 'unlock_zone', 1, 2500, 15, { gems: 5 }, 'cells_south'),
  roomPart('reception_desks', 'reception_7', 'Recepção: ter 2 balcões', 2, 2500, 15),
  roomPart('booking_desks', 'booking_7', 'Fichamento: ter 2 mesas', 2, 5000, 15),
  ...equipmentBetween(1500, 5000),
  // Depende de fichas, que demoram: mais cedo, segurava a fila por 25 min.
  growth('evolve_1', 'Evoluir um funcionário', 'evolve_staff', 1, 800, 10),
  growth('beds_8', 'Ter 8 camas nas celas', 'add_beds', 8, 10_000, 20),
  growth('build_3', 'Ter três salas de apoio', 'build_support', 3, 5000, 20),
  roomPart('reception_desks', 'reception_10', 'Recepção: ter 3 balcões', 3, 10_000, 30),
  roomPart('booking_desks', 'booking_10', 'Fichamento: ter 3 mesas', 3, 15_000, 30),
  ...equipmentBetween(5000, Infinity),
  growth('beds_10', 'Ter 10 camas nas celas', 'add_beds', 10, 60_000, 30),
  ...lateGrowth(),
  growth('beds_15', 'Ter 15 camas nas celas', 'add_beds', 15, 3_000_000, 100),
];

/** Depois da fila, a meta cresce até esta rodada. */
const MAX_ROUND = 10;

type Repeatable = Omit<MissionConfig, 'id' | 'category' | 'zoneId'> & { key: string; type: CountedType; /** Quanto a meta e o dinheiro crescem por rodada. */ grows?: number };

/**
 * Missões sem fim, para nunca faltar uma das três quando a fila acaba. Não dão gemas.
 * A última de cada categoria tem de ser sempre possível.
 */
export const REPEATABLES: Record<MissionCategory, readonly Repeatable[]> = {
  economy: [
    { key: 'citizens', title: 'Atender civis', type: 'serve_citizens', target: 150, reward: { money: 5000, reputation: 15 }, grows: 0.2 },
    { key: 'earn', title: 'Arrecadar dinheiro', type: 'earn_money', target: 60_000, reward: { money: 6000, reputation: 15 }, grows: 0.2 },
  ],
  policing: [
    { key: 'calls', title: 'Concluir chamados simples', type: 'complete_calls', target: 3, reward: { money: 3000, reputation: 15 } },
    { key: 'patrols', title: 'Finalizar patrulhas', type: 'complete_patrols', target: 4, reward: { money: 3000, reputation: 15 } },
    { key: 'detainees', title: 'Processar detentos', type: 'process_detainees', target: 30, reward: { money: 5000, reputation: 15 }, grows: 0.2 },
  ],
  growth: [
    { key: 'equipment', title: 'Melhorar um equipamento de sala', type: 'upgrade_equipment', target: 1, reward: { money: 2000, reputation: 10 } },
    { key: 'evolve', title: 'Evoluir um funcionário', type: 'evolve_staff', target: 1, reward: { money: 2000, reputation: 10 } },
    { key: 'hire', title: 'Contratar um funcionário', type: 'hire_staff', target: 1, reward: { money: 2000, reputation: 10 } },
    { key: 'reputation', title: 'Ganhar reputação', type: 'earn_reputation', target: 100, reward: { money: 4000, reputation: 10 } },
  ],
};

/**
 * Monta a missão sem fim da rodada. O id diz tudo: o save não guarda a meta.
 * `level` é o nível da Recepção quando ela apareceu: dinheiro, na meta e no prêmio, acompanha a renda.
 */
export function repeatMission(category: MissionCategory, { key, grows = 0, title, type, target, reward }: Repeatable, round: number, level = 1): MissionConfig {
  const scale = 1 + grows * Math.min(round, MAX_ROUND);
  const money = moneyScale(level);
  return {
    id: `${key}_r${round}_x${level}`, title, category, type, target: Math.round(target * scale * (type === 'earn_money' ? money : 1)),
    reward: { ...reward, money: Math.round(reward.money * scale * money) },
  };
}

/** Missão pelo id, da fila ou sem fim. Undefined se não existe mais. */
export function findMission(id: string): MissionConfig | undefined {
  const [, key, round, level = '1'] = /^([a-z]+)_r(\d{1,9})(?:_x(\d{1,2}))?$/.exec(id) ?? [];
  if (!key) return MISSIONS.find((m) => m.id === id);
  for (const category of MISSION_CATEGORIES) {
    const template = REPEATABLES[category].find((r) => r.key === key);
    if (template) return { ...repeatMission(category, template, Number(round), Number(level)), id };
  }
  return undefined;
}
