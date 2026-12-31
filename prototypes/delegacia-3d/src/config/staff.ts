// PROTOTYPE - NOT FOR PRODUCTION
import type { Chapter } from './chapters.ts';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type StaffStatus = 'idle' | 'patrolling' | 'on_call' | 'in_operation' | 'resting' | 'training' | 'injured' | 'assigned_lead';
export type Stars = 1 | 2 | 3 | 4 | 5;
export type StaffRole = 'patrol' | 'administrative' | 'investigator' | 'field_specialist' | 'commander' | 'forensic_expert' | 'hero';

/** Profissão: agrupa as funções no filtro da equipe. */
export type Profession = 'patrol' | 'investigation' | 'tactical' | 'support';
export const PROFESSION: Record<StaffRole, Profession> = {
  patrol: 'patrol', investigator: 'investigation', forensic_expert: 'investigation',
  field_specialist: 'tactical', commander: 'tactical', hero: 'tactical', administrative: 'support',
};

export const RARITIES: Record<Rarity, {
  name: string; color: string; multiplier: number; maxTrainedStrength: number;
  /** Parte da energia que uma tarefa gasta: quanto menor, mais tempo até precisar descansar. */
  energyUse: number;
}> = {
  common: { name: 'Comum', color: '#8fa58c', multiplier: 1, maxTrainedStrength: 5, energyUse: 1 },
  rare: { name: 'Raro', color: '#3b82f6', multiplier: 1.5, maxTrainedStrength: 8, energyUse: 0.9 },
  epic: { name: 'Épico', color: '#a855f7', multiplier: 2.2, maxTrainedStrength: 12, energyUse: 0.8 },
  legendary: { name: 'Lendário', color: '#eab308', multiplier: 3.5, maxTrainedStrength: 20, energyUse: 0.7 },
};

/**
 * Contratação: nível do chefe que libera a raridade e preço por ponto de força base. Provisório, os GDDs não definem.
 * Só dinheiro: gemas não contratam.
 */
export const HIRING: Record<Rarity, { chiefLevel: number; pricePerStrength: number }> = {
  common: { chiefLevel: 1, pricePerStrength: 600 },
  rare: { chiefLevel: 3, pricePerStrength: 16_000 },
  epic: { chiefLevel: 10, pricePerStrength: 53_000 },
  legendary: { chiefLevel: 14, pricePerStrength: 150_000 },
};

/** O que cada passiva altera. `value` é uma fração: 0,15 = 15%. */
export type PassiveEffect =
  | 'salary_discount' | 'training_bonus' | 'recovery_discount'
  | 'high_tier_success' | 'team_strength' | 'interrogation_discount'
  | 'extra_clue' | 'injury_immunity';

export interface PassiveConfig { name: string; description: string; tier: 'minor' | 'strong' | 'unique'; effect: PassiveEffect; value: number }

export const PASSIVES = {
  economist: { name: 'Economista', description: 'Reduz o próprio salário em 15%.', tier: 'minor', effect: 'salary_discount', value: 0.15 },
  athletic: { name: 'Atlético', description: 'Ganha 10% a mais de força ao treinar na Academia.', tier: 'minor', effect: 'training_bonus', value: 0.1 },
  resilient: { name: 'Resiliente', description: 'Fica 10% menos tempo na Enfermaria.', tier: 'minor', effect: 'recovery_discount', value: 0.1 },
  field_strategist: { name: 'Estrategista de Campo', description: '+10% de chance de sucesso em missões de Tier 2 e 3.', tier: 'strong', effect: 'high_tier_success', value: 0.1 },
  unit_leader: { name: 'Líder de Unidade', description: 'Os outros policiais da missão ganham 5% de força.', tier: 'strong', effect: 'team_strength', value: 0.05 },
  negotiator: { name: 'Negociador', description: 'Interrogatórios 20% mais rápidos.', tier: 'strong', effect: 'interrogation_discount', value: 0.2 },
  sixth_sense: { name: 'Sexto Sentido', description: 'Em Tier 3, revela na hora 1 pista da investigação e dá +5% de chance em capturas.', tier: 'unique', effect: 'extra_clue', value: 1 },
  unbeatable: { name: 'Imbatível', description: '20% de chance de não se ferir quando a missão falha.', tier: 'unique', effect: 'injury_immunity', value: 0.2 },
} as const satisfies Record<string, PassiveConfig>;
export type PassiveId = keyof typeof PASSIVES;

export interface StaffConfig {
  id: string;
  name: string;
  rarity: Rarity;
  role: StaffRole;
  /** Antes do multiplicador da raridade. */
  baseStrength: number;
  /** Dinheiro por dia, antes do multiplicador da raridade. Ainda não é cobrado. */
  baseSalary: number;
  passives: readonly PassiveId[];
  /** Já faz parte da equipe no início do jogo. */
  starter?: boolean;
  /** Preço próprio; sem ele, vale o da raridade. */
  price?: number;
  /** Capítulo em que aparece nos Classificados; sem ele, desde o início. */
  chapter?: Chapter;
}

