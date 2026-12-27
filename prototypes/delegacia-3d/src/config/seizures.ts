// PROTOTYPE - NOT FOR PRODUCTION
/** O que a polícia apreende e guarda em Provas e Apreensões até o leilão. Valores provisórios. */
import type { CaseTier } from './cases.ts';

/** De onde o item vem: chamado perigoso ou o tier do caso ou do Procurado. */
export type SeizureSource = 'call' | CaseTier;

export const SEIZED_ITEMS = {
  speaker: { icon: '🔊', name: 'Caixa de som', source: 'call' },
  crowbar: { icon: '🔧', name: 'Ferramentas de arrombar', source: 'call' },
  bicycle: { icon: '🚲', name: 'Bicicleta sem dono', source: 'call' },
  phones: { icon: '📱', name: 'Lote de celulares', source: 1 },
  watches: { icon: '⌚', name: 'Relógios falsos', source: 1 },
  laptops: { icon: '💻', name: 'Notebooks', source: 1 },
  jewels: { icon: '💍', name: 'Joias', source: 2 },
  motorbike: { icon: '🏍️', name: 'Moto adulterada', source: 2 },
  cargo: { icon: '🚚', name: 'Carga contrabandeada', source: 2 },
  sports_car: { icon: '🏎️', name: 'Carro de luxo', source: 3 },
  painting: { icon: '🖼️', name: 'Quadro raro', source: 3 },
  briefcase: { icon: '💼', name: 'Maleta de dinheiro', source: 3 },
} as const satisfies Record<string, { icon: string; name: string; source: SeizureSource }>;
export type SeizedKind = keyof typeof SEIZED_ITEMS;
export const SEIZED_KINDS = Object.keys(SEIZED_ITEMS) as SeizedKind[];

export const SEIZURE_RULES = {
  /** Valor do item: parte do dinheiro que o trabalho pagou. */
  valueShare: 0.2,
  /** O que o leilão paga a mais com as prateleiras cheias. */
  fullBonus: 0.25,
} as const;
