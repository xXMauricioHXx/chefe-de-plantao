// PROTOTYPE - NOT FOR PRODUCTION
/** Missões do dia: três tarefas curtas que mudam à meia-noite do aparelho. Não dão gemas nem reputação. */

/** Uma tarefa de cada grupo por dia, nesta ordem. */
export const DAILY_GROUPS = ['station', 'street', 'investigation'] as const;
export type DailyGroup = (typeof DAILY_GROUPS)[number];

export const DAILY_TASKS = {
  serve: { group: 'station', title: 'Atender 40 civis', target: 40 },
  detainees: { group: 'station', title: 'Processar 15 detentos', target: 15 },
  calls: { group: 'street', title: 'Concluir 5 chamados', target: 5 },
  patrols: { group: 'street', title: 'Finalizar 3 patrulhas', target: 3 },
  reputation: { group: 'street', title: 'Ganhar 40 de reputação', target: 40 },
  cases: { group: 'investigation', title: 'Resolver 2 casos', target: 2 },
  steps: { group: 'investigation', title: 'Concluir 3 etapas de casos', target: 3 },
  // Só há escolha nos casos do capítulo 2 em diante.
  calm: { group: 'investigation', title: 'Resolver 1 caso indo com calma', target: 1, chapter: 2 },
  bold: { group: 'investigation', title: 'Resolver 1 caso agindo agora', target: 1, chapter: 2 },
} as const satisfies Record<string, { group: DailyGroup; title: string; target: number; chapter?: number }>;
export type DailyKind = keyof typeof DAILY_TASKS;
export const DAILY_KINDS = Object.keys(DAILY_TASKS) as DailyKind[];

export const DAILY_RULES = {
  /** Nível do chefe em que elas aparecem: o mesmo dos casos. */
  minChiefLevel: 2,
  /** Prêmio de cada tarefa e o de completar as três, em minutos da renda da delegacia. */
  taskMinutes: 3,
  dayMinutes: 6,
  /** Fichas coringa por completar as três. */
  dayWildcards: 2,
  /** Dias completos na semana, de segunda a domingo e sem precisar ser seguidos, e o prêmio deles. */
  weekDays: 5,
  weekWildcards: 5,
} as const;
