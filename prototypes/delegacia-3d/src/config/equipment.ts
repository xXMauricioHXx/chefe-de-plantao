// PROTOTYPE - NOT FOR PRODUCTION
import type { SupportRoomId } from './rooms.ts';

export type EquipmentLevel = 1 | 2 | 3;
export type EquipmentId =
  | 'coffee' | 'pantry' | 'tables'
  | 'punching_bag' | 'weights' | 'treadmill'
  | 'workbench' | 'ammo_safe' | 'vests' | 'research'
  | 'beds' | 'medicine' | 'diagnosis'
  | 'radio_console' | 'phone_lines' | 'city_map'
  | 'shelves' | 'seal_desk' | 'evidence_locker'
  | 'clue_board' | 'profiles' | 'detective_desks';

export interface EquipmentConfig {
  name: string;
  room: SupportRoomId;
  /** Valor da regra nos níveis 1, 2 e 3. */
  values: readonly [number, number, number];
  /** Preço para chegar aos níveis 2 e 3. O nível 1 vem com a sala. */
  costs: readonly [number, number];
  /** Efeito em texto, a partir do valor. */
  effect: (value: number) => string;
  /** O mesmo em forma curta, para comparar níveis: valor e unidade (`1 → 2 leitos`). */
  short: { value: (value: number) => string; unit: string };
  /** O nível deste não passa do nível daquele. */
  cappedBy?: EquipmentId;
}

const percent = (n: number) => `${Math.round(n * 100)}%`;
const less = (n: number) => percent(1 - n);

