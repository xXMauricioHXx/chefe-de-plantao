// PROTOTYPE - NOT FOR PRODUCTION
/** Nível dos Equipamentos, que é o da sala. De 1 a RECEPTION_MAX. */
export type ReceptionLevel = number;

export interface ReceptionStats {
  /** Preço para chegar a este nível. */
  upgradeCost: number;
  /** Segundos por atendimento. */
  serviceDuration: number;
  /** Dinheiro por atendimento. */
  payment: number;
}

/** Lista na ordem dos níveis, lida pelo número do nível. Para ter mais níveis, basta acrescentar linhas. */
const byLevel = <T>(list: readonly T[]): Record<number, T> => Object.fromEntries(list.map((stats, i) => [i + 1, stats]));

/** Níveis escritos à mão. Dali até ROOM_MAX vale LATE: nada fica mais rápido, só rende mais. */
const HAND_LEVELS = 10;
const ROOM_MAX = 50;
/**
 * É isto que decide quanto o jogo dura: o preço sobe mais que a renda, então cada nível demora cerca de 13% mais que o anterior.
 * Mudar `cost` em 0,01 muda muito o total; medir de novo depois.
 */
const LATE = { cost: 1.27, income: 1.12 } as const;
/** Quantas vezes a renda do nível supera a do último escrito à mão. 1 até ele. Os prêmios em dinheiro crescem junto. */
export const moneyScale = (level: number) => LATE.income ** Math.max(0, level - HAND_LEVELS);
/** Dois algarismos, para o preço caber no botão: 1.234.567 vira 1.200.000. */
const tidy = (n: number) => { const unit = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / unit) * unit; };
/** De onde a curva LATE parte: o preço do nível 10 quando a sala melhorava inteira. */
const LATE_BASE = { reception: 40_000, booking: 55_000 } as const;
/** Os três últimos policiais custam metade de um nível cada. Estes níveis dos Equipamentos ficam mais baratos na mesma medida. */
const OFFICER_SHARE = { until: 40, discount: 0.88 } as const;
/** Preço de um policial, pela curva do nível dado. */
export const officerCost = (level: number) => tidy((LATE_BASE.booking * LATE.cost ** (level - HAND_LEVELS)) / 2);
/** Completa a tabela até ROOM_MAX a partir da última linha. */
const extend = <T extends { upgradeCost: number }>(list: readonly T[], cost: (level: number) => number, grow: (last: T, scale: number) => Partial<T>): T[] => {
  const last = list[list.length - 1];
  return [...list, ...Array.from({ length: ROOM_MAX - list.length }, (_, i) => {
    const level = list.length + i + 1;
    return { ...last, upgradeCost: tidy(cost(level) * LATE.cost ** (i + 1)), ...grow(last, moneyScale(level)) };
  })];
};

/** Preços e ritmo provisórios. Balcões e cadeiras são comprados à parte, em roomItems.ts. */
export const RECEPTION_LEVELS = byLevel(extend<ReceptionStats>([
  { upgradeCost: 0, serviceDuration: 5, payment: 25 },
  { upgradeCost: 90, serviceDuration: 4.5, payment: 30 },
  { upgradeCost: 170, serviceDuration: 4, payment: 35 },
  { upgradeCost: 330, serviceDuration: 3.5, payment: 40 },
  { upgradeCost: 660, serviceDuration: 3.2, payment: 46 },
  { upgradeCost: 1400, serviceDuration: 2.8, payment: 53 },
  { upgradeCost: 2700, serviceDuration: 2.5, payment: 60 },
  { upgradeCost: 7500, serviceDuration: 2.3, payment: 70 },
  { upgradeCost: 18000, serviceDuration: 2.1, payment: 82 },
  { upgradeCost: 38000, serviceDuration: 2, payment: 95 },
], () => LATE_BASE.reception, (last, scale) => ({ payment: Math.round(last.payment * scale) })));
export const RECEPTION_MAX: ReceptionLevel = Object.keys(RECEPTION_LEVELS).length;

export const ECONOMY = { startMoney: 500, startReputation: 0, reputationPerService: 1 } as const;

/** Reputação total para o chefe chegar ao nível: 0, 50, 150, 300, 500... Cada nível pede 50 a mais que o anterior. */
export const reputationForChief = (level: number) => 25 * level * (level - 1);

export const chiefLevel = (reputation: number) => Math.floor((1 + Math.sqrt(1 + (4 * reputation) / 25)) / 2);

/** Nível dos Equipamentos, que é o da sala. De 1 a BOOKING_MAX. */
export type BookingLevel = number;

export interface BookingStats {
  /** Preço para chegar a este nível. */
  upgradeCost: number;
  /** Segundos por fichamento. */
  duration: number;
  /** Dinheiro por fichamento. */
  reward: number;
  /** Segundos entre uma viatura e outra, se houver lugar de espera no pátio. */
  carInterval: number;
}

