// PROTOTYPE - NOT FOR PRODUCTION
/** A história em cinco capítulos: um por quadrilha. Prender o chefão abre o seguinte. Números: design/balance/ritmo-60-dias.md. */
import type { CaseTier } from './cases.ts';

export type Chapter = 1 | 2 | 3 | 4 | 5;

export interface ChapterConfig {
  gang: string;
  /** Tier dos casos novos, e o risco das capturas. */
  tier: CaseTier;
  /** Minutos de cada etapa de caso e de captura, antes dos bônus. */
  stepMinutes: number;
  /** Reputação de um caso, por etapa que ele tem. */
  stepReputation: number;
  /** O que se sabe da quadrilha enquanto ela é investigada. */
  intro: string;
  /** Contado quando o chefão é preso. */
  fallen: string;
}

export const CHAPTERS: Record<Chapter, ChapterConfig> = {
  1: {
    gang: 'Quadrilha do Asfalto', tier: 1, stepMinutes: 3, stepReputation: 5,
    intro: 'Motos e carros somem do centro toda semana. Alguém compra tudo.',
    fallen: 'As ruas do centro estão mais calmas. No cofre do desmanche havia recibos de quadros famosos.',
  },
  2: {
    gang: 'Quadrilha da Arte', tier: 2, stepMinutes: 8, stepReputation: 9,
    intro: 'O dinheiro dos carros roubados virava quadros, joias e leilões secretos.',
    fallen: 'As obras voltaram aos museus. Todas iam sair da cidade de navio, na mesma noite.',
  },
  3: {
    gang: 'Quadrilha do Porto', tier: 3, stepMinutes: 15, stepReputation: 13,
    intro: 'Cargas sem dono passam pelo cais de madrugada, e ninguém diz quem paga por elas.',
    fallen: 'O cais voltou a ter fiscal. As contas do contrabando levam a um banco que não existe.',
  },
  4: {
    gang: 'Quadrilha dos Golpes', tier: 3, stepMinutes: 30, stepReputation: 18,
    intro: 'Bancos falsos, promessas e caixas vazios. Metade da cidade já perdeu dinheiro.',
    fallen: 'As vítimas estão sendo pagas. Todo o lucro era dividido com uma pessoa só: O Barão.',
  },
  5: {
    gang: 'O Sindicato', tier: 3, stepMinutes: 45, stepReputation: 22,
    intro: 'As quatro quadrilhas obedeciam às mesmas pessoas. Falta chegar a quem manda.',
    fallen: 'O Sindicato acabou, e a cidade inteira sabe o nome da sua delegacia.',
  },
};
export const CHAPTER_IDS = Object.keys(CHAPTERS).map(Number) as Chapter[];
export const LAST_CHAPTER: Chapter = 5;
