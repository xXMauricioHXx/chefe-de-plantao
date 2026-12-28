// PROTOTYPE - NOT FOR PRODUCTION
/** O que a polícia apreende e guarda em Provas e Apreensões até o leilão. Valores provisórios. */
import type { CaseTier } from './cases.ts';

/** De onde o item vem: chamado perigoso ou o tier do caso ou do Procurado. */
export type SeizureSource = 'call' | CaseTier;

export const SEIZED_ITEMS = {
  speaker: { icon: 'call_disturbance', name: 'Caixa de som', source: 'call' },
  crowbar: { icon: 'seized_tools', name: 'Ferramentas de arrombar', source: 'call' },
  bicycle: { icon: 'seized_bicycle', name: 'Bicicleta sem dono', source: 'call' },
  phones: { icon: 'seized_phones', name: 'Lote de celulares', source: 1 },
  watches: { icon: 'seized_watch', name: 'Relógios falsos', source: 1 },
  laptops: { icon: 'seized_laptop', name: 'Notebooks', source: 1 },
  jewels: { icon: 'seized_ring', name: 'Joias', source: 2 },
  motorbike: { icon: 'seized_motorbike', name: 'Moto adulterada', source: 2 },
  cargo: { icon: 'seized_truck', name: 'Carga contrabandeada', source: 2 },
  sports_car: { icon: 'seized_car', name: 'Carro de luxo', source: 3 },
  painting: { icon: 'seized_painting', name: 'Quadro raro', source: 3 },
  briefcase: { icon: 'seized_briefcase', name: 'Maleta de dinheiro', source: 3 },
} as const satisfies Record<string, { icon: string; name: string; source: SeizureSource }>;
export type SeizedKind = keyof typeof SEIZED_ITEMS;
export const SEIZED_KINDS = Object.keys(SEIZED_ITEMS) as SeizedKind[];

export const SEIZURE_RULES = {
  /** Valor do item: parte do dinheiro que o trabalho pagou. */
  valueShare: 0.2,
  /** O que o leilão paga a mais com as prateleiras cheias. */
  fullBonus: 0.25,
} as const;
