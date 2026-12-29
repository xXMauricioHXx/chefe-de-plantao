// PROTOTYPE - NOT FOR PRODUCTION
/**
 * Planta da delegacia. Este é o único arquivo a editar para criar, mover ou
 * redimensionar uma sala: grade, paredes, tapumes e limites da câmera saem daqui.
 * x cresce para leste, z cresce para o sul (rua). Fim dos bounds é EXCLUSIVO:
 * xStart 10, xEnd 14 = tiles 10, 11, 12 e 13 = 4 metros.
 */

import type { Chapter } from './chapters.ts';
import type { EquipmentId, EquipmentLevel } from './equipment.ts';
import type { SupportRoomId } from './rooms.ts';

export type EssentialZoneId = 'reception' | 'booking' | 'cells' | 'cells_south' | 'interrogation' | 'chief_office';
export type SupportSlotId = 'slot_1' | 'slot_2' | 'slot_3' | 'slot_4' | 'slot_5' | 'slot_radio' | 'slot_evidence' | 'slot_detectives';
export type ZoneId = EssentialZoneId | SupportSlotId | 'patio' | 'corridor_main' | 'helipad';

/**
 * `essential` = sala do núcleo, em lugar fixo. `support_slot` = espaço em que o jogador escolhe a sala.
 * `structure` = pátio e corredor. `special` = fora do MVP do GDD, mantido do mapa anterior (heliponto).
 */
export type ZoneKind = 'essential' | 'support_slot' | 'structure' | 'special';

/** O que precisa acontecer antes da compra, além do dinheiro. */
export interface ZoneRequirement {
  /** Capítulo da história: abre com a queda da quadrilha anterior. */
  chapter?: Chapter;
  /** Detentos entregues ao ônibus. */
  arrests?: number;
}

/** Situação de um slot de suporte. */
export interface SlotState {
  /** O terreno já foi pago; continua pago depois de demolir. */
  owned: boolean;
  room: SupportRoomId | null;
  /** Fim da obra (ms, relógio real); null = sem obra. */
  readyAt: number | null;
  /** Equipamentos melhorados da sala; os demais estão no nível 1. Some ao demolir. */
  levels?: Partial<Record<EquipmentId, EquipmentLevel>>;
  /** Melhorias em andamento: fim de cada uma (ms, relógio real). Até lá, vale o nível atual. */
  upgrades?: Partial<Record<EquipmentId, number>>;
  /** Quanto foi pago pela sala e pelas melhorias; ausente = os preços de hoje. */
  paid?: number;
}

export type ExpansionStage = 0 | 1 | 2 | 3 | 4;
export type Side = 'north' | 'south' | 'east' | 'west';
export interface Bounds { xStart: number; xEnd: number; zStart: number; zEnd: number }
export interface TilePos { x: number; z: number }

/** Parte de uma zona que abre em uma etapa própria. */
export interface ZoneArea { bounds: Bounds; stage: ExpansionStage }

export interface ZoneConfig {
  id: ZoneId;
  kind: ZoneKind;
  requirement?: ZoneRequirement;
  /** Só em `support_slot`. */
  slot?: SlotState;
  /** Sala que os botões de teste constroem no slot. */
  defaultRoom?: SupportRoomId;
  /** Slot de uma sala só: ela não vai para outro lugar, e aqui não entra outra. Não se demole. */
  fixedRoom?: SupportRoomId;
  name: string;
  /** Para o rótulo no mapa, se `name` for longo. */
  shortName?: string;
  /** O que a sala faz, mostrado antes da compra. */
  description?: string;
  unlockedByDefault: boolean;
  requiredStage: ExpansionStage;
  /** Preço. Em um slot, é o terreno, pago só na primeira obra. */
  unlockCost: number;
  /** Tempo da obra de uma zona sem slot; ausente = abre na hora. Em um slot, vale o da sala. */
  buildMinutes?: number;
  /** Fim da obra de uma zona sem slot (ms, relógio real); null ou ausente = sem obra. */
  readyAt?: number | null;
  /** Retângulo que envolve a zona. */
  bounds: Bounds;
  isUnlocked: boolean;
  floorColor: string;
  /** `tiles` = ladrilho em dois tons; `planks` = tábuas. Sem isto, piso liso. */
  floorPattern?: 'tiles' | 'planks';
  /** 0 = brilhante, 1 = fosco (padrão 0,95). */
  floorRoughness?: number;
  wallColor?: string;
  /** Cor própria de um lado, como a fachada. */
  sideColors?: Partial<Record<Side, string>>;
  /** Lados em que a zona tem parede, sempre na primeira fila de tiles por dentro. */
  walls: readonly Side[];
  /** Tiles de parede que viram passagem. */
  doors: readonly TilePos[];
  /** Divisórias e grades dentro da zona. */
  innerWalls?: readonly { kind: 'solid' | 'bars'; bounds: Bounds }[];
  /** Só para zonas que abrem em partes. Sem isto, vale `bounds`. */
  areas?: readonly ZoneArea[];
  /** A zona abre sozinha, até a maior etapa já desbloqueada (corredor). */
  followsProgress?: boolean;
}