/** Mesas e policiais são comprados à parte, em roomItems.ts. */
export const BOOKING_LEVELS = byLevel(extend<BookingStats>([
  { upgradeCost: 0, duration: 4, reward: 30, carInterval: 18 },
  { upgradeCost: 300, duration: 3.7, reward: 40, carInterval: 17 },
  { upgradeCost: 550, duration: 3.3, reward: 55, carInterval: 15 },
  { upgradeCost: 1100, duration: 3, reward: 70, carInterval: 14 },
  { upgradeCost: 1900, duration: 2.8, reward: 95, carInterval: 13 },
  { upgradeCost: 3300, duration: 2.6, reward: 125, carInterval: 11 },
  { upgradeCost: 5500, duration: 2.5, reward: 170, carInterval: 10 },
  { upgradeCost: 14000, duration: 2.4, reward: 240, carInterval: 9 },
  { upgradeCost: 28000, duration: 2.3, reward: 360, carInterval: 9 },
  { upgradeCost: 50000, duration: 2.2, reward: 520, carInterval: 8 },
], (level) => LATE_BASE.booking * (level <= OFFICER_SHARE.until ? OFFICER_SHARE.discount : 1), (last, scale) => ({ reward: Math.round(last.reward * scale) })));
export const BOOKING_MAX: BookingLevel = Object.keys(BOOKING_LEVELS).length;

/** Preço da 2ª e da 3ª cama de cada cela. Provisório. */
export const BED_COSTS: Record<string, readonly number[]> = {
  cell_1: [2500, 80_000],
  cell_2: [6000, 250_000],
  cell_3: [15_000, 800_000],
  cell_4: [40_000, 3_000_000],
  cell_5: [100_000, 10_000_000],
};
export const CELL_IDS = Object.keys(BED_COSTS);

/** Viatura, escolta, cela e transferência. Tempos em segundos, velocidades em m/s. */
export const CUSTODY = {
  firstCar: 3,
  carUnload: 2,
  carSpeed: 10,
  /** Embarques até o ônibus partir. */
  busSeats: 3,
  /** Ida e volta levam cerca de 10 s. */
  busSpeed: 11,
  escortSpeed: 2.2,
  /** Distância entre o policial e o detento (m). */
  escortGap: 0.9,
  /** Bem maior que a escolta: assim são as camas que limitam quantos detentos cabem. */
  jailDuration: 30,
  /** No fichamento até o nível 10; depois cresce com ele. */
  transferReward: 120,
  transferReputation: 3,
  detaineeColor: '#e8782c',
} as const;

/** Ganho com o jogo fechado ou em segundo plano. */
export const OFFLINE = {
  /** Parte da renda normal: no nível 1 e no último nível da Recepção. Baixa no começo, para jogar valer bem mais que deixar fechado. */
  rate: { start: 0.2, max: 0.3 },
  /** Horas que a delegacia rende sem o jogador: no nível 1 da Recepção, a mais por nível e no máximo. */
  capHours: { start: 2, perLevel: 0.5, max: 8 },
  /** Ausência menor que isto não conta. */
  minMinutes: 2,
  /** Ritmo medido na simulação, para estimar a renda sem simular: segundos entre um cidadão e outro na mesma mesa, além do atendimento. */
  deskGap: 2.7,
  /** Transferências por minuto que cada cama e cada policial sustentam. */
  perBed: 0.8,
  perOfficer: 1.25,
} as const;

/** Limite do ganho com o jogo fechado, em horas, no nível da Recepção. */
export const offlineCapHours = (receptionLevel: ReceptionLevel) =>
  Math.min(OFFLINE.capHours.max, OFFLINE.capHours.start + OFFLINE.capHours.perLevel * (receptionLevel - 1));

/** Parte da renda normal que o jogo fechado rende: sobe igual a cada nível da Recepção. */
export const offlineRate = (receptionLevel: ReceptionLevel) =>
  OFFLINE.rate.start + ((OFFLINE.rate.max - OFFLINE.rate.start) * (receptionLevel - 1)) / (RECEPTION_MAX - 1);

export const NPC = {
  /** Segundos que alguém espera na porta por uma cadeira antes de desistir. */
  doorPatience: 8,
  /** Metros por segundo. */
  citizenSpeed: 2.2,
  officerSpeed: 1.4,
  /** Pausa do policial em cada ponto da ronda (s). */
  officerPause: 3,
  citizenColors: ['#4a86b8', '#4f9a68', '#3f7f8c', '#6fa85a'],
  officerColor: '#22375a',
  clerkColor: '#e8c25a',
} as const;
