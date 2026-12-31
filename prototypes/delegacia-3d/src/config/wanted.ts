// PROTOTYPE - NOT FOR PRODUCTION
import type { CaseTier, StepKind } from './cases.ts';
import { CHAPTERS, type Chapter } from './chapters.ts';

/** O dinheiro vem de `CAPTURE_PAY_MINUTES`. */
export interface WantedReward {
  reputation: number;
  /** Quase nunca: gemas são a moeda comprada com dinheiro real. Ver WANTED_GEM_BUDGET. */
  gems?: number;
  /** Fichas coringa. */
  wildcards?: number;
}

/** Minutos da renda da delegacia que cada captura paga. */
export const CAPTURE_PAY_MINUTES: Record<WantedRole, number> = { runner: 10, lieutenant: 15, boss: 30 };

/** O que muda de um tier para outro. O tier é o do capítulo. */
export const WANTED_TIERS: Record<CaseTier, {
  risk: string;
  officers: { min: number; max: number };
  /** Chance de cada policial se ferir quando a operação falha, antes dos coletes. */
  injuryChance: number;
  advice?: string;
}> = {
  1: { risk: 'Risco médio', officers: { min: 1, max: 2 }, injuryChance: 0.3 },
  2: { risk: 'Risco alto', officers: { min: 2, max: 3 }, injuryChance: 0.45, advice: 'Recomendado: viatura tática, que leva três policiais.' },
  3: { risk: 'Perigoso', officers: { min: 2, max: 4 }, injuryChance: 0.6, advice: 'Recomendado: viatura tática e uma equipe forte.' },
};

export type WantedRole = 'runner' | 'lieutenant' | 'boss';

/** Uma parte da captura. Só o chefão tem mais de uma. */
export interface WantedStage {
  kind: StepKind;
  objective: string;
  /** Força da equipe que dá 50% de chance, sem bônus. Null = não falha. */
  difficulty: number | null;
  /** Pistas perdidas quando esta parte falha. */
  failClues: number;
}

export interface WantedConfig {
  id: string;
  name: string;
  alias: string;
  chapter: Chapter;
  role: WantedRole;
  tier: CaseTier;
  crime: string;
  /** Pistas até a operação ficar pronta. */
  clues: number;
  stages: readonly WantedStage[];
  /** Fichas para cada policial da captura. */
  tokens: number;
  reward: WantedReward;
  /** O que conta no interrogatório: leva ao próximo. */
  testimony: string;
}

/** Máximo de gemas que todas as capturas juntas podem dar. Cada procurado só é capturado uma vez. */
export const WANTED_GEM_BUDGET = 15;

type Base = Omit<WantedConfig, 'chapter' | 'role' | 'tier' | 'stages'> & { difficulty: number };
/** Cerco ao chefão: um pouco mais fácil que a prisão. */
const SIEGE = 0.85;
const single = (role: WantedRole, chapter: Chapter, failClues: number) => ({ difficulty, ...base }: Base): WantedConfig =>
  ({ ...base, chapter, role, tier: CHAPTERS[chapter].tier, stages: [{ kind: 'operation', objective: `Prender ${base.alias}`, difficulty, failClues }] });
/** `plan`: achar o esconderijo, cercar e prender. */
const boss = (chapter: Chapter, plan: readonly [string, string, string], { difficulty, ...base }: Base): WantedConfig => ({
  ...base, chapter, role: 'boss', tier: CHAPTERS[chapter].tier,
  stages: [
    { kind: 'investigation', objective: plan[0], difficulty: null, failClues: 0 },
    { kind: 'operation', objective: plan[1], difficulty: Math.round(difficulty * SIEGE), failClues: 2 },
    { kind: 'operation', objective: plan[2], difficulty, failClues: 3 },
  ],
});
const gang = (chapter: Chapter, runner: Base, lieutenant: Base, plan: readonly [string, string, string], chief: Base) =>
  [single('runner', chapter, 1)(runner), single('lieutenant', chapter, 2)(lieutenant), boss(chapter, plan, chief)];

