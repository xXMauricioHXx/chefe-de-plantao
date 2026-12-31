// PROTOTYPE - NOT FOR PRODUCTION
/** Chefes de setor: quanto cada sala ganha com o funcionário que a comanda. Valores provisórios. */
import type { SupportRoomId } from './rooms.ts';
import { STAFF, type Rarity, type Stars } from './staff.ts';

export type SectorId = 'reception' | 'booking' | 'cells' | 'patio' | 'chief_office' | SupportRoomId;

export interface SectorConfig {
  name: string;
  icon: string;
  /** Bônus de um chefe comum de 1 estrela, em fração. */
  base: number;
  /** `less` reduz um tempo; `more` aumenta um ganho. */
  effect: 'less' | 'more';
  /** O que muda, em uma palavra: "-18% atendimento". */
  unit: string;
  /** Frase para quando o setor está sem chefe. */
  about: string;
}

export const SECTORS: Record<SectorId, SectorConfig> = {
  reception: { name: 'Recepção', icon: 'room_reception', base: 0.1, effect: 'less', unit: 'atendimento', about: 'Reduz o tempo de atendimento' },
  booking: { name: 'Fichamento', icon: 'room_booking', base: 0.1, effect: 'less', unit: 'fichamento', about: 'Reduz o tempo de fichamento' },
  cells: { name: 'Celas', icon: 'room_cells', base: 0.1, effect: 'more', unit: 'transferência', about: 'Aumenta o ganho por transferência' },
  patio: { name: 'Pátio', icon: 'room_patio', base: 0.12, effect: 'less', unit: 'manutenção', about: 'Reduz o tempo na oficina' },
  kitchen: { name: 'Cozinha', icon: 'room_kitchen', base: 0.12, effect: 'more', unit: 'energia', about: 'Acelera o descanso nas cadeiras' },
  gym: { name: 'Academia', icon: 'room_gym', base: 0.12, effect: 'more', unit: 'força', about: 'Aumenta a força ganha no treino' },
  armory: { name: 'Arsenal', icon: 'room_armory', base: 0.03, effect: 'more', unit: 'sucesso', about: 'Aumenta a chance nas operações' },
  infirmary: { name: 'Enfermaria', icon: 'room_infirmary', base: 0.1, effect: 'less', unit: 'cura', about: 'Reduz o tempo de cura nos leitos' },
  forensic_lab: { name: 'Laboratório', icon: 'room_lab', base: 0.08, effect: 'less', unit: 'investigação', about: 'Acelera as investigações dos casos' },
  // Base baixa: com o console no máximo e o melhor chefe, o atendente ainda rende menos que despachar.
  radio_center: { name: 'Central de Rádio', icon: 'room_radio', base: 0.05, effect: 'more', unit: 'atendente', about: 'Aumenta o que o atendente rende' },
  evidence: { name: 'Provas', icon: 'room_evidence', base: 0.08, effect: 'more', unit: 'leilão', about: 'Aumenta o valor dos leilões' },
  detectives: { name: 'Detetives', icon: 'room_detectives', base: 0.05, effect: 'more', unit: 'prêmio dos casos', about: 'Aumenta o dinheiro dos casos' },
  helipad: { name: 'Heliponto', icon: 'room_helipad', base: 0.04, effect: 'less', unit: 'captura', about: 'Reduz o tempo das capturas' },
  chief_office: { name: 'Sala do Chefe', icon: 'room_chief', base: 0.08, effect: 'less', unit: 'investigação', about: 'Acelera as investigações dos casos' },
};
export const SECTOR_IDS = Object.keys(SECTORS) as SectorId[];

export const LEAD_RARITY: Record<Rarity, number> = { common: 1, rare: 1.4, epic: 1.9, legendary: 2.6 };
/** Ganho por estrela acima da primeira. */
export const LEAD_STAR_BONUS = 0.15;

/** Bônus que o funcionário dá ao comandar o setor, em fração: 0,18 = 18%. */
export function getSectorLeadBuff(sectorId: SectorId, staffMember: { id: string; stars: Stars }): number {
  const { rarity } = STAFF.find((s) => s.id === staffMember.id)!;
  return SECTORS[sectorId].base * LEAD_RARITY[rarity] * (1 + LEAD_STAR_BONUS * (staffMember.stars - 1));
}

/** "-18,2% atendimento" ou "+12% força". Uma casa decimal, para toda estrela aparecer no número. */
export function buffText(sectorId: SectorId, value: number) {
  const { effect, unit } = SECTORS[sectorId];
  return `${effect === 'less' ? '-' : '+'}${(value * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% ${unit}`;
}
