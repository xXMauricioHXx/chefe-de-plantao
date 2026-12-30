// PROTOTYPE - NOT FOR PRODUCTION
import type { ZoneConfig } from './zones.ts';

export type SupportRoomId = 'kitchen' | 'gym' | 'armory' | 'infirmary' | 'forensic_lab' | 'radio_center' | 'evidence' | 'detectives';

export interface SupportRoomConfig extends Pick<ZoneConfig, 'floorColor' | 'floorPattern' | 'floorRoughness' | 'wallColor'> {
  id: SupportRoomId;
  name: string;
  description: string;
  /** Preço da sala, sem o terreno do slot. */
  cost: number;
  buildMinutes: number;
}

/** Salas de apoio: as que o jogador escolhe para cada slot e as três de lugar fixo (`fixedRoom`, em zones.ts). Preços e tempos provisórios. Só pode haver uma de cada. */
export const SUPPORT_ROOMS: Record<SupportRoomId, SupportRoomConfig> = {
  kitchen: {
    id: 'kitchen', name: 'Cozinha', description: 'Quem descansa à mesa recupera a energia na metade do tempo.', cost: 1_600_000, buildMinutes: 45,
    floorColor: '#e2cdb0', floorPattern: 'planks', floorRoughness: 0.7, wallColor: '#c69166',
  },
  armory: {
    id: 'armory', name: 'Arsenal', description: 'Equipamentos que melhoram todas as operações da equipe.', cost: 1500, buildMinutes: 5,
    floorColor: '#a3998c', wallColor: '#8a857f',
  },
  gym: {
    id: 'gym', name: 'Academia', description: 'Permite treinar a força dos policiais.', cost: 12_000_000, buildMinutes: 360,
    floorColor: '#b4936f', wallColor: '#d3cbc1',
  },
  infirmary: {
    id: 'infirmary', name: 'Enfermaria', description: 'Policiais feridos se recuperam mais rápido em um leito.', cost: 14_000_000, buildMinutes: 480,
    floorColor: '#cad7df', floorPattern: 'tiles', floorRoughness: 0.45, wallColor: '#dfd8ca',
  },
  forensic_lab: {
    id: 'forensic_lab', name: 'Laboratório Forense', description: 'As etapas de investigação dos casos ficam 25% mais rápidas.', cost: 3_400_000, buildMinutes: 180,
    floorColor: '#626876', floorPattern: 'tiles', floorRoughness: 0.5, wallColor: '#dfd8ca',
  },
  radio_center: {
    id: 'radio_center', name: 'Central de Rádio', description: 'Um atendente resolve os chamados tranquilos que você não despachar a tempo.', cost: 1_200_000, buildMinutes: 60,
    floorColor: '#5d6b7c', floorPattern: 'tiles', floorRoughness: 0.55, wallColor: '#93a7ba',
  },
  evidence: {
    id: 'evidence', name: 'Provas e Apreensões', description: 'Guarda o que a polícia apreende em casos, capturas e chamados perigosos, para vender em leilão.', cost: 1_700_000, buildMinutes: 90,
    floorColor: '#9c9384', wallColor: '#b9ab92',
  },
  detectives: {
    id: 'detectives', name: 'Sala dos Detetives', description: 'Mais pistas de Procurados, interrogatórios melhores e investigações mais rápidas.', cost: 4_900_000, buildMinutes: 240,
    floorColor: '#8d6648', floorPattern: 'planks', floorRoughness: 0.6, wallColor: '#cbb994',
  },
};

/** Obras ao mesmo tempo, somando salas, áreas e melhorias de equipamento que levam tempo. */
export const MAX_WORKS = 2;

export const SUPPORT_ROOM_IDS = Object.keys(SUPPORT_ROOMS) as SupportRoomId[];

/** Parte do preço da sala devolvida ao demolir. O terreno não volta. */
export const DEMOLISH_REFUND = 0.5;
