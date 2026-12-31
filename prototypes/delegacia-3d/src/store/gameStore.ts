// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { CHAPTERS, type Chapter } from '../config/chapters.ts';
import { BED_COSTS, BOOKING_LEVELS, BOOKING_MAX, CELL_IDS, CUSTODY, ECONOMY, moneyScale, RECEPTION_LEVELS, RECEPTION_MAX, type BookingLevel, type ReceptionLevel } from '../config/economy.ts';
import { MAX_WORKS } from '../config/rooms.ts';
import { itemsAtLevels, nextStepCost, type RoomItemId, type RoomItemSteps } from '../config/roomItems.ts';
import { COUNTERS, FIXTURES, SLOTS, type InteractionSlot, type SlotType } from '../config/waypoints.ts';
import { isSlotId, type TilePos, type ZoneConfig, type ZoneId } from '../config/zones.ts';
import { tileIndex } from './grid.ts';
import { minutes } from './debugStore.ts';
import { runningWorks, useMapStore } from './mapStore.ts';

/** Recursos do chefe. As fichas são de cada funcionário e ficam no staffStore. */
export interface Resources {
  money: number;
  gems: number;
  reputation: number;
  /** Pontos de Ordem, ganhos nas patrulhas. */
  orderPoints: number;
  xp: number;
}

/** Totais desde o início, usados pelas missões. Só crescem. */
export interface Totals {
  served: number;
  transferred: number;
  /** Dinheiro do trabalho da delegacia. Prêmios de missão e devoluções ficam de fora. */
  earned: number;
  /** Chamados simples concluídos. */
  calls: number;
  /** Ciclos de patrulha concluídos. */
  patrols: number;
}

export interface GameEconomyState extends Resources, Totals {
  /** Capítulo da história, que abre áreas e define os casos. Só sobe: quem o muda é a prisão de um chefão. */
  chapter: Chapter;
  receptionLevel: ReceptionLevel;
  bookingLevel: BookingLevel;
  /** Passo de cada item comprado à parte: balcões, cadeiras, mesas e policiais. */
  roomItems: RoomItemSteps;
  /** Camas de cada cela, por id. */
  beds: Readonly<Record<string, number>>;
  /** Paga e sobe um nível dos Equipamentos; sem dinheiro ou no nível máximo, não faz nada. */
  upgradeReception: () => void;
  /** O mesmo para o fichamento. */
  upgradeBooking: () => void;
  /** O mesmo para um item comprado à parte. */
  upgradeRoomItem: (id: RoomItemId) => void;
  /** Põe mais uma cama na cela. Trancada, cheia ou sem dinheiro, não faz nada. */
  addBed: (cellId: string) => void;
}

/** O que gerou o texto: define a cor. */
export type PopupTone = 'service' | 'booking' | 'transfer' | 'spend';

/** Texto que sobe na cena: ganho ou gasto. */
export interface Popup { id: number; x: number; z: number; text: string; tone: PopupTone }

/** O que o save guarda do gameStore. */
export type GameProgress = Pick<GameState, keyof Resources | keyof Totals | 'chapter' | 'receptionLevel' | 'bookingLevel' | 'roomItems' | 'beds'>;

export interface GameState extends GameEconomyState {
  slots: readonly InteractionSlot[];
  popups: readonly Popup[];
  hasFreeSlot: (type: SlotType) => boolean;
  /** Reserva a primeira vaga livre do tipo, já liberada pelos itens e pelas salas compradas. */
  reserveSlot: (type: SlotType, npcId: string) => InteractionSlot | null;
  /** Libera as vagas do NPC; sem tipo, libera todas. */
  releaseSlots: (npcId: string, type?: SlotType) => void;
  /** Credita dinheiro e mostra o ganho em `at`. */
  earn: (amount: number, at: TilePos, tone: PopupTone) => void;
  /** Credita recursos sem texto na cena. */
  credit: (gain: Partial<Resources>) => void;
  /** Soma aos totais que as missões observam. */
  tally: (done: Partial<Totals>) => void;
  /** Gasta recursos. Se faltar algum, não gasta nada e devolve falso. */
  spend: (cost: Partial<Resources>) => boolean;
  /** Mostra um gasto na cena. */
  showSpend: (amount: number, at: TilePos) => void;
  /** Credita um atendimento concluído na posição dada. */
  completeService: (at: TilePos) => void;
  /** Credita um detento entregue ao ônibus. */
  completeTransfer: (at: TilePos, bonus?: number) => void;
  /** Paga uma sala fixa, começa a obra dela e mostra o gasto em `at`. Sem dinheiro ou requisito, ou com obras demais, não faz nada. Slots: systems/construction.ts. */
  buyZone: (id: ZoneId, at: TilePos, now?: number) => void;
  dismissPopup: (id: number) => void;
  /** Volta ao começo ou a um progresso salvo. */
  resetGame: (progress?: GameProgress) => void;
}

