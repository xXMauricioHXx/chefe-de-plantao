// PROTOTYPE - NOT FOR PRODUCTION
import type { Chapter } from './chapters.ts';
import type { SupportRoomId } from './rooms.ts';
import type { EssentialZoneId } from './zones.ts';

export type CaseTier = 1 | 2 | 3;

/** Capítulo da história em que os casos do tier passam a tocar no telefone. */
export const CASE_TIERS: Record<CaseTier, { name: string; chapter: Chapter }> = {
  1: { name: 'Casos simples', chapter: 1 },
  2: { name: 'Casos intermediários', chapter: 2 },
  3: { name: 'Casos complexos', chapter: 3 },
};
const TIERS = Object.keys(CASE_TIERS).map(Number) as CaseTier[];

/** Maior tier que o capítulo libera. */
export const unlockedTier = (chapter: Chapter) => TIERS.findLast((tier) => CASE_TIERS[tier].chapter <= chapter) ?? 1;
/** Tiers que ainda faltam, do mais perto ao mais longe. */
export const lockedTiers = (chapter: Chapter) => TIERS.filter((tier) => CASE_TIERS[tier].chapter > chapter);

export type StepKind = 'investigation' | 'interrogation' | 'operation';

export type ClueKind = 'evidence' | 'testimony' | 'suspect';
export interface Clue { kind: ClueKind; text: string }

/** O tempo de cada etapa é o do capítulo: ver CHAPTERS. */
export interface CaseStep {
  id: string;
  kind: StepKind;
  /** Objetivo mostrado no computador. */
  objective: string;
  officers: number;
  needsVehicle?: boolean;
  requiredRoom?: EssentialZoneId | SupportRoomId;
  /** Força que a equipe precisa ter para uma chance equilibrada. Sem isto, a etapa não falha. */
  difficulty?: number;
  /** Somado à chance de sucesso: vem do jeito de agir que o jogador escolheu. */
  chanceBonus?: number;
  /** O gancho para a etapa seguinte, contado quando esta acaba. Não pode adiantar o final, que muda de uma vez para outra. */
  hook?: string;
  /** Pistas reveladas ao concluir. Só aparecem no computador depois disso. */
  clues: readonly Clue[];
}

export interface CaseConfig {
  id: string;
  /** Capítulo em que o caso passa a chegar. */
  chapter: Chapter;
  tier: CaseTier;
  title: string;
  type: string;
  urgency: 'baixa' | 'média' | 'alta';
  /** Lido no telefone. Não pode adiantar nada que só a investigação descobriria. */
  phoneSummary: string;
  /** Aberta no computador depois de aceitar. */
  description: string;
  /** Minutos para decidir ao telefone; sem isto, espera para sempre. */
  decisionMinutes?: number;
  /** Fichas para cada policial da última etapa. */
  tokens: number;
  /** A reputação depende do capítulo e do número de etapas. */
  reward: { money: number; xp: number };
  steps: readonly CaseStep[];
  /** O que a última etapa revela nas vezes pares, no lugar das pistas dela. */
  otherEnding: readonly Clue[];
}

export { CASES } from './caseList.ts';

/** Como a equipe entra na última etapa, quando ela pode falhar. */
export type Approach = 'calm' | 'bold';
/** `chance` soma à chance de sucesso; `money` multiplica o dinheiro do caso. A reputação é igual nas duas. */
export const APPROACHES: Record<Approach, { name: string; chance: number; money: number }> = {
  calm: { name: 'Ir com calma', chance: 0.1, money: 0.8 },
  bold: { name: 'Agir agora', chance: -0.1, money: 1.2 },
};

export const CASE_RULES = {
  /** Nível de chefe em que o telefone começa a trazer casos. Antes, só chamados. */
  minChiefLevel: 2,
  /** Minutos entre a chegada de um caso e outro. */
  intervalMinutes: 10,
  /** Minutos da renda da delegacia que um caso na média do capítulo paga. */
  payMinutes: 10,
  /** Casos abertos ao mesmo tempo: os que esperam decisão e os aceitos. Cheio, só chega outro quando um deles acaba ou é recusado. */
  maxOpen: 3,
  /** Minutos entre o fim de um caso e a volta dele, quando não há inéditos. */
  repeatMinutes: 90,
  /** Parte das chegadas que traz um caso de capítulo anterior, enquanto houver algum. */
  oldShare: 0.15,
  /** O que cada vez que o caso já foi resolvido soma à dificuldade e ao prêmio, até `maxRound` vezes. O grosso da subida vem do capítulo. */
  repeatDifficulty: 0.05,
  repeatReward: 0.05,
  maxRound: 5,
  /** Chance de um caso resolvido dar 1 pista de Procurado. Se não der, o próximo resolvido dá com certeza. */
  clueChance: 0.5,
  energyCost: 25,
  wearRisk: 0.35,
  /** Chance de cada policial se ferir quando uma etapa falha. */
  injuryChance: 0.5,
  minSuccess: 0.05,
  maxSuccess: 0.95,
  /** Parte das falhas em operação que são críticas (ferimento grave), sem o Arsenal. */
  criticalChance: 0.4,
  /** Com o Laboratório Forense, nas etapas de investigação. */
  labTimeFactor: 0.75,
} as const;