/**
 * Na ordem da história: comparsa, braço direito e chefão de cada quadrilha. Só um é investigado por vez.
 * A dificuldade supõe a equipe que o jogador costuma ter em cada capítulo; é provisória.
 */
export const WANTED: readonly WantedConfig[] = [
  ...gang(1,
    { id: 'tito_moto', name: 'Tito Paiva', alias: 'Duas Rodas', crime: 'Rouba celulares de moto.', clues: 2, difficulty: 17, tokens: 4, reward: { reputation: 20 },
      testimony: 'As motos não são minhas. Quem abre qualquer porta na cidade é o Chave Mestra.' },
    { id: 'bruno_chave', name: 'Bruno Sá', alias: 'Chave Mestra', crime: 'Copia chaves e leva carros do centro.', clues: 2, difficulty: 21, tokens: 5, reward: { reputation: 25 },
      testimony: 'Eu só entrego os carros. O desmanche é da Dona Asfalto, e ela não perdoa atraso.' },
    ['Achar o desmanche escondido', 'Fechar as saídas do galpão', 'Prender Dona Asfalto'],
    { id: 'dona_asfalto', name: 'Rita Navalha', alias: 'Dona Asfalto', crime: 'Manda em todos os roubos de veículos.', clues: 3, difficulty: 23, tokens: 8, reward: { reputation: 40, wildcards: 1 },
      testimony: 'Carro é troco. O dinheiro de verdade está pendurado na parede de gente fina.' }),
  ...gang(2,
    { id: 'lola_cartas', name: 'Lola Vidigal', alias: 'Carta Marcada', crime: 'Engana turistas para entrar em mansões.', clues: 3, difficulty: 46, tokens: 6, reward: { reputation: 40 },
      testimony: 'Eu descubro onde as joias ficam. Quem abre o cofre é uma senhora muito calma.' },
    { id: 'neide_cofre', name: 'Neide Lago', alias: 'Cofre', crime: 'Abriu três cofres de joalherias.', clues: 3, difficulty: 53, tokens: 7, reward: { reputation: 50, wildcards: 1 },
      testimony: 'As peças vão para um leilão sem convite. A anfitriã usa coroa. Procure Madame X.' },
    ['Descobrir o endereço do leilão', 'Cercar a mansão', 'Prender Madame X'],
    { id: 'madame_x', name: 'Helena Prates', alias: 'Madame X', crime: 'Comanda a venda de arte roubada.', clues: 4, difficulty: 60, tokens: 10, reward: { reputation: 80, gems: 3, wildcards: 3 },
      testimony: 'Meus quadros viajam de navio, querido. E no porto não sou eu quem manda.' }),
  ...gang(3,
    { id: 'duda_spray', name: 'Duda Rangel', alias: 'Fumaça', crime: 'Apaga as câmeras do cais com tinta.', clues: 4, difficulty: 92, tokens: 8, reward: { reputation: 60, wildcards: 1 },
      testimony: 'Eu pinto as câmeras, e o Sombra tira as caixas. Nem eu vejo o rosto dele.' },
    { id: 'gil_sombra', name: 'Gil Peçanha', alias: 'Sombra', crime: 'Fugiu de duas prisões e move a carga à noite.', clues: 4, difficulty: 105, tokens: 9, reward: { reputation: 80, wildcards: 2 },
      testimony: 'Tem um barco que nunca atraca. O Capitão Maré dá as ordens de lá, pelo rádio.' },
    ['Rastrear o rádio do barco', 'Bloquear a saída da baía', 'Prender Capitão Maré'],
    { id: 'capitao_mare', name: 'Otto Bastos', alias: 'Capitão Maré', crime: 'Controla o contrabando do porto.', clues: 5, difficulty: 118, tokens: 12, reward: { reputation: 120, gems: 3, wildcards: 5 },
      testimony: 'Nunca vi o dinheiro. Um doutor fazia ele sumir e aparecer limpo do outro lado.' }),
  ...gang(4,
    { id: 'bom_papo', name: 'Caio Brandão', alias: 'Bom de Papo', crime: 'Vende casas e prêmios que não existem.', clues: 4, difficulty: 160, tokens: 10, reward: { reputation: 90, wildcards: 1 },
      testimony: 'Eu distraio o gerente com uma boa conversa. A parte que faz barulho é do Faísca.' },
    { id: 'rui_faisca', name: 'Rui Mattos', alias: 'Faísca', crime: 'Explode caixas eletrônicos.', clues: 5, difficulty: 185, tokens: 11, reward: { reputation: 120, wildcards: 2 },
      testimony: 'As senhas chegam prontas no meu telefone. Quem manda assina só com um zero.' },
    ['Localizar os servidores', 'Cortar a rede do prédio', 'Prender Doutor Zero'],
    { id: 'doutor_zero', name: 'Igor Lemos', alias: 'Doutor Zero', crime: 'Desviou milhões de bancos.', clues: 6, difficulty: 208, tokens: 14, reward: { reputation: 180, gems: 4, wildcards: 6 },
      testimony: 'Quatro quadrilhas, uma só conta. Eu era o contador, e o dono da conta é barão.' }),
  ...gang(5,
    { id: 'nico_dedos', name: 'Nico Farias', alias: 'Dedos Leves', crime: 'Parece ladrão de carteiras, mas leva recados do Sindicato.', clues: 5, difficulty: 240, tokens: 12, reward: { reputation: 130, wildcards: 2 },
      testimony: 'Os bilhetes vão para uma senhora de véu, no cemitério, todo domingo.' },
    { id: 'viuva', name: 'Vera Montes', alias: 'Viúva', crime: 'Cuida dos segredos e das ameaças do Sindicato.', clues: 6, difficulty: 275, tokens: 13, reward: { reputation: 160, wildcards: 3 },
      testimony: 'Ele janta no mesmo teatro há trinta anos. Vá de gala, Chefe, ele gosta de modos.' },
    ['Vigiar o velho teatro', 'Cercar o quarteirão', 'Prender O Barão'],
    { id: 'o_barao', name: 'Augusto Leal', alias: 'O Barão', crime: 'Chefia o crime organizado da cidade.', clues: 7, difficulty: 320, tokens: 18, reward: { reputation: 300, gems: 5, wildcards: 8 },
      testimony: 'Trinta anos, e só a sua delegacia chegou até aqui. Meus parabéns, Chefe.' }),
  ...gang(6,
    { id: 'ciro_curto', name: 'Ciro Valadão', alias: 'Curto-Circuito', crime: 'Corta a luz dos quarteirões antes dos roubos.', clues: 5, difficulty: 520, tokens: 13, reward: { reputation: 170, wildcards: 3 },
      testimony: 'Eu só baixo a chave. Quem some com os carros no escuro é a Sinal Vermelho.' },
    { id: 'dalva_sinal', name: 'Dalva Queirós', alias: 'Sinal Vermelho', crime: 'Trava os semáforos para a quadrilha fugir.', clues: 6, difficulty: 580, tokens: 14, reward: { reputation: 210, wildcards: 4 },
      testimony: 'Eu fecho a rua para todos, menos para um cliente. Quem marca a hora do escuro é o Blecaute.' },
    ['Achar a central escondida', 'Cercar a subestação', 'Prender Blecaute'],
    { id: 'enzo_blecaute', name: 'Enzo Furtado', alias: 'Blecaute', crime: 'Vende a escuridão a quem paga mais.', clues: 7, difficulty: 650, tokens: 20, reward: { reputation: 380, wildcards: 10 },
      testimony: 'O escuro nunca foi para as lojas, Chefe. Era para os caminhões que descem da serra.' }),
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