/** O que uma transferência paga no nível do fichamento, com o bônus do chefe das celas, em fração. */
export const transferGain = (bonus: number, bookingLevel: BookingLevel) => Math.round(CUSTODY.transferReward * moneyScale(bookingLevel) * (1 + bonus));

/** Uma cama em cada cela. */
export const oneBed = (): Record<string, number> => Object.fromEntries(CELL_IDS.map((id) => [id, 1]));

const cellSlots = SLOTS.filter((s) => s.cell?.bed === 1);
/** Celas já compradas, na ordem. */
export const openCells = (zones: ReturnType<typeof useMapStore.getState>['zones']) =>
  cellSlots.filter((s) => !s.zoneId || zones.some((z) => z.id === s.zoneId && z.isUnlocked)).map((s) => s.cell!.id);
/** Total de camas nas celas compradas. */
export const totalBeds = (beds: GameState['beds'], zones: ReturnType<typeof useMapStore.getState>['zones']) =>
  openCells(zones).reduce((sum, id) => sum + beds[id], 0);
/** Preço da próxima cama; null = cela cheia. */
export const nextBedCost = (cellId: string, beds: GameState['beds']): number | null => BED_COSTS[cellId][beds[cellId] - 1] ?? null;

const initial = () => ({
  chapter: 1 as Chapter,
  money: ECONOMY.startMoney as number,
  gems: 0,
  reputation: ECONOMY.startReputation as number,
  orderPoints: 0,
  xp: 0,
  receptionLevel: 1,
  bookingLevel: 1,
  roomItems: itemsAtLevels(1, 1),
  beds: oneBed(),
  served: 0,
  transferred: 0,
  earned: 0,
  calls: 0,
  patrols: 0,
  slots: SLOTS,
  popups: [] as readonly Popup[],
});

/** Marca na grade os tiles dos móveis já comprados. */
function placeFurniture(items: RoomItemSteps) {
  useMapStore.getState().setFurniture(new Map([...FIXTURES.filter((f) => (f.bookingDesk ?? 1) <= items.booking_desks), ...COUNTERS.filter((c) => c.step <= items.reception_desks)]
    .flatMap((c) => c.tiles.map((t): [number, string] => [tileIndex(t.x, t.z), c.id]))));
}

/** Item que libera cada tipo de vaga; os demais tipos já vêm liberados. */
const SLOT_ITEM: Partial<Record<SlotType, RoomItemId>> = { seat: 'reception_seats', service_desk: 'reception_desks', booking: 'booking_desks' };
/** A vaga já foi comprada? */
export const slotOwned = ({ type, step }: InteractionSlot, items: RoomItemSteps) => step <= (SLOT_ITEM[type] ? items[SLOT_ITEM[type]] : 1);

const freeSlot = ({ slots, roomItems, beds }: GameState, type: SlotType) => slots.find((s) =>
  s.type === type && !s.occupiedByNpcId && slotOwned(s, roomItems)
  && (!s.cell || s.cell.bed <= beds[s.cell.id])
  && (!s.zoneId || useMapStore.getState().zones.some((z) => z.id === s.zoneId && z.isUnlocked)));

/** Mais que isto na fila, os textos antigos somem (aba em segundo plano). */
const MAX_POPUPS = 16;
const RESOURCES = ['money', 'gems', 'reputation', 'orderPoints', 'xp'] as const;

const changed = (game: Resources, delta: Partial<Resources>, sign: 1 | -1) =>
  Object.fromEntries(RESOURCES.map((key) => [key, game[key] + sign * (delta[key] ?? 0)])) as unknown as Resources;

/** O que ainda falta para poder comprar a zona, além do dinheiro. Null = liberada. */
export function missingRequirement({ requirement }: Pick<ZoneConfig, 'requirement'>, game: Pick<GameState, 'chapter' | 'transferred'>): string | null {
  if (requirement?.chapter && game.chapter < requirement.chapter) {
    const { gang } = CHAPTERS[(requirement.chapter - 1) as Chapter];
    return `Requer derrubar ${gang.startsWith('O ') ? gang.replace('O ', 'o ') : `a ${gang}`}`;
  }
  if (requirement?.arrests && game.transferred < requirement.arrests) return `Requer ${requirement.arrests} prisões (${game.transferred}/${requirement.arrests})`;
  return null;
}

/** Por que não dá para começar outra obra. Null = dá. */
export const worksBlocker = (zones: readonly ZoneConfig[]) => (runningWorks(zones) >= MAX_WORKS ? `Já há ${MAX_WORKS} obras em andamento` : null);

