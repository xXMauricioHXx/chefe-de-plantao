// PROTOTYPE - NOT FOR PRODUCTION
/** Quem serve para cada tarefa, e o que acontece com quem está fora da área dele. */
import type { CaseTier, StepKind } from './cases.ts';
import type { Profession } from './staff.ts';

/** `danger_call` = chamado perigoso; `call` = chamado comum; `community` = apoio comunitário. */
export type TaskKind = StepKind | 'patrol' | 'danger_call' | 'call' | 'community';
/** `ok` = nem ganha nem perde. */
export type Fit = 'ideal' | 'ok' | 'wrong';

interface TaskConfig {
  name: string;
  ideal: readonly Profession[];
  ok?: readonly Profession[];
  /** O que o cartão avisa de quem está fora da área. */
  warning: string;
  /** Chance de cada um se ferir mesmo quando dá certo. Sem isto, a tarefa é segura. */
  injury?: { ideal: number; wrong: number };
}

/** Provisório. */
export const TASKS: Record<TaskKind, TaskConfig> = {
  investigation: { name: 'Investigação', ideal: ['investigation'], warning: 'Lento' },
  interrogation: { name: 'Interrogatório', ideal: ['investigation'], warning: 'Risco', injury: { ideal: 0.05, wrong: 0.2 } },
  operation: { name: 'Operação', ideal: ['tactical', 'patrol'], warning: 'Risco', injury: { ideal: 0.25, wrong: 0.5 } },
  patrol: { name: 'Patrulha', ideal: ['patrol', 'tactical'], warning: 'Risco', injury: { ideal: 0.12, wrong: 0.28 } },
  danger_call: { name: 'Chamado perigoso', ideal: ['patrol', 'tactical'], warning: 'Risco', injury: { ideal: 0.2, wrong: 0.4 } },
  call: { name: 'Chamado', ideal: ['patrol', 'tactical'], warning: 'Rende menos' },
  community: { name: 'Apoio comunitário', ideal: ['support'], ok: ['patrol'], warning: 'Rende menos' },
};
export const TASK_KINDS = Object.keys(TASKS) as TaskKind[];

export const fitOf = (profession: Profession, task: TaskKind): Fit =>
  TASKS[task].ideal.includes(profession) ? 'ideal' : TASKS[task].ok?.includes(profession) ? 'ok' : 'wrong';

/** Quantas equipes prontas cada chamado ou etapa de caso oferece. */
export const TEAM_SUGGESTIONS = 3;

export const FIT_RULES = {
  /** Multiplica a força de cada um na tarefa: muda o tempo de todas e a chance das que podem falhar. */
  strength: { ideal: 1.25, ok: 1, wrong: 0.6 },
  /** O tempo cai na proporção da força: com o dobro do pedido, metade. Entre estes limites do tempo normal. */
  teamTime: { min: 0.5, max: 1.5 },
  /** Multiplica a recompensa de patrulhas e chamados. */
  reward: { ideal: 1, ok: 1, wrong: 0.75 },
  /** No apoio comunitário, quem é da área rende mais. */
  communityReward: { ideal: 1.25, ok: 1, wrong: 0.75 },
  /** Nas operações, o risco cresce com o tier. */
  tierRisk: { 1: 1, 2: 1, 3: 1.6 } satisfies Record<CaseTier, number>,
  /** Quem está fora da área se fere mais ainda quando a operação falha. */
  wrongOnFailure: 0.25,
  maxRisk: 0.9,
  /** Até esta força o risco é cheio; acima, cai na mesma proporção, até `minToughness`. */
  toughFrom: 15,
  minToughness: 0.7,
  /** Patrulhas e chamados só ferem a partir deste nível do chefe: com quatro policiais, um ferido para o jogo. */
  safeUntilChief: 2,
} as const;
