// PROTOTYPE - NOT FOR PRODUCTION
import type { SupportRoomId } from './rooms.ts';
import type { EssentialZoneId } from './zones.ts';

export type CaseTier = 1 | 2 | 3;

/** Marcos de reputação: ao chegar em `minReputation`, os casos do tier passam a tocar no telefone. */
export const CASE_TIERS: Record<CaseTier, { name: string; minReputation: number }> = {
  1: { name: 'Casos simples', minReputation: 0 },
  2: { name: 'Casos intermediários', minReputation: 500 },
  3: { name: 'Casos complexos', minReputation: 1400 },
};
const TIERS = Object.keys(CASE_TIERS).map(Number) as CaseTier[];

/** Maior tier que a reputação libera. */
export const unlockedTier = (reputation: number) => TIERS.findLast((tier) => CASE_TIERS[tier].minReputation <= reputation) ?? 1;
/** Tiers que ainda faltam, do mais perto ao mais longe. */
export const lockedTiers = (reputation: number) => TIERS.filter((tier) => CASE_TIERS[tier].minReputation > reputation);

export type StepKind = 'investigation' | 'interrogation' | 'operation';

export type ClueKind = 'evidence' | 'testimony' | 'suspect';
export interface Clue { kind: ClueKind; text: string }

export interface CaseStep {
  id: string;
  kind: StepKind;
  /** Objetivo mostrado no computador. */
  objective: string;
  minutes: number;
  officers: number;
  needsVehicle?: boolean;
  requiredRoom?: EssentialZoneId | SupportRoomId;
  /** Força que a equipe precisa ter para uma chance equilibrada. Sem isto, a etapa não falha. */
  difficulty?: number;
  /** Pistas reveladas ao concluir. Só aparecem no computador depois disso. */
  clues: readonly Clue[];
}

export interface CaseConfig {
  id: string;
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
  reward: { money: number; reputation: number; xp: number };
  steps: readonly CaseStep[];
}

const clue = (kind: ClueKind) => (text: string): Clue => ({ kind, text });
const [evidence, testimony, suspect] = [clue('evidence'), clue('testimony'), clue('suspect')];