let popupId = 0;

export const useGameStore = create<GameState>()((set, get) => ({
  ...initial(),
  upgradeReception: () => {
    const { money, receptionLevel } = get();
    if (receptionLevel === RECEPTION_MAX) return;
    const next = receptionLevel + 1;
    const cost = RECEPTION_LEVELS[next].upgradeCost;
    if (money < cost) return;
    set({ money: money - cost, receptionLevel: next });
  },
  upgradeBooking: () => {
    const { money, bookingLevel } = get();
    if (bookingLevel === BOOKING_MAX) return;
    const next = bookingLevel + 1;
    const cost = BOOKING_LEVELS[next].upgradeCost;
    if (money < cost) return;
    set({ money: money - cost, bookingLevel: next });
  },
  upgradeRoomItem: (id) => {
    const { roomItems, spend } = get();
    const cost = nextStepCost(id, roomItems[id]);
    if (cost === null || !spend({ money: cost })) return;
    set({ roomItems: { ...roomItems, [id]: roomItems[id] + 1 } });
    placeFurniture(get().roomItems);
  },
  addBed: (cellId) => {
    const { beds, spend } = get();
    const cost = openCells(useMapStore.getState().zones).includes(cellId) ? nextBedCost(cellId, beds) : null;
    if (cost === null || !spend({ money: cost })) return;
    set({ beds: { ...beds, [cellId]: beds[cellId] + 1 } });
  },
  hasFreeSlot: (type) => !!freeSlot(get(), type),
  reserveSlot: (type, npcId) => {
    const { slots } = get();
    const slot = freeSlot(get(), type);
    if (!slot) return null;
    const taken = { ...slot, occupiedByNpcId: npcId };
    set({ slots: slots.map((s) => (s === slot ? taken : s)) });
    return taken;
  },
  releaseSlots: (npcId, type) => set((s) => ({
    slots: s.slots.map((slot) => (slot.occupiedByNpcId === npcId && (!type || slot.type === type)
      ? { ...slot, occupiedByNpcId: null } : slot)),
  })),
  earn: (amount, { x, z }, tone) => set((s) => ({
    money: s.money + amount,
    earned: s.earned + amount,
    popups: [...s.popups, { id: popupId++, x, z, text: `+$${amount.toLocaleString('pt-BR')}`, tone }].slice(-MAX_POPUPS),
  })),
  credit: (gain) => set((s) => changed(s, gain, 1)),
  tally: ({ served = 0, transferred = 0, earned = 0, calls = 0, patrols = 0 }) => set((s) => ({
    served: s.served + served, transferred: s.transferred + transferred, earned: s.earned + earned, calls: s.calls + calls, patrols: s.patrols + patrols,
  })),
  spend: (cost) => {
    if (RESOURCES.some((key) => get()[key] < (cost[key] ?? 0))) return false;
    set((s) => changed(s, cost, -1));
    return true;
  },
  showSpend: (amount, { x, z }) => set((s) => ({
    popups: [...s.popups, { id: popupId++, x, z, text: `-$${amount.toLocaleString('pt-BR')}`, tone: 'spend' as const }].slice(-MAX_POPUPS),
  })),
  completeService: (at) => {
    get().earn(RECEPTION_LEVELS[get().receptionLevel].payment, at, 'service');
    get().tally({ served: 1 });
  },
  completeTransfer: (at, bonus = 0) => {
    get().earn(transferGain(bonus, get().bookingLevel), at, 'transfer');
    get().tally({ transferred: 1 });
  },
  buyZone: (id, at, now = Date.now()) => {
    const { zones, setWork } = useMapStore.getState();
    const zone = zones.find((candidate) => candidate.id === id);
    if (!zone || zone.isUnlocked || zone.readyAt || isSlotId(id) || worksBlocker(zones) || missingRequirement(zone, get()) || !get().spend({ money: zone.unlockCost })) return;
    get().showSpend(zone.unlockCost, at);
    setWork(id, zone.buildMinutes ? now + minutes(zone.buildMinutes) : null);
  },
  dismissPopup: (id) => set((s) => ({ popups: s.popups.filter((p) => p.id !== id) })),
  resetGame: (progress) => {
    const start = initial();
    // Campo a campo: o save tem dados que não são deste store.
    const { chapter, money, gems, reputation, orderPoints, xp, receptionLevel, bookingLevel, roomItems, beds, served, transferred, earned, calls, patrols } = progress ?? start;
    set({ ...start, chapter, money, gems, reputation, orderPoints, xp, receptionLevel, bookingLevel, roomItems, beds, served, transferred, earned, calls, patrols });
    placeFurniture(roomItems);
  },
}));

placeFurniture(initial().roomItems);