export const isSlotId = (id: ZoneId): id is SupportSlotId => id.startsWith('slot_');

/** Fins exclusivos. O prédio cresce para o norte em z negativo, para a rua, o pátio e a Recepção não mudarem de lugar. */
export const GRID = { xStart: 0, xEnd: 24, zStart: -8, zEnd: 46, width: 24, depth: 54 } as const;

const b = (xStart: number, xEnd: number, zStart: number, zEnd: number): Bounds => ({ xStart, xEnd, zStart, zEnd });
const emptySlot: SlotState = { owned: false, room: null, readyAt: null };
const slotBase = {
  kind: 'support_slot', name: 'Espaço livre', description: 'Escolha qual sala de apoio construir aqui.', slot: emptySlot, floorColor: '#a3998c',
} as const;
/** Sala da ala oeste: 10 x 5 m, com a porta para o corredor central. */
const westRoom = (zStart: number) => ({
  bounds: b(0, 10, zStart, zStart + 5), sideColors: { west: BRICK, east: BLUE_BAND }, walls: ['north', 'west', 'east'], doors: [{ x: 9, z: zStart + 2 }],
} as const);
/** Sala de apoio de lugar e função fixos. */
const fixedSlot = (id: SupportSlotId, room: SupportRoomId, name: string, shortName: string, requiredStage: ExpansionStage, unlockCost: number, chapter: Chapter): Omit<ZoneConfig, 'bounds' | 'walls' | 'doors'> => ({
  id, ...slotBase, name, shortName, description: undefined, defaultRoom: room, fixedRoom: room, unlockedByDefault: false, isUnlocked: false, requiredStage, unlockCost, requirement: { chapter },
});
const open = { unlockedByDefault: true, isUnlocked: true, requiredStage: 0, unlockCost: 0 } as const;
const locked = (requiredStage: ExpansionStage, unlockCost: number) =>
  ({ unlockedByDefault: false, isUnlocked: false, requiredStage, unlockCost });

const BRICK = '#ab6d51';
const BLUE_BAND = '#667c94';
const CREAM = '#dfd8ca';
const CELL = { floorColor: '#bcb2a2', wallColor: '#aa9f92', sideColors: { east: BRICK } };