/** Quatro por tier. Chegam nesta ordem. Tier 1 não falha nem fere: é onde o jogador aprende. */
export const CASES: readonly CaseConfig[] = [
  {
    id: 'missing_bikes', tier: 1, title: 'Bicicletas Desaparecidas', type: 'Furto', urgency: 'baixa', tokens: 3,
    phoneSummary: 'Três bicicletas sumiram na mesma praça em uma semana.',
    description: 'Os donos registraram o sumiço sempre no fim da tarde. A praça tem um único portão aberto nesse horário.',
    reward: { money: 600, reputation: 8, xp: 40 },
    steps: [
      { id: 'stakeout', kind: 'operation', objective: 'Vigiar a praça e abordar o suspeito', minutes: 3, officers: 2, needsVehicle: true, clues: [evidence('As bicicletas estavam em um depósito atrás da praça.')] },
    ],
  },
  {
    id: 'night_graffiti', tier: 1, title: 'O Pichador da Escola', type: 'Vandalismo', urgency: 'baixa', tokens: 3,
    phoneSummary: 'O muro da escola amanheceu pichado pela terceira vez.',
    description: 'A diretora pintou o muro duas vezes neste mês. As pichações aparecem sempre na madrugada de sexta.',
    reward: { money: 900, reputation: 12, xp: 60 },
    steps: [
      { id: 'cameras', kind: 'investigation', objective: 'Rever as câmeras da rua', minutes: 2, officers: 1, clues: [evidence('Alguém de mochila vermelha passa às 3h com uma escada.')] },
      { id: 'watch', kind: 'operation', objective: 'Esperar o pichador na sexta à noite', minutes: 3, officers: 1, clues: [suspect('Era um ex-aluno, que aceitou pintar um mural no lugar.')] },
    ],
  },
  {
    id: 'fake_tickets', tier: 1, title: 'Ingressos Falsos', type: 'Golpe', urgency: 'baixa', tokens: 3,
    phoneSummary: 'Torcedores foram barrados no estádio com ingressos repetidos.',
    description: 'Vinte pessoas compraram o mesmo lugar. Todas pagaram em dinheiro, na rua ao lado do estádio.',
    reward: { money: 700, reputation: 10, xp: 50 },
    steps: [
      { id: 'compare', kind: 'investigation', objective: 'Comparar os ingressos apreendidos', minutes: 2, officers: 1, clues: [evidence('Todos têm a mesma mancha de tinta no canto.')] },
      { id: 'seller', kind: 'operation', objective: 'Abordar o vendedor na saída do jogo', minutes: 3, officers: 2, needsVehicle: true, clues: [suspect('O vendedor guardava a impressora no porta-malas.')] },
    ],
  },
  {
    id: 'missing_dog', tier: 1, title: 'O Cachorro do Padeiro', type: 'Desaparecimento', urgency: 'baixa', tokens: 3,
    phoneSummary: 'O cachorro da padaria sumiu na hora da entrega.',
    description: 'O portão ficou aberto por cinco minutos. O bairro inteiro conhece o animal, mas ninguém viu nada.',
    reward: { money: 800, reputation: 10, xp: 50 },
    steps: [
      { id: 'neighbors', kind: 'investigation', objective: 'Ouvir os vizinhos da padaria', minutes: 2, officers: 2, clues: [testimony('Uma entregadora ouviu latidos no caminhão da farinha.')] },
      { id: 'warehouse', kind: 'operation', objective: 'Procurar no depósito da farinha', minutes: 3, officers: 1, needsVehicle: true, clues: [evidence('O cachorro dormia em cima dos sacos, coberto de farinha.')] },
    ],
  },
  {
    id: 'forged_bills', tier: 2, title: 'Notas Falsas no Mercado', type: 'Falsificação', urgency: 'média', tokens: 5,
    phoneSummary: 'Comerciantes do mercado receberam notas falsas.',
    description: 'As notas começaram a circular há dez dias, sempre em compras pequenas.',
    reward: { money: 2000, reputation: 20, xp: 100 },
    steps: [
      { id: 'evidence', kind: 'investigation', objective: 'Reunir as notas e ouvir os comerciantes', minutes: 4, officers: 1, clues: [evidence('Todas as notas têm o mesmo número de série.'), suspect('O pagador usa sempre um boné verde.')] },
      { id: 'questioning', kind: 'interrogation', objective: 'Interrogar o suspeito de boné verde', minutes: 4, officers: 1, requiredRoom: 'interrogation', difficulty: 14, clues: [testimony('O suspeito entregou o endereço da gráfica.')] },
    ],
  },
  {
    id: 'stolen_cars', tier: 2, title: 'Carros Sem Placa', type: 'Roubo de veículos', urgency: 'média', tokens: 5,
    phoneSummary: 'Quatro carros sumiram de estacionamentos do centro.',
    description: 'Todos os modelos são iguais e nenhum alarme disparou. Alguém está copiando as chaves.',
    reward: { money: 2800, reputation: 25, xp: 130 },
    steps: [
      { id: 'lots', kind: 'investigation', objective: 'Visitar os estacionamentos', minutes: 4, officers: 2, clues: [evidence('Os quatro donos usaram o mesmo lava-rápido.'), suspect('Um funcionário do lava-rápido pediu demissão ontem.')] },
      { id: 'workshop', kind: 'operation', objective: 'Entrar na oficina clandestina', minutes: 4, officers: 2, needsVehicle: true, difficulty: 22, clues: [evidence('Os carros estavam na oficina, ainda inteiros.')] },
    ],
  },
  {
    id: 'ghost_guest', tier: 2, title: 'O Hóspede Fantasma', type: 'Estelionato', urgency: 'média', tokens: 5,
    phoneSummary: 'Um hóspede sumiu de três hotéis sem pagar a conta.',
    description: 'O nome muda, mas a letra na ficha de entrada é a mesma. Ele sempre pede um quarto perto da escada.',
    reward: { money: 2200, reputation: 22, xp: 110 },
    steps: [
      { id: 'cards', kind: 'investigation', objective: 'Comparar as fichas dos hotéis', minutes: 4, officers: 1, clues: [evidence('Os três documentos têm a mesma foto.')] },
      { id: 'porter', kind: 'interrogation', objective: 'Interrogar o porteiro da noite', minutes: 3, officers: 1, requiredRoom: 'interrogation', difficulty: 14, clues: [testimony('O porteiro recebia para avisar quais quartos estavam vagos.')] },
      { id: 'lobby', kind: 'operation', objective: 'Esperar o hóspede no quarto hotel', minutes: 3, officers: 2, needsVehicle: true, difficulty: 20, clues: [suspect('Ele chegou com outro nome e a mesma mala.')] },
    ],
  },
  {
    id: 'pharmacy_raids', tier: 2, title: 'As Farmácias da Madrugada', type: 'Arrombamento', urgency: 'média', tokens: 5,
    phoneSummary: 'Duas farmácias foram arrombadas na mesma noite.',
    description: 'Só levaram remédios caros, e os alarmes foram cortados do lado de fora. Quem fez sabia o que procurar.',
    reward: { money: 2600, reputation: 23, xp: 120 },
    steps: [
      { id: 'wires', kind: 'investigation', objective: 'Examinar os alarmes cortados', minutes: 4, officers: 2, clues: [evidence('Os fios foram cortados com alicate de eletricista.'), suspect('A mesma empresa instalou os dois alarmes.')] },
      { id: 'ambush', kind: 'operation', objective: 'Montar guarda na terceira farmácia', minutes: 4, officers: 2, needsVehicle: true, difficulty: 22, clues: [evidence('Os remédios estavam na van da empresa de alarmes.')] },
    ],
  },
  {
    id: 'museum_heist', tier: 3, title: 'O Roubo do Museu', type: 'Caso Especial', urgency: 'alta', tokens: 10,
    phoneSummary: 'Uma peça valiosa sumiu do museu durante a noite.',
    description: 'O alarme não tocou e nenhuma porta foi forçada. A peça sumiu entre a ronda das 2h e a das 4h.',
    reward: { money: 8000, reputation: 60, xp: 300 },
    steps: [
      { id: 'scene', kind: 'investigation', objective: 'Examinar o museu', minutes: 5, officers: 2, clues: [evidence('O alarme foi desligado com um cartão de funcionário.'), evidence('Há fibras de uniforme na vitrine.')] },
      { id: 'guard', kind: 'interrogation', objective: 'Interrogar o vigia da noite', minutes: 5, officers: 1, requiredRoom: 'interrogation', clues: [testimony('O vigia emprestou o cartão a um antigo colega.'), testimony('A peça será vendida em um galpão do porto.')] },
      { id: 'raid', kind: 'operation', objective: 'Entrar no galpão do porto', minutes: 6, officers: 3, needsVehicle: true, requiredRoom: 'armory', difficulty: 60, clues: [evidence('A peça foi recuperada intacta.')] },
    ],
  },
  {
    id: 'port_network', tier: 3, title: 'A Rede do Porto', type: 'Caso Especial', urgency: 'alta', tokens: 12,
    phoneSummary: 'Contêineres vazios chegam ao porto com lacres novos.',
    description: 'Seis cargas de eletrônicos sumiram entre o navio e o depósito. Os lacres eram verdadeiros.',
    reward: { money: 12_000, reputation: 80, xp: 400 },
    steps: [
      { id: 'records', kind: 'investigation', objective: 'Cruzar os registros do porto', minutes: 5, officers: 2, clues: [evidence('Os seis contêineres passaram pelo mesmo guindaste.'), evidence('Os lacres saíram de um lote dado como perdido.')] },
      { id: 'operator', kind: 'interrogation', objective: 'Interrogar o operador do guindaste', minutes: 5, officers: 1, requiredRoom: 'interrogation', difficulty: 18, clues: [testimony('O operador recebia ordens por rádio, sempre à noite.'), suspect('A voz no rádio era do chefe do depósito.')] },
      { id: 'signal', kind: 'investigation', objective: 'Rastrear o sinal do rádio', minutes: 5, officers: 2, clues: [evidence('O sinal sai de um barco ancorado fora do cais.')] },
      { id: 'boarding', kind: 'operation', objective: 'Abordar o barco', minutes: 6, officers: 3, needsVehicle: true, requiredRoom: 'armory', difficulty: 70, clues: [evidence('As seis cargas estavam no porão.')] },
    ],
  },
  {
    id: 'station_leak', tier: 3, title: 'O Vazamento', type: 'Caso Especial', urgency: 'alta', tokens: 10,
    phoneSummary: 'Três operações falharam porque alguém avisou os alvos.',
    description: 'Os galpões estavam vazios, com café ainda quente. Poucas pessoas sabiam os endereços.',
    reward: { money: 9000, reputation: 65, xp: 330 },
    steps: [
      { id: 'radio_logs', kind: 'investigation', objective: 'Revisar as gravações do rádio', minutes: 5, officers: 2, clues: [evidence('Há um clique estranho antes de cada operação.'), evidence('O sinal também é ouvido em uma loja de eletrônicos.')] },
      { id: 'shopkeeper', kind: 'interrogation', objective: 'Interrogar o dono da loja', minutes: 5, officers: 1, requiredRoom: 'interrogation', difficulty: 18, clues: [testimony('Ele vendia as conversas do rádio a uma quadrilha.')] },
      { id: 'trap', kind: 'operation', objective: 'Armar uma operação falsa e cercar a quadrilha', minutes: 6, officers: 3, needsVehicle: true, requiredRoom: 'armory', difficulty: 62, clues: [suspect('A quadrilha inteira apareceu no endereço errado.')] },
    ],
  },
  {
    id: 'last_train', tier: 3, title: 'O Trem das Onze', type: 'Caso Especial', urgency: 'alta', tokens: 12,
    phoneSummary: 'Um vagão blindado chegou vazio à última estação.',
    description: 'O trem não parou no caminho e o lacre estava inteiro. O carregamento era de joias.',
    reward: { money: 11_000, reputation: 75, xp: 370 },
    steps: [
      { id: 'wagon', kind: 'investigation', objective: 'Examinar o vagão', minutes: 5, officers: 2, clues: [evidence('O piso tem um alçapão que não está na planta.')] },
      { id: 'mechanic', kind: 'interrogation', objective: 'Interrogar o mecânico dos vagões', minutes: 5, officers: 1, requiredRoom: 'interrogation', difficulty: 18, clues: [testimony('Pagaram ao mecânico por uma reforma sem nota.'), suspect('Quem pagou usava uniforme da ferrovia.')] },
      { id: 'tunnel', kind: 'investigation', objective: 'Percorrer o túnel desativado', minutes: 5, officers: 2, clues: [evidence('Há trilhos limpos em um túnel fechado há vinte anos.')] },
      { id: 'platform', kind: 'operation', objective: 'Cercar a plataforma abandonada', minutes: 6, officers: 3, needsVehicle: true, requiredRoom: 'armory', difficulty: 66, clues: [evidence('As joias estavam em um carrinho de manutenção.')] },
    ],
  },
];

export const CASE_RULES = {
  /** Nível de chefe em que o telefone começa a trazer casos. Antes, só chamados. */
  minChiefLevel: 2,
  /** Minutos entre a chegada de um caso e outro. */
  intervalMinutes: 6,
  /** Casos abertos ao mesmo tempo: os que esperam decisão e os aceitos. Cheio, só chega outro quando um deles acaba ou é recusado. */
  maxOpen: 3,
  /** Minutos entre o fim de um caso e a volta dele, quando não há inéditos. */
  repeatMinutes: 90,
  /** O que cada vez que o caso já foi resolvido soma à dificuldade e ao prêmio, até `maxRound` vezes. */
  repeatDifficulty: 0.4,
  repeatReward: 0.5,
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
