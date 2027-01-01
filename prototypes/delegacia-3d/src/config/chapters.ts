// PROTOTYPE - NOT FOR PRODUCTION
/** A história em capítulos: um por quadrilha. Prender o chefão abre o seguinte. Números: design/balance/ritmo-60-dias.md; do 6 em diante, design/novas-quadrilhas.md. */
import type { CaseTier } from './cases.ts';

export type Chapter = 1 | 2 | 3 | 4 | 5 | 6;

export interface ChapterConfig {
  gang: string;
  /** Tier dos casos novos, e o risco das capturas. */
  tier: CaseTier;
  /** Minutos de cada etapa de caso e de captura, antes dos bônus. */
  stepMinutes: number;
  /** Reputação de um caso, por etapa que ele tem. */
  stepReputation: number;
  /** Dinheiro e XP médios dos casos do capítulo. O dinheiro é só a medida de comparação: um caso na média paga `CASE_RULES.payMinutes`. */
  casePay: { money: number; xp: number };
  /** Força que o trabalho do capítulo pede de cada policial: decide o tempo do que não pode falhar. A dificuldade de um caso antigo cresce junto. */
  officerStrength: number;
  /** O que se sabe da quadrilha enquanto ela é investigada. */
  intro: string;
  /** Contado quando o chefão é preso. */
  fallen: string;
}

export const CHAPTERS: Record<Chapter, ChapterConfig> = {
  1: {
    gang: 'Quadrilha do Asfalto', tier: 1, stepMinutes: 2, stepReputation: 5, casePay: { money: 750, xp: 50 }, officerStrength: 10,
    intro: 'Motos e carros somem do centro toda semana. Alguém compra tudo.',
    fallen: 'As ruas do centro estão mais calmas. No cofre do desmanche havia recibos de quadros famosos.',
  },
  2: {
    gang: 'Quadrilha da Arte', tier: 2, stepMinutes: 10, stepReputation: 9, casePay: { money: 2400, xp: 115 }, officerStrength: 12,
    intro: 'O dinheiro dos carros roubados virava quadros, joias e leilões secretos.',
    fallen: 'As obras voltaram aos museus. Todas iam sair da cidade de navio, na mesma noite.',
  },
  3: {
    gang: 'Quadrilha do Porto', tier: 3, stepMinutes: 25, stepReputation: 13, casePay: { money: 6000, xp: 345 }, officerStrength: 20,
    intro: 'Cargas sem dono passam pelo cais de madrugada, e ninguém diz quem paga por elas.',
    fallen: 'O cais voltou a ter fiscal. As contas do contrabando levam a um banco que não existe.',
  },
  4: {
    gang: 'Quadrilha dos Golpes', tier: 3, stepMinutes: 45, stepReputation: 18, casePay: { money: 9000, xp: 450 }, officerStrength: 30,
    intro: 'Bancos falsos, promessas e caixas vazios. Metade da cidade já perdeu dinheiro.',
    fallen: 'As vítimas estão sendo pagas. Todo o lucro era dividido com uma pessoa só: O Barão.',
  },
  5: {
    gang: 'O Sindicato', tier: 3, stepMinutes: 75, stepReputation: 22, casePay: { money: 12_000, xp: 550 }, officerStrength: 45,
    intro: 'As quatro quadrilhas obedeciam às mesmas pessoas. Falta chegar a quem manda.',
    fallen: 'O Sindicato acabou. Mas, na noite da prisão, meia cidade ficou no escuro, e ninguém sabe por quê.',
  },
  6: {
    gang: 'Quadrilha dos Apagões', tier: 3, stepMinutes: 75, stepReputation: 26, casePay: { money: 15_000, xp: 650 }, officerStrength: 60,
    intro: 'Os bairros se apagam um por vez. Quando a luz volta, as lojas estão vazias.',
    fallen: 'A luz voltou. Os apagões escondiam caminhões que desciam da serra, com papéis carimbados na sua delegacia.',
  },
};
export const CHAPTER_IDS = Object.keys(CHAPTERS).map(Number) as Chapter[];
export const LAST_CHAPTER: Chapter = 6;

/** Ritmo do que chega ao jogador, em minutos. */
export interface Pace {
  /** Entre a chegada de um caso e outro. */
  caseInterval: number;
  /** Entre o fim de um caso e a volta dele, quando não há inéditos. */
  caseRepeat: number;
  /** Sem nada para decidir, até o telefone tocar mais cedo, se houver equipe livre. */
  quiet: number;
}
/** O capítulo 1 corre mais, para prender quem acabou de chegar. Origem: design/balance/ritmo-60-dias.md, seção 14. */
const FIRST_PACE: Pace = { caseInterval: 7, caseRepeat: 30, quiet: 1 };
const PACE: Pace = { caseInterval: 10, caseRepeat: 90, quiet: 2 };
export const paceOf = (chapter: Chapter) => (chapter === 1 ? FIRST_PACE : PACE);