/** Preços, obras e capítulos da tabela de ritmo: design/balance/ritmo-60-dias.md. */
export const ZONES: readonly ZoneConfig[] = [
  // Sul
  { id: 'patio', kind: 'structure', name: 'Pátio', ...open, bounds: b(0, 24, 38, 46), floorColor: '#7f7972', walls: [], doors: [] },
  {
    id: 'reception', kind: 'essential', name: 'Recepção', ...open, bounds: b(0, 14, 25, 38), floorColor: '#e7d1b2', floorPattern: 'tiles', floorRoughness: 0.5, wallColor: BRICK,
    walls: ['north', 'west', 'south'],
    doors: [{ x: 10, z: 25 }, { x: 11, z: 25 }, { x: 12, z: 25 }, { x: 13, z: 25 }, { x: 6, z: 37 }, { x: 7, z: 37 }],
  },
  // No GDD, o Fichamento é liberado no tutorial, após a 1ª prisão. Aqui já vem aberto: o caminho do detento depende dele.
  {
    id: 'booking', kind: 'essential', name: 'Fichamento', ...open, bounds: b(14, 24, 30, 38), floorColor: '#c1b8ad', wallColor: '#dbd3c9', sideColors: { south: BRICK, east: BRICK },
    walls: ['north', 'west', 'east', 'south'],
    doors: [{ x: 14, z: 33 }, { x: 15, z: 30 }, { x: 16, z: 30 }, { x: 18, z: 37 }, { x: 19, z: 37 }],
  },
  // Corredor: abre junto com as salas
  {
    id: 'corridor_main', kind: 'structure', name: 'Corredor', ...open, bounds: b(8, 16, -3, 25), floorColor: '#e3ceb0', floorPattern: 'tiles', floorRoughness: 0.6,
    walls: [], doors: [], followsProgress: true,
    areas: [
      { stage: 0, bounds: b(10, 14, 14, 25) },
      // Vai de uma vez até Provas, que é da etapa 2 e fica depois dos Detetives, da 3.
      { stage: 2, bounds: b(10, 14, 0, 14) },
      { stage: 4, bounds: b(8, 16, -3, 0) },
    ],
  },
  // Custódia, a leste: Fichamento → passagem → corredor dos guardas → celas. A cela 1 e o caminho até ela já vêm abertos.
  {
    id: 'cells', kind: 'essential', name: 'Celas 2 e 3', shortName: 'Celas', description: 'Mais duas celas para deter suspeitos.', ...locked(1, 1500), buildMinutes: 2, bounds: b(14, 24, 14, 30), ...CELL,
    walls: ['north', 'west', 'east'],
    doors: [{ x: 14, z: 19 }, { x: 15, z: 18 }, { x: 18, z: 18 }, { x: 21, z: 18 }],
    innerWalls: [
      { kind: 'bars', bounds: b(14, 24, 18, 19) },
      { kind: 'solid', bounds: b(17, 18, 14, 19) },
      { kind: 'solid', bounds: b(20, 21, 14, 19) },
      { kind: 'solid', bounds: b(17, 18, 21, 25) },
    ],
    areas: [
      { stage: 0, bounds: b(14, 18, 14, 25) }, // cela 1 e passagem
      { stage: 0, bounds: b(14, 17, 25, 30) }, // passagem ao lado do espaço livre 1
      { stage: 0, bounds: b(18, 24, 19, 21) }, // corredor dos guardas
      { stage: 1, bounds: b(18, 24, 14, 19) },
    ],
  },
  {
    id: 'cells_south', kind: 'essential', name: 'Celas 4 e 5', shortName: 'Celas', description: 'Mais duas celas, em frente às primeiras.', ...locked(3, 9_800_000), requirement: { chapter: 3 }, buildMinutes: 120, bounds: b(18, 24, 21, 25), ...CELL,
    walls: ['east'], doors: [{ x: 18, z: 21 }, { x: 21, z: 21 }],
    innerWalls: [
      { kind: 'bars', bounds: b(18, 24, 21, 22) },
      { kind: 'solid', bounds: b(20, 21, 21, 25) },
    ],
  },
  // Entre as celas e o Fichamento. Tem 7 m, e não 10: a passagem dos detentos usa o resto da faixa.
  {
    id: 'slot_1', ...slotBase, ...locked(1, 1000), defaultRoom: 'armory', requirement: { arrests: 3 },
    bounds: b(17, 24, 25, 30), sideColors: { east: BRICK },
    walls: ['north', 'west', 'east'], doors: [{ x: 17, z: 27 }],
  },
  // Comando, a oeste, logo acima da Recepção
  {
    id: 'chief_office', kind: 'essential', name: 'Sala do Chefe', shortName: 'Chefe', description: 'Telefone e computador para chamados e casos.', ...open, ...westRoom(20), floorColor: '#a2755e', floorPattern: 'planks', floorRoughness: 0.6, wallColor: CREAM,
  },
  { ...fixedSlot('slot_radio', 'radio_center', 'Central de Rádio', 'Central de Rádio', 2, 3_500_000, 2), ...westRoom(15) },
  // Investigação, a oeste, longe da entrada pública
  {
    id: 'interrogation', kind: 'essential', name: 'Interrogatório', description: 'Obtém provas e libera etapas dos casos especiais.', ...locked(2, 2_000_000), requirement: { chapter: 2 }, buildMinutes: 30, ...westRoom(10), floorColor: '#6c6f78', wallColor: '#7f8583',
  },
  { ...fixedSlot('slot_detectives', 'detectives', 'Sala dos Detetives', 'Detetives', 3, 14_000_000, 3), ...westRoom(5) },
  { ...fixedSlot('slot_evidence', 'evidence', 'Provas e Apreensões', 'Provas', 2, 4_700_000, 2), ...westRoom(0) },
  // Espaços livres ao norte das celas
  {
    id: 'slot_2', ...slotBase, ...locked(2, 4_500_000), requirement: { chapter: 2 }, defaultRoom: 'forensic_lab',
    bounds: b(14, 24, 7, 14), wallColor: CREAM, sideColors: { east: BRICK },
    walls: ['north', 'west', 'east'], doors: [{ x: 14, z: 10 }],
  },
  {
    id: 'slot_3', ...slotBase, ...locked(3, 9_800_000), requirement: { chapter: 3 }, defaultRoom: 'kitchen',
    bounds: b(14, 24, 0, 7), sideColors: { east: BRICK },
    walls: ['north', 'west', 'east'], doors: [{ x: 14, z: 3 }],
  },
  // Topo norte
  {
    id: 'slot_4', ...slotBase, ...locked(4, 24_000_000), requirement: { chapter: 4 }, defaultRoom: 'gym',
    bounds: b(0, 8, -8, 0), sideColors: { west: BRICK, east: BLUE_BAND },
    walls: ['north', 'west', 'east'], doors: [{ x: 7, z: -2 }],
  },
  {
    id: 'slot_5', ...slotBase, ...locked(4, 35_000_000), requirement: { chapter: 4 }, defaultRoom: 'infirmary',
    bounds: b(8, 16, -8, -3), wallColor: CREAM, sideColors: { south: BLUE_BAND },
    walls: ['north', 'south'], doors: [{ x: 11, z: -4 }, { x: 12, z: -4 }],
  },
  {
    id: 'helipad', kind: 'special', name: 'Heliponto', description: 'Base para as operações especiais.', ...locked(4, 110_000_000), requirement: { chapter: 5 }, buildMinutes: 720, bounds: b(16, 24, -8, 0), floorColor: '#908c87', wallColor: '#9d8c7b', sideColors: { east: BRICK },
    walls: ['north', 'west', 'east'], doors: [{ x: 16, z: -2 }],
  },
];

