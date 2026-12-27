// PROTOTYPE - NOT FOR PRODUCTION
import { CASE_TIERS, type CaseTier } from './cases.ts';

export interface WantedReward {
  money: number;
  reputation: number;
  /** Quase nunca: gemas são a moeda comprada com dinheiro real. Ver WANTED_GEM_BUDGET. */
  gems?: number;
  /** Fichas coringa. */
  wildcards?: number;
}

/** O que muda de um tier para outro. A reputação é a mesma que libera os casos. */
export const WANTED_TIERS: Record<CaseTier, {
  minReputation: number;
  /** Pistas até a operação ficar pronta. */
  clues: number;
  risk: string;
  officers: { min: number; max: number };
  minutes: number;
  /** Chance de cada policial se ferir quando a operação falha, antes dos coletes. */
  injuryChance: number;
  advice?: string;
}> = {
  1: { minReputation: CASE_TIERS[1].minReputation, clues: 3, risk: 'Risco médio', officers: { min: 1, max: 2 }, minutes: 4, injuryChance: 0.3 },
  2: { minReputation: CASE_TIERS[2].minReputation, clues: 4, risk: 'Risco alto', officers: { min: 2, max: 3 }, minutes: 6, injuryChance: 0.45 },
  3: { minReputation: CASE_TIERS[3].minReputation, clues: 5, risk: 'Perigoso', officers: { min: 2, max: 4 }, minutes: 8, injuryChance: 0.6, advice: 'Recomendado: viatura tática e uma equipe forte.' },
};

export interface WantedConfig {
  id: string;
  name: string;
  alias: string;
  tier: CaseTier;
  /** Retrato provisório. */
  avatar: string;
  crime: string;
  /** Força da equipe que dá 50% de chance, sem bônus. */
  difficulty: number;
  /** Fichas para cada policial da captura. */
  tokens: number;
  reward: WantedReward;
}

/** Máximo de gemas que todas as capturas juntas podem dar. Cada procurado só é capturado uma vez. */
export const WANTED_GEM_BUDGET = 15;

const wanted = (id: string, name: string, alias: string, tier: CaseTier, avatar: string, crime: string, difficulty: number, tokens: number, reward: WantedReward): WantedConfig =>
  ({ id, name, alias, tier, avatar, crime, difficulty, tokens, reward });

/** Doze procurados, quatro por tier. As pistas vão para o primeiro da lista que ainda precisa delas. */
export const WANTED: readonly WantedConfig[] = [
  wanted('nico_dedos', 'Nico Farias', 'Dedos Leves', 1, '🧢', 'Furta carteiras no metrô.', 14, 4, { money: 2500, reputation: 20 }),
  wanted('duda_spray', 'Duda Rangel', 'Fumaça', 1, '🧣', 'Arromba lojas durante a madrugada.', 17, 4, { money: 3000, reputation: 22 }),
  wanted('tito_moto', 'Tito Paiva', 'Duas Rodas', 1, '🪖', 'Rouba celulares de moto.', 20, 5, { money: 3500, reputation: 25 }),
  wanted('lola_cartas', 'Lola Vidigal', 'Carta Marcada', 1, '👒', 'Aplica golpes em turistas.', 23, 5, { money: 4000, reputation: 28 }),

  wanted('bruno_chave', 'Bruno Sá', 'Chave Mestra', 2, '🕶️', 'Lidera roubos de carros no centro.', 30, 7, { money: 8000, reputation: 45, wildcards: 1 }),
  wanted('neide_cofre', 'Neide Lago', 'Cofre', 2, '👓', 'Abriu três cofres de joalherias.', 34, 7, { money: 9500, reputation: 50, wildcards: 1 }),
  wanted('rui_faisca', 'Rui Mattos', 'Faísca', 2, '🥽', 'Explode caixas eletrônicos.', 38, 8, { money: 11_000, reputation: 55, wildcards: 2 }),
  wanted('gil_sombra', 'Gil Peçanha', 'Sombra', 2, '🎭', 'Fugiu de duas prisões.', 42, 8, { money: 13_000, reputation: 60, wildcards: 2 }),

  wanted('madame_x', 'Helena Prates', 'Madame X', 3, '👑', 'Comanda a venda de arte roubada.', 60, 12, { money: 22_000, reputation: 100, gems: 3, wildcards: 4 }),
  wanted('capitao_mare', 'Otto Bastos', 'Capitão Maré', 3, '⚓', 'Controla o contrabando do porto.', 72, 12, { money: 27_000, reputation: 115, gems: 3, wildcards: 5 }),
  wanted('doutor_zero', 'Igor Lemos', 'Doutor Zero', 3, '🧪', 'Desviou milhões de bancos.', 86, 15, { money: 33_000, reputation: 130, gems: 4, wildcards: 6 }),
  wanted('o_barao', 'Augusto Leal', 'O Barão', 3, '🎩', 'Chefia o crime organizado da cidade.', 105, 15, { money: 45_000, reputation: 160, gems: 5, wildcards: 8 }),
];

export const WANTED_RULES = {
  energyCost: 25,
  /** Risco de a viatura ir para a oficina, antes da resistência dela. */
  wearRisk: { success: 0.25, failure: 0.6 },
  /** Sexto Sentido, em capturas de Tier 3. */
  senseBonus: 0.05,
  /** Cor do procurado na cena, para se destacar dos outros detentos. */
  detaineeColor: '#b3261e',
} as const;
