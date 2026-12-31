// PROTOTYPE - NOT FOR PRODUCTION
import type { Chapter } from './chapters.ts';
import { tidy } from './economy.ts';
import type { SupportRoomId } from './rooms.ts';

/** De 1 a EQUIPMENT_MAX. */
export type EquipmentLevel = number;
export const EQUIPMENT_MAX = 10;
export type EquipmentId =
  | 'coffee' | 'pantry' | 'tables'
  | 'punching_bag' | 'weights' | 'treadmill'
  | 'workbench' | 'ammo_safe' | 'vests' | 'research'
  | 'beds' | 'medicine' | 'diagnosis'
  | 'radio_console' | 'phone_lines' | 'city_map'
  | 'shelves' | 'seal_desk' | 'evidence_locker'
  | 'clue_board' | 'profiles' | 'detective_desks'
  | 'helicopter' | 'spotlight';

export interface EquipmentConfig {
  name: string;
  room: SupportRoomId;
  /** Valor da regra em cada nível, do 1 ao EQUIPMENT_MAX. */
  values: readonly number[];
  /** Preço para chegar a cada nível, a partir do 2. O nível 1 vem com a sala. */
  costs: readonly number[];
  /** Efeito em texto, a partir do valor. */
  effect: (value: number) => string;
  /** O mesmo em forma curta, para comparar níveis: valor e unidade (`1 → 2 leitos`). */
  short: { value: (value: number) => string; unit: string };
  /** Segundo ganho do equipamento: dos níveis em que o número de lugares não muda, ou só dos níveis 8 a 10. `show` escreve o valor; sem ele, é uma porcentagem. */
  bonus?: { values: readonly number[]; effect: string; unit: string; sign: '+' | '-'; show?: (value: number) => string };
  /** O nível deste não passa do nível daquele. */
  cappedBy?: EquipmentId;
  /** Capítulo em que as melhorias dele começam; sem isto, junto com a sala. */
  chapter?: Chapter;
}