/** Equipamentos das salas operacionais. Valores e preços provisórios. */
export const EQUIPMENT: Record<EquipmentId, EquipmentConfig> = {
  coffee: { name: 'Bancada de café', room: 'kitchen', values: [0.95, 0.85, 0.75], costs: [600, 1800], effect: (v) => `Tarefas gastam ${less(v)} menos energia`, short: { value: (v) => `-${less(v)}`, unit: 'gasto de energia' } },
  pantry: { name: 'Geladeiras e estoque', room: 'kitchen', values: [0.05, 0.1, 0.15], costs: [500, 1500], effect: (v) => `Primeira tarefa após a pausa ${percent(v)} mais rápida`, short: { value: (v) => `+${percent(v)}`, unit: 'rapidez após a pausa' } },
  tables: { name: 'Mesas e cadeiras', room: 'kitchen', values: [2, 3, 4], costs: [800, 2400], effect: (v) => `${v} descansam ao mesmo tempo`, short: { value: String, unit: 'cadeiras' } },

  punching_bag: { name: 'Sacos de pancada', room: 'gym', values: [1, 1.5, 2], costs: [900, 2700], effect: (v) => `+${v.toLocaleString('pt-BR')} de força por sessão`, short: { value: (v) => `+${v.toLocaleString('pt-BR')}`, unit: 'força por sessão' } },
  weights: { name: 'Estação de musculação', room: 'gym', values: [3, 2, 1], costs: [1000, 3000], effect: (v) => `Sessão de ${v * 60} s`, short: { value: String, unit: 'min por sessão' } },
  treadmill: { name: 'Esteiras', room: 'gym', values: [0.05, 0.1, 0.15], costs: [800, 2400], effect: (v) => `Operações ${percent(v)} mais rápidas`, short: { value: (v) => `+${percent(v)}`, unit: 'rapidez nas operações' } },

  workbench: { name: 'Bancada do armeiro', room: 'armory', values: [0.1, 0.14, 0.18], costs: [1200, 3600], effect: (v) => `+${percent(v)} de chance nas operações`, short: { value: (v) => `+${percent(v)}`, unit: 'chance de sucesso' }, cappedBy: 'research' },
  vests: { name: 'Armário de coletes', room: 'armory', values: [0.5, 0.4, 0.3], costs: [1200, 3600], effect: (v) => `${less(v)} menos chance de ferimento em uma falha`, short: { value: (v) => `-${less(v)}`, unit: 'risco de ferimento' }, cappedBy: 'research' },
  ammo_safe: { name: 'Cofres de munição', room: 'armory', values: [0.3, 0.2, 0.1], costs: [1000, 3000], effect: (v) => `${percent(v)} das falhas são críticas`, short: { value: percent, unit: 'falhas críticas' } },
  research: { name: 'Pesquisa de equipamentos', room: 'armory', values: [1, 2, 3], costs: [1500, 4500], effect: (v) => `Libera armas e coletes até o nível ${v}`, short: { value: (v) => `Nív. ${v}`, unit: 'liberado' } },

  beds: { name: 'Leitos médicos', room: 'infirmary', values: [1, 2, 3], costs: [1200, 3600], effect: (v) => `${v} ${v === 1 ? 'policial tratado' : 'policiais tratados'} por vez`, short: { value: String, unit: 'leitos' } },
  medicine: { name: 'Armário de medicamentos', room: 'infirmary', values: [0.6, 0.5, 0.4], costs: [1000, 3000], effect: (v) => `No leito, recuperação ${less(v)} mais curta`, short: { value: (v) => `-${less(v)}`, unit: 'tempo' } },
  diagnosis: { name: 'Equipamento de diagnóstico', room: 'infirmary', values: [0.9, 0.8, 0.7], costs: [800, 2400], effect: (v) => `Ferimento leve: mais ${less(v)} de redução`, short: { value: (v) => `+${less(v)}`, unit: 'leves' } },

  radio_console: { name: 'Console de rádio', room: 'radio_center', values: [0.5, 0.65, 0.8], costs: [4000, 12_000], effect: (v) => `O atendente rende ${percent(v)} do prêmio do chamado`, short: { value: percent, unit: 'do prêmio' } },
  phone_lines: { name: 'Linhas telefônicas', room: 'radio_center', values: [0.1, 0.15, 0.2], costs: [3000, 9000], effect: (v) => `Os chamados chegam ${percent(v)} mais rápido`, short: { value: (v) => `-${percent(v)}`, unit: 'espera por chamado' } },
  city_map: { name: 'Mapa da cidade', room: 'radio_center', values: [0.05, 0.1, 0.15], costs: [3000, 9000], effect: (v) => `Equipes despachadas voltam ${percent(v)} mais cedo`, short: { value: (v) => `-${percent(v)}`, unit: 'tempo do chamado' } },

  shelves: { name: 'Prateleiras', room: 'evidence', values: [6, 9, 12], costs: [6000, 18_000], effect: (v) => `Cabem ${v} apreensões`, short: { value: String, unit: 'lugares' } },
  seal_desk: { name: 'Mesa de lacres', room: 'evidence', values: [0.1, 0.2, 0.3], costs: [7000, 21_000], effect: (v) => `O leilão paga ${percent(v)} a mais`, short: { value: (v) => `+${percent(v)}`, unit: 'no leilão' } },
  evidence_locker: { name: 'Cofre de provas', room: 'evidence', values: [0.03, 0.05, 0.08], costs: [8000, 24_000], effect: (v) => `+${percent(v)} de chance nas etapas dos casos`, short: { value: (v) => `+${percent(v)}`, unit: 'chance nos casos' } },

  clue_board: { name: 'Quadro de pistas', room: 'detectives', values: [0.6, 0.7, 0.8], costs: [15_000, 45_000], effect: (v) => `${percent(v)} de chance de um caso dar pista de Procurado`, short: { value: percent, unit: 'chance de pista' } },
  profiles: { name: 'Fichas de suspeitos', room: 'detectives', values: [0.05, 0.08, 0.12], costs: [10_000, 30_000], effect: (v) => `+${percent(v)} de chance nos interrogatórios`, short: { value: (v) => `+${percent(v)}`, unit: 'chance ao interrogar' } },
  detective_desks: { name: 'Mesas de detetive', room: 'detectives', values: [0.1, 0.15, 0.2], costs: [12_000, 36_000], effect: (v) => `Investigações ${percent(v)} mais rápidas`, short: { value: (v) => `-${percent(v)}`, unit: 'tempo de investigação' } },
};

export const EQUIPMENT_IDS = Object.keys(EQUIPMENT) as EquipmentId[];
export const equipmentIn = (room: SupportRoomId) => EQUIPMENT_IDS.filter((id) => EQUIPMENT[id].room === room);
