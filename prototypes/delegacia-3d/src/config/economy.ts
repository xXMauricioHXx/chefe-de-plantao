// PROTOTYPE - NOT FOR PRODUCTION
/** De 1 a RECEPTION_MAX. */
export type ReceptionLevel = number;

export interface ReceptionStats {
  /** Preço para chegar a este nível. */
  upgradeCost: number;
  /** Segundos por atendimento. */
  serviceDuration: number;
  /** Dinheiro por atendimento. */
  payment: number;
  /** Segundos entre a chegada de cidadãos. */
  spawnInterval: number;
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
/** Completa a tabela até ROOM_MAX a partir da última linha. */
const extend = <T extends { upgradeCost: number }>(list: readonly T[], grow: (last: T, scale: number, level: number) => Partial<T>): T[] => {
  const last = list[list.length - 1];
  return [...list, ...Array.from({ length: ROOM_MAX - list.length }, (_, i) => {
    const level = list.length + i + 1;
    return { ...last, upgradeCost: tidy(last.upgradeCost * LATE.cost ** (i + 1)), ...grow(last, moneyScale(level), level) };
  })];
};

/** Preços e ritmo provisórios. Balcões e cadeiras de cada nível ficam no waypoints.ts. */
export const RECEPTION_LEVELS = byLevel(extend<ReceptionStats>([
  { upgradeCost: 0, serviceDuration: 5, payment: 25, spawnInterval: 4 },
  { upgradeCost: 150, serviceDuration: 4.5, payment: 30, spawnInterval: 3.7 },
  { upgradeCost: 300, serviceDuration: 4, payment: 35, spawnInterval: 3.3 },
  { upgradeCost: 600, serviceDuration: 3.5, payment: 40, spawnInterval: 3 },
  { upgradeCost: 1200, serviceDuration: 3.2, payment: 46, spawnInterval: 2.7 },
  { upgradeCost: 2500, serviceDuration: 2.8, payment: 53, spawnInterval: 2.3 },
  { upgradeCost: 5000, serviceDuration: 2.5, payment: 60, spawnInterval: 2 },
  { upgradeCost: 10000, serviceDuration: 2.3, payment: 70, spawnInterval: 1.8 },
  { upgradeCost: 20000, serviceDuration: 2.1, payment: 82, spawnInterval: 1.7 },
  { upgradeCost: 40000, serviceDuration: 2, payment: 95, spawnInterval: 1.5 },
], (last, scale) => ({ payment: Math.round(last.payment * scale) })));
export const RECEPTION_MAX: ReceptionLevel = Object.keys(RECEPTION_LEVELS).length;

export const ECONOMY = { startMoney: 500, startReputation: 0, reputationPerService: 1 } as const;

/** Reputação total para o chefe chegar ao nível: 0, 50, 150, 300, 500... Cada nível pede 50 a mais que o anterior. */
export const reputationForChief = (level: number) => 25 * level * (level - 1);

export const chiefLevel = (reputation: number) => Math.floor((1 + Math.sqrt(1 + (4 * reputation) / 25)) / 2);

/** De 1 a BOOKING_MAX. */
export type BookingLevel = number;

export interface BookingStats {
  /** Preço para chegar a este nível. */
  upgradeCost: number;
  /** Segundos por fichamento. */
  duration: number;
  /** Dinheiro por fichamento. */
  reward: number;
  /** Policiais na delegacia. */
  officers: number;
  /** Segundos entre uma viatura e outra, se houver lugar de espera no pátio. */
  carInterval: number;
}

/** As mesas de cada nível ficam em SLOTS, no waypoints.ts. Policiais chegam até o nível 40: são eles que dão conta de mais camas. */
export const BOOKING_LEVELS = byLevel(extend<BookingStats>([
  { upgradeCost: 0, duration: 4, reward: 30, officers: 2, carInterval: 18 },
  { upgradeCost: 500, duration: 3.7, reward: 40, officers: 2, carInterval: 17 },
  { upgradeCost: 1000, duration: 3.3, reward: 55, officers: 2, carInterval: 15 },
  { upgradeCost: 2000, duration: 3, reward: 70, officers: 3, carInterval: 14 },
  { upgradeCost: 3500, duration: 2.8, reward: 95, officers: 3, carInterval: 13 },
  { upgradeCost: 6000, duration: 2.6, reward: 125, officers: 3, carInterval: 11 },
  { upgradeCost: 10000, duration: 2.5, reward: 170, officers: 4, carInterval: 10 },
  { upgradeCost: 18000, duration: 2.4, reward: 240, officers: 4, carInterval: 9 },
  { upgradeCost: 32000, duration: 2.3, reward: 360, officers: 4, carInterval: 9 },
  { upgradeCost: 55000, duration: 2.2, reward: 520, officers: 5, carInterval: 8 },
], (last, scale, level) => ({ reward: Math.round(last.reward * scale), officers: last.officers + Math.min(3, Math.floor(level / 10) - 1) })));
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