const percent = (n: number) => `${(n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const decimal = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const less = (n: number) => percent(1 - n);

/** Valores nos níveis 1, 4, 7 e 10; entre eles, sobe em partes iguais. */
const curve = (...marks: readonly [number, number, number, number]) => Array.from({ length: EQUIPMENT_MAX }, (_, i) => {
  const at = Math.min(2, Math.floor(i / 3));
  return Math.round((marks[at] + ((marks[at + 1] - marks[at]) * (i - at * 3)) / 3) * 10_000) / 10_000 + 0; // `+ 0` troca o -0 do arredondamento por 0
});
/** Lugares: um a mais nos níveis 4 e 7. */
const places = (...[first, second, third]: readonly [number, number, number]) => Array.from({ length: EQUIPMENT_MAX }, (_, i) => (i < 3 ? first : i < 6 ? second : third));
const thirds = (from: number, to: number) => [1, 2, 3].map((n) => Math.round((from + ((to - from) * n) / 3) * 1000) / 1000);
/** Bônus que sobe só nos níveis em que os lugares não sobem: `step` por vez até o nível 7, e em partes iguais até `last` no nível 10. */
const between = (step: number, last: number) => [...[0, 1, 2, 2, 3, 4, 4].map((n) => Math.round(n * step * 1000) / 1000), ...thirds(4 * step, last)];
/** Bônus que só existe nos níveis 8, 9 e 10. */
const topLevels = (last: number) => [0, 0, 0, 0, 0, 0, 0, ...thirds(0, last)];

/** Quanto cada nível custa a mais que o anterior, por sala. Origem: design/balance/ritmo-60-dias.md. */
const FACTOR: Partial<Record<SupportRoomId, number>> = { armory: 1.65, radio_center: 1.57, kitchen: 1.56, evidence: 1.55, detectives: 1.45, gym: 1.44, infirmary: 1.4, helipad: 1.25 };
const prices = (room: SupportRoomId, base: number) => Array.from({ length: EQUIPMENT_MAX - 1 }, (_, i) => tidy(base * FACTOR[room]! ** i));

/** Minutos para chegar a cada nível, a partir do 2. */
const UPGRADE_MINUTES = [0, 0, 5, 15, 30, 60, 120, 180, 240];
export const upgradeMinutes = (level: EquipmentLevel) => UPGRADE_MINUTES[level - 2];

/** Equipamentos das salas operacionais. Valores e preços provisórios. */
export const EQUIPMENT: Record<EquipmentId, EquipmentConfig> = {
  coffee: { name: 'Bancada de café', room: 'kitchen', values: curve(0.95, 0.85, 0.75, 0.6), costs: prices('kitchen', 52_000), effect: (v) => `Tarefas gastam ${less(v)} menos energia`, short: { value: (v) => `-${less(v)}`, unit: 'gasto de energia' } },
  pantry: { name: 'Geladeiras e estoque', room: 'kitchen', values: curve(0.05, 0.1, 0.15, 0.3), costs: prices('kitchen', 44_000), effect: (v) => `Primeira tarefa após a pausa ${percent(v)} mais rápida`, short: { value: (v) => `+${percent(v)}`, unit: 'rapidez após a pausa' } },
  tables: { name: 'Mesas e cadeiras', room: 'kitchen', values: places(2, 3, 4), costs: prices('kitchen', 68_000), effect: (v) => `${v} descansam ao mesmo tempo`, short: { value: String, unit: 'cadeiras' }, bonus: { values: between(0.03, 0.35), effect: 'de pausa', unit: 'tempo de pausa', sign: '-' } },

  punching_bag: { name: 'Sacos de pancada', room: 'gym', values: curve(1, 1.5, 2, 3), costs: prices('gym', 100_000), effect: (v) => `+${decimal(v)} de força por sessão`, short: { value: (v) => `+${decimal(v)}`, unit: 'força por sessão' }, bonus: { values: topLevels(3), effect: 'no limite de treino de cada policial', unit: 'no limite', sign: '+', show: decimal } },
  weights: { name: 'Estação de musculação', room: 'gym', values: curve(3, 2, 1, 0.5), costs: prices('gym', 110_000), effect: (v) => `Sessão de ${Math.round(v * 60)} s`, short: { value: (v) => `${Math.round(v * 60)} s`, unit: 'por sessão' } },
  treadmill: { name: 'Esteiras', room: 'gym', values: curve(0.05, 0.1, 0.15, 0.25), costs: prices('gym', 88_000), effect: (v) => `Operações ${percent(v)} mais rápidas`, short: { value: (v) => `+${percent(v)}`, unit: 'rapidez nas operações' } },

  // Para em 22,5%: com 25%, O Barão cairia ainda mais cedo na simulação.
  workbench: { name: 'Bancada do armeiro', room: 'armory', values: curve(0.1, 0.14, 0.18, 0.225), costs: prices('armory', 30_000), effect: (v) => `+${percent(v)} de chance nas operações`, short: { value: (v) => `+${percent(v)}`, unit: 'chance de sucesso' }, cappedBy: 'research' },
  vests: { name: 'Armário de coletes', room: 'armory', values: curve(0.5, 0.4, 0.3, 0.1), costs: prices('armory', 30_000), effect: (v) => `${less(v)} menos chance de ferimento em uma falha`, short: { value: (v) => `-${less(v)}`, unit: 'risco de ferimento' }, cappedBy: 'research' },
  ammo_safe: { name: 'Cofres de munição', room: 'armory', values: curve(0.3, 0.2, 0.1, 0), costs: prices('armory', 25_000), effect: (v) => (v > 0 ? `${percent(v)} das falhas são críticas` : 'Nenhuma falha é crítica'), short: { value: percent, unit: 'falhas críticas' } },
  research: { name: 'Pesquisa de equipamentos', room: 'armory', values: Array.from({ length: EQUIPMENT_MAX }, (_, i) => i + 1), costs: prices('armory', 38_000), effect: (v) => `Libera armas e coletes até o nível ${v}`, short: { value: (v) => `Nív. ${v}`, unit: 'liberado' } },

  beds: { name: 'Leitos médicos', room: 'infirmary', values: places(1, 2, 3), costs: prices('infirmary', 160_000), effect: (v) => `${v} ${v === 1 ? 'policial tratado' : 'policiais tratados'} por vez`, short: { value: String, unit: 'leitos' }, bonus: { values: between(0.03, 0.35), effect: 'de tempo no leito', unit: 'tempo no leito', sign: '-' } },
  medicine: { name: 'Armário de medicamentos', room: 'infirmary', values: curve(0.6, 0.5, 0.4, 0.25), costs: prices('infirmary', 130_000), effect: (v) => `No leito, recuperação ${less(v)} mais curta`, short: { value: (v) => `-${less(v)}`, unit: 'tempo' } },
  diagnosis: { name: 'Equipamento de diagnóstico', room: 'infirmary', values: curve(0.9, 0.8, 0.7, 0.55), costs: prices('infirmary', 100_000), effect: (v) => `Ferimento leve: mais ${less(v)} de redução`, short: { value: (v) => `+${less(v)}`, unit: 'leves' } },

  // Para em 82%: com o melhor chefe de setor (+20,8%), ainda rende menos que despachar. Do nível 8 em diante, o ganho maior é de quem despacha.
  radio_console: { name: 'Console de rádio', room: 'radio_center', values: curve(0.5, 0.65, 0.8, 0.82), costs: prices('radio_center', 64_000), effect: (v) => `O atendente rende ${percent(v)} do prêmio do chamado`, short: { value: percent, unit: 'do prêmio' }, bonus: { values: topLevels(0.15), effect: 'de dinheiro nos chamados que você despacha', unit: 'ao despachar', sign: '+' } },
  phone_lines: { name: 'Linhas telefônicas', room: 'radio_center', values: curve(0.1, 0.15, 0.2, 0.35), costs: prices('radio_center', 48_000), effect: (v) => `Os chamados chegam ${percent(v)} mais rápido`, short: { value: (v) => `-${percent(v)}`, unit: 'espera por chamado' } },
  city_map: { name: 'Mapa da cidade', room: 'radio_center', values: curve(0.05, 0.1, 0.15, 0.3), costs: prices('radio_center', 48_000), effect: (v) => `Equipes despachadas voltam ${percent(v)} mais cedo`, short: { value: (v) => `-${percent(v)}`, unit: 'tempo do chamado' } },

  shelves: { name: 'Prateleiras', room: 'evidence', values: places(6, 9, 12), costs: prices('evidence', 48_000), effect: (v) => `Cabem ${v} apreensões`, short: { value: String, unit: 'lugares' }, bonus: { values: between(0.01, 0.15), effect: 'no leilão', unit: 'no leilão', sign: '+' } },
  seal_desk: { name: 'Mesa de lacres', room: 'evidence', values: curve(0.1, 0.2, 0.3, 0.5), costs: prices('evidence', 60_000), effect: (v) => `O leilão paga ${percent(v)} a mais`, short: { value: (v) => `+${percent(v)}`, unit: 'no leilão' } },
  evidence_locker: { name: 'Cofre de provas', room: 'evidence', values: curve(0.03, 0.05, 0.08, 0.13), costs: prices('evidence', 64_000), effect: (v) => `+${percent(v)} de chance nas etapas dos casos`, short: { value: (v) => `+${percent(v)}`, unit: 'chance nos casos' } },

  clue_board: { name: 'Quadro de pistas', room: 'detectives', values: curve(0.6, 0.7, 0.8, 0.9), costs: prices('detectives', 120_000), effect: (v) => `${percent(v)} de chance de um caso dar pista de Procurado`, short: { value: percent, unit: 'chance de pista' } },
  profiles: { name: 'Fichas de suspeitos', room: 'detectives', values: curve(0.05, 0.08, 0.12, 0.18), costs: prices('detectives', 76_000), effect: (v) => `+${percent(v)} de chance nos interrogatórios`, short: { value: (v) => `+${percent(v)}`, unit: 'chance ao interrogar' } },
  detective_desks: { name: 'Mesas de detetive', room: 'detectives', values: curve(0.1, 0.15, 0.2, 0.33), costs: prices('detectives', 96_000), effect: (v) => `Investigações ${percent(v)} mais rápidas`, short: { value: (v) => `-${percent(v)}`, unit: 'tempo de investigação' } },

  // Só para o fim da história: há dinheiro sobrando e nada mais para comprar. Uma linha nova por capítulo. Origem: design/novas-quadrilhas.md
  helicopter: { name: 'Helicóptero', room: 'helipad', values: curve(0.05, 0.12, 0.2, 0.3), costs: prices('helipad', 19_000_000), effect: (v) => `Capturas de Procurados ${percent(v)} mais rápidas`, short: { value: (v) => `-${percent(v)}`, unit: 'tempo das capturas' } },
  spotlight: { name: 'Holofote', room: 'helipad', values: curve(0, 0.25, 0.5, 0.75), costs: prices('helipad', 21_000_000), effect: (v) => (v > 0 ? `Se um Procurado escapa, cada pista tem ${percent(v)} de chance de não se perder` : 'Ainda desligado'), short: { value: percent, unit: 'pistas salvas na fuga' }, chapter: 6 },
};

export const EQUIPMENT_IDS = Object.keys(EQUIPMENT) as EquipmentId[];
/** O capítulo já libera as melhorias dele? */
export const equipmentOpen = (id: EquipmentId, chapter: Chapter) => (EQUIPMENT[id].chapter ?? 1) <= chapter;
export const equipmentIn = (room: SupportRoomId) => EQUIPMENT_IDS.filter((id) => EQUIPMENT[id].room === room);

const bonusText = ({ sign, show = percent }: NonNullable<EquipmentConfig['bonus']>, value: number) => `${sign}${show(value)}`;

/** O que o equipamento faz no nível dado, em uma frase. */
export function levelEffect(id: EquipmentId, level: EquipmentLevel) {
  const { values, effect, bonus } = EQUIPMENT[id];
  const extra = bonus?.values[level - 1];
  return effect(values[level - 1]) + (bonus && extra ? `; ${bonusText(bonus, extra)} ${bonus.effect}` : '');
}

/** O que muda até o próximo nível, em poucas palavras; sem próximo, o que ele faz hoje. */
export function stepEffect(id: EquipmentId, level: EquipmentLevel, next?: EquipmentLevel) {
  const { values, short, bonus } = EQUIPMENT[id];
  if (bonus && next && values[level - 1] === values[next - 1]) {
    const show = (at: EquipmentLevel) => bonusText(bonus, bonus.values[at - 1]);
    return `${show(level)} → ${show(next)} ${bonus.unit}`;
  }
  // Os lugares já dizem tudo; o ganho dos níveis 8 a 10 é regra à parte e vem junto.
  const extra = bonus && bonus.values[2] === 0 ? bonus.values[(next ?? level) - 1] : 0;
  return `${short.value(values[level - 1])}${next ? ` → ${short.value(values[next - 1])}` : ''} ${short.unit}${bonus && extra ? ` e ${bonusText(bonus, extra)} ${bonus.unit}` : ''}`;
}
