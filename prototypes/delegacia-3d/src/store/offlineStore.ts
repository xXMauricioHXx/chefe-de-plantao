// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { BOOKING_LEVELS, OFFLINE, offlineCapHours, offlineRate, RECEPTION_LEVELS } from '../config/economy.ts';
import { ROOM_ITEMS, spawnInterval } from '../config/roomItems.ts';
import { totalBeds, transferGain, useGameStore } from './gameStore.ts';
import { useMapStore } from './mapStore.ts';
import { leadBuff } from './staffStore.ts';

/** Dinheiro por minuto da recepção e da custódia, estimado pelos níveis, itens, camas e chefes de agora. Chamados, patrulhas e casos ficam de fora. */
export function incomePerMinute(): number {
  const { receptionLevel, bookingLevel, roomItems, beds } = useGameStore.getState();
  const { serviceDuration, payment } = RECEPTION_LEVELS[receptionLevel];
  const desks = ROOM_ITEMS.reception_desks.count(roomItems.reception_desks);
  const served = Math.min(60 / spawnInterval(roomItems.reception_seats), (desks * 60) / (serviceDuration * (1 - leadBuff('reception')) + OFFLINE.deskGap));
  const { reward } = BOOKING_LEVELS[bookingLevel];
  const officers = ROOM_ITEMS.booking_officers.count(roomItems.booking_officers);
  const moved = Math.min(totalBeds(beds, useMapStore.getState().zones) * OFFLINE.perBed, officers * OFFLINE.perOfficer);
  return served * payment + moved * (reward + transferGain(leadBuff('cells'), bookingLevel).money);
}

/** Dinheiro por minuto com o jogo fechado, no nível de agora da Recepção. */
export const offlinePerMinute = () => incomePerMinute() * offlineRate(useGameStore.getState().receptionLevel);

/** Teto de agora (ms): cresce com a Recepção. */
export const offlineCap = () => offlineCapHours(useGameStore.getState().receptionLevel) * 3_600_000;

/** O que rendeu e ainda não foi coletado. Vai para o save: recarregar antes de coletar não perde nada. */
export interface OfflineData {
  money: number;
  /** Tempo que rendeu, até o teto. */
  ms: number;
}

export interface OfflineState extends OfflineData {
  /** Soma uma ausência. Curta demais, com relógio atrasado ou acima do teto, não rende. */
  addAway: (ms: number) => void;
  /** Passa o dinheiro para o caixa. */
  collect: () => void;
  resetOffline: (data?: OfflineData) => void;
}

export const isCapped = ({ ms }: OfflineData) => ms >= offlineCap();

export const useOfflineStore = create<OfflineState>()((set, get) => ({
  money: 0,
  ms: 0,
  addAway: (away) => {
    if (!(away >= OFFLINE.minMinutes * 60_000)) return;
    // O teto vale para tudo o que não foi coletado: fechar e abrir de novo não o contorna.
    const { money, ms } = get();
    const counted = Math.min(away, Math.max(0, offlineCap() - ms));
    set({ ms: ms + counted, money: money + Math.floor(offlinePerMinute() * (counted / 60_000)) });
  },
  collect: () => {
    const { money } = get();
    set({ money: 0, ms: 0 });
    useGameStore.getState().credit({ money });
    useGameStore.getState().tally({ earned: money });
  },
  resetOffline: (data) => set({ money: data?.money ?? 0, ms: data?.ms ?? 0 }),
}));