const person = (id: string, name: string, rarity: Rarity, role: StaffRole, baseStrength: number, baseSalary: number, passives: PassiveId[] = [], starter = false): StaffConfig =>
  ({ id, name, rarity, role, baseStrength, baseSalary, passives, starter });

/** Os 26 funcionários do MVP e, no fim, um lendário por quadrilha depois do Barão. Nomes, força e salário são provisórios. */
export const STAFF: readonly StaffConfig[] = [
  person('ana_prado', 'Ana Prado', 'common', 'patrol', 10, 100, [], true),
  person('beto_lima', 'Beto Lima', 'common', 'patrol', 11, 105, [], true),
  person('carla_nunes', 'Carla Nunes', 'common', 'patrol', 9, 95, [], true),
  person('davi_rocha', 'Davi Rocha', 'common', 'patrol', 12, 110, [], true),
  person('elisa_moura', 'Elisa Moura', 'common', 'patrol', 10, 100),
  person('fabio_teles', 'Fábio Teles', 'common', 'patrol', 11, 105),
  person('gina_porto', 'Gina Porto', 'common', 'patrol', 12, 110),
  person('hugo_sales', 'Hugo Sales', 'common', 'administrative', 7, 85),
  person('iris_campos', 'Íris Campos', 'common', 'administrative', 7, 85),
  person('joel_viana', 'Joel Viana', 'common', 'administrative', 8, 90),

  person('karen_dutra', 'Karen Dutra', 'rare', 'investigator', 9, 110, ['economist']),
  person('leo_barreto', 'Léo Barreto', 'rare', 'investigator', 10, 115, ['resilient']),
  person('marta_fontes', 'Marta Fontes', 'rare', 'investigator', 10, 115, ['economist']),
  person('nilo_serra', 'Nilo Serra', 'rare', 'investigator', 9, 110, ['athletic']),
  person('olga_reis', 'Olga Reis', 'rare', 'field_specialist', 12, 120, ['athletic']),
  person('paulo_brandt', 'Paulo Brandt', 'rare', 'field_specialist', 12, 120, ['resilient']),
  person('quesia_lobo', 'Quésia Lobo', 'rare', 'field_specialist', 11, 115, ['athletic']),
  person('raul_amaro', 'Raul Amaro', 'rare', 'field_specialist', 11, 115, ['resilient']),

  person('silvia_torres', 'Sílvia Torres', 'epic', 'commander', 12, 130, ['field_strategist']),
  person('tomas_galvao', 'Tomás Galvão', 'epic', 'commander', 12, 130, ['unit_leader']),
  person('ursula_vidal', 'Úrsula Vidal', 'epic', 'commander', 11, 125, ['unit_leader']),
  person('vitor_sampaio', 'Vítor Sampaio', 'epic', 'forensic_expert', 9, 125, ['negotiator']),
  person('wanda_freire', 'Wanda Freire', 'epic', 'forensic_expert', 10, 125, ['field_strategist']),

  person('xavier_falcao', 'Xavier "Falcão" Dias', 'legendary', 'hero', 12, 150, ['sixth_sense']),
  person('yara_trovao', 'Yara "Trovão" Mendes', 'legendary', 'hero', 14, 150, ['unbeatable']),
  person('zeca_muralha', 'Zeca "Muralha" Pinto', 'legendary', 'hero', 13, 150, ['field_strategist', 'unit_leader']),

  // Origem do preço: design/novas-quadrilhas.md
  { ...person('nina_coruja', 'Nina "Coruja" Vargas', 'legendary', 'hero', 16, 160, ['sixth_sense', 'resilient']), price: 40_000_000, chapter: 6 },
];

/** `severe` vem de falha crítica em uma operação. */
export type InjurySeverity = 'light' | 'severe';

/** Fichas para sair de cada nível de estrela. */
export const STAR_COST: Record<Exclude<Stars, 5>, number> = { 1: 10, 2: 25, 3: 50, 4: 100 };
/** Bônus total sobre a força em cada nível; não acumula com o anterior. */
export const STAR_BONUS: Record<Stars, number> = { 1: 0, 2: 0.15, 3: 0.25, 4: 0.4, 5: 0.6 };
/** Nível que libera o visual especial. */
export const SPECIAL_LOOK_STARS: Stars = 5;

export const STAFF_RULES = {
  maxEnergy: 100,
  /** Abaixo disto, quem termina uma tarefa vai descansar sozinho. Cobre a tarefa mais cansativa. */
  tiredBelow: 25,
  /** Fichas recebidas ao ganhar alguém que já está na equipe. */
  duplicateTokens: 10,
  restMinutes: 10,
  /** À mesa da Cozinha. */
  kitchenRestFactor: 0.5,
  /** Energia poupada por estrela acima da primeira. */
  starEnergySaving: 0.03,
  trainingEnergy: 20,
  /** Recuperação sem leito. */
  injuryMinutes: { light: 15, severe: 30 },
} as const;
