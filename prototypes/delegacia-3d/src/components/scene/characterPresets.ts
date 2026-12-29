// PROTOTYPE - NOT FOR PRODUCTION
/** Aparência dos personagens da cena, pela função de cada um. */

export type CharacterRole = 'patrol' | 'admin' | 'investigation' | 'tactical' | 'civilian' | 'inmate';
/** O que identifica quem trabalha em certas salas. */
export type HeadGear = 'cook' | 'nurse' | 'fedora' | 'headset' | 'goggles';

export interface CharacterAppearance {
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
  shoes?: string;
  hasCap?: boolean;
  capColor?: string;
  hasBadge?: boolean;
  hasBeard?: boolean;
  hasGlasses?: boolean;
  shortSleeves?: boolean;
  shorts?: boolean;
  /** Colete por cima da camisa, nesta cor. */
  vest?: string;
  /** Sobretudo ou jaleco: a camisa desce até a coxa. */
  coat?: boolean;
  headGear?: HeadGear;
}

/** Paleta oficial. */
export const PALETTE = {
  shirtBlue: '#2E74B5', navy: '#1D4E89', gold: '#F2B705', cream: '#EFE8DC', wood: '#B87333', steel: '#5F6E7D', orange: '#D97736',
} as const;

const SKINS = ['#F2C9A5', '#E0B090', '#C68B63', '#8D5524', '#6B3E26'];
const HAIRS = ['#2B2118', '#5A3825', '#8C5230', '#D9A441', '#4A4E57'];
const CIVILIAN_SHIRTS = ['#C94C4C', '#6B5B95', '#5FA35A', '#EFE8DC', '#D9934E'];
const CIVILIAN_PANTS = ['#2F3A4A', '#4B5563', '#1D4E89', '#78624E'];

/** Número fixo para um texto (FNV-1a). */
export function seedOf(text: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

/** A mesma pessoa (`id`) tem sempre a mesma aparência. Cada traço é sorteado à parte: a pele não define o cabelo. */
export function getCharacterAppearance(role: CharacterRole, id: string): CharacterAppearance {
  const pick = <T,>(trait: string, options: readonly T[]) => options[seedOf(`${trait} ${id}`) % options.length];
  const oneIn = (trait: string, n: number) => seedOf(`${trait} ${id}`) % n === 0;
  const skin = pick('skin', SKINS);
  const hair = pick('hair', HAIRS);
  const hasBeard = oneIn('beard', 4);
  const hasGlasses = oneIn('glasses', 5);
  switch (role) {
    case 'patrol': return { skin, hair, hasBeard, hasGlasses, shirt: PALETTE.shirtBlue, pants: PALETTE.navy, hasCap: true, capColor: PALETTE.navy, hasBadge: true, shortSleeves: true };
    case 'admin': return { skin, hair, shirt: PALETTE.cream, pants: PALETTE.steel, hasGlasses: oneIn('glasses', 2) };
    case 'investigation': return { skin, hair, hasBeard, hasGlasses, shirt: PALETTE.wood, pants: PALETTE.steel, coat: true };
    case 'tactical': return { skin, hair, hasBeard, shirt: PALETTE.steel, vest: PALETTE.navy, pants: '#3E4A56', shortSleeves: true };
    case 'inmate': return { skin, hair, hasBeard, shirt: PALETTE.orange, pants: '#C25E21', shortSleeves: true };
    case 'civilian': return {
      skin, hair, hasGlasses, shirt: pick('shirt', CIVILIAN_SHIRTS), pants: pick('pants', CIVILIAN_PANTS), shortSleeves: true,
      shorts: oneIn('shorts', 3), hasCap: oneIn('cap', 6), capColor: '#E05246',
    };
  }
}