/** Marcas pintadas no pátio (só visuais). */
export const PATIO_MARKS = {
  bays: [b(15, 17, 39, 44), b(17, 19, 39, 44), b(19, 21, 39, 44)],
  /** A oeste das viaturas: do outro lado, ele esconderia o embarque e a porta do fichamento. */
  bus: b(10, 13, 38.5, 45.5),
  walkway: b(5.5, 8.5, 38, 46),
};

/**
 * Pátio da frota, a leste do pátio de detentos e fora da grade: nenhum NPC anda aqui. Só visual, em metros.
 * São duas partes: a de baixo, junto da rua, com três vagas e a oficina, e a lateral, que sobe ao lado do prédio.
 */
export const FLEET_YARD = {
  bounds: b(24, 43, 38, 46),
  /** Pista que liga a lateral à rua. */
  laneX: 32,
  /** Uma por vaga inicial: três em baixo, com a frente para o norte, e duas na lateral, com a frente para o prédio. */
  bays: [b(25, 27.5, 39, 44.5), b(27.5, 30, 39, 44.5), b(33.5, 36, 39, 44.5), b(24.8, 30.3, 35.5, 38), b(24.8, 30.3, 33, 35.5)],
  /** Compradas uma a uma, subindo pela lateral. O piso cresce junto. */
  extraBays: [b(24.8, 30.3, 30.5, 33), b(24.8, 30.3, 28, 30.5), b(24.8, 30.3, 25.5, 28), b(24.8, 30.3, 23, 25.5)],
  /** As duas vagas mais a parede do fundo e uma faixa de itens a leste. */
  workshop: b(36, 43, 38, 45),
  workshopSpots: [b(36, 39, 39, 44.5), b(39, 42, 39, 44.5)],
};
/** Piso da lateral com `extra` vagas compradas. */
export const sideYard = (extra: number): Bounds => b(24, 34, FLEET_YARD.extraBays[extra - 1]?.zStart ?? FLEET_YARD.bays.at(-1)!.zStart, 38);
