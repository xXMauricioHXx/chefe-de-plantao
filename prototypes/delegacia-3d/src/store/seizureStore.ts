// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { SEIZED_ITEMS, SEIZED_KINDS, SEIZURE_RULES, type SeizedKind, type SeizureSource } from '../config/seizures.ts';
import { fail, OK, type Result } from '../systems/result.ts';
import { useGameStore } from './gameStore.ts';
import { equipmentBonus, equipmentValue, hasRoom } from './mapStore.ts';
import { leadBuff } from './staffStore.ts';

export interface SeizedItem {
  id: number;
  kind: SeizedKind;
  /** Antes dos bônus do leilão. */
  value: number;
  /** Título do caso, apelido do Procurado ou nome do chamado. */
  from: string;
}

/** O que está nas prateleiras. Vai para o save. */
export interface SeizureData { items: readonly SeizedItem[]; nextId: number }

export interface SeizureState extends SeizureData {
  /** Guarda um item. Null = prateleiras cheias, e ele se perde. */
  store: (source: SeizureSource, value: number, from: string) => SeizedItem | null;
  /** Vende tudo o que está guardado. */
  auction: () => Result;
  resetSeizures: (data?: SeizureData) => void;
}

/** Quantos itens cabem; 0 sem a sala. */
export const shelfSpace = () => equipmentValue('shelves', 0);

/** Quanto o leilão paga agora e de onde vem, em fração do valor dos itens. */
export function auctionQuote(items: readonly SeizedItem[]) {
  const base = items.reduce((sum, i) => sum + i.value, 0);
  const full = items.length > 0 && items.length >= shelfSpace();
  const bonus = equipmentValue('seal_desk', 0) + equipmentBonus('shelves') + leadBuff('evidence') + (full ? SEIZURE_RULES.fullBonus : 0);
  return { base, full, bonus, total: Math.round(base * (1 + bonus)) };
}

export const useSeizureStore = create<SeizureState>()((set, get) => ({
  items: [],
  nextId: 1,
  store: (source, value, from) => {
    const { items, nextId } = get();
    if (items.length >= shelfSpace()) return null;
    const kinds = SEIZED_KINDS.filter((k) => SEIZED_ITEMS[k].source === source);
    const item: SeizedItem = { id: nextId, kind: kinds[nextId % kinds.length], value, from };
    set({ items: [...items, item], nextId: nextId + 1 });
    return item;
  },
  auction: () => {
    const { items } = get();
    if (!hasRoom('evidence')) return fail('Esta sala não está pronta.');
    if (items.length === 0) return fail('Não há nada para leiloar.');
    const { total } = auctionQuote(items);
    set({ items: [] });
    useGameStore.getState().credit({ money: total });
    useGameStore.getState().tally({ earned: total });
    return OK;
  },
  resetSeizures: (data) => set({ items: data?.items ?? [], nextId: data?.nextId ?? 1 }),
}));

/**
 * Apreensão de um trabalho que pagou `money`. Devolve o item e a frase para o aviso; vazia sem a sala ou sem apreensão.
 * Casos e Procurados sempre trazem algo; `chance` serve para os chamados e só é sorteada com a sala pronta.
 */
export function seize(source: SeizureSource, money: number, from: string, chance: () => boolean = () => true): { item: SeizedItem | null; text: string } {
  if (!hasRoom('evidence') || !chance()) return { item: null, text: '' };
  const item = useSeizureStore.getState().store(source, Math.round(money * SEIZURE_RULES.valueShare), from);
  return { item, text: item ? ` Apreensão guardada: ${SEIZED_ITEMS[item.kind].name}.` : ' As prateleiras de Provas estão cheias, e a apreensão se perdeu.' };
}
