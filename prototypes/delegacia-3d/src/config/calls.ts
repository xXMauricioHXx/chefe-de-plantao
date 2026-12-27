// PROTOTYPE - NOT FOR PRODUCTION
import type { TaskKind } from './taskFit.ts';

export type CallType =
  | 'disturbance' | 'shoplifting' | 'traffic_accident' | 'community_support'
  | 'bar_fight' | 'burglar_alarm' | 'street_race' | 'suspicious_person'
  | 'loose_cow' | 'phone_scam' | 'parking_dispute' | 'lost_child' | 'school_talk' | 'roof_cat';

export interface Reward { money?: number; reputation?: number; xp?: number; orderPoints?: number }

export interface CallConfig {
  type: CallType;
  /** Define quem é da área. Só `danger_call` pode ferir, e de leve. */
  task: Extract<TaskKind, 'call' | 'danger_call' | 'community'>;
  title: string;
  description: string;
  /** Exatos: nem mais, nem menos. */
  vehicles: 0 | 1;
  officers: 0 | 1 | 2;
  /** Tempo de resolução, antes da velocidade da viatura (1 a 3 no GDD). */
  minutes: number;
  reward: Reward;
  /** Energia gasta por policial. */
  energyCost: number;
  /** Risco de a viatura precisar de reparo, antes da resistência dela. */
  wearRisk: number;
  report: string;
}

/**
 * Chamados simples. O risco alto fica para as operações.
 * Mais que `CALL_RULES.noRepeat` deles não usam viatura: sempre há um para sortear, mesmo com o pátio vazio.
 */
export const CALLS: Record<CallType, CallConfig> = {
  disturbance: {
    type: 'disturbance', task: 'danger_call', title: 'Perturbação do Sossego', description: 'Som alto ou briga de vizinhos.',
    vehicles: 1, officers: 2, minutes: 2, reward: { money: 240, reputation: 6 }, energyCost: 10, wearRisk: 0.15, report: 'O som foi desligado e os vizinhos fizeram as pazes.',
  },
  shoplifting: {
    type: 'shoplifting', task: 'call', title: 'Furto em Estabelecimento', description: 'Ladrão de lojas detido por seguranças.',
    vehicles: 1, officers: 1, minutes: 2, reward: { money: 420, reputation: 4 }, energyCost: 12, wearRisk: 0.2, report: 'A mercadoria foi devolvida à loja.',
  },
  traffic_accident: {
    type: 'traffic_accident', task: 'call', title: 'Acidente de Trânsito', description: 'Colisão sem vítimas, apenas suporte.',
    vehicles: 1, officers: 0, minutes: 1, reward: { money: 150, reputation: 4, xp: 25 }, energyCost: 0, wearRisk: 0.25, report: 'A via foi liberada.',
  },
  community_support: {
    type: 'community_support', task: 'community', title: 'Apoio Comunitário', description: 'Auxílio em evento ou escolta simples.',
    vehicles: 0, officers: 2, minutes: 3, reward: { money: 60, reputation: 20 }, energyCost: 8, wearRisk: 0, report: 'O evento terminou com a comunidade agradecida.',
  },
  bar_fight: {
    type: 'bar_fight', task: 'danger_call', title: 'Briga no Bar', description: 'Dois grupos trocam empurrões na calçada.',
    vehicles: 1, officers: 2, minutes: 2, reward: { money: 300, reputation: 6 }, energyCost: 12, wearRisk: 0.15, report: 'Os grupos foram separados e o bar fechou mais cedo.',
  },
  burglar_alarm: {
    type: 'burglar_alarm', task: 'danger_call', title: 'Alarme Disparado', description: 'O alarme de uma loja fechada não para.',
    vehicles: 1, officers: 2, minutes: 2, reward: { money: 320, reputation: 6 }, energyCost: 12, wearRisk: 0.15, report: 'Alguém forçava a porta dos fundos e foi detido.',
  },
  street_race: {
    type: 'street_race', task: 'danger_call', title: 'Racha na Avenida', description: 'Carros correm lado a lado de madrugada.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 380, reputation: 6 }, energyCost: 14, wearRisk: 0.3, report: 'Dois carros foram apreendidos e a avenida esvaziou.',
  },
  suspicious_person: {
    type: 'suspicious_person', task: 'danger_call', title: 'Pessoa Suspeita', description: 'Alguém ronda os carros de um estacionamento.',
    vehicles: 1, officers: 1, minutes: 2, reward: { money: 260, reputation: 6 }, energyCost: 10, wearRisk: 0.1, report: 'A pessoa tinha uma chave mestra e foi levada para averiguação.',
  },
  loose_cow: {
    type: 'loose_cow', task: 'call', title: 'Vaca na Pista', description: 'Um animal solto trava o trânsito.',
    vehicles: 1, officers: 0, minutes: 2, reward: { money: 200, reputation: 4 }, energyCost: 0, wearRisk: 0.15, report: 'A vaca voltou ao sítio e a pista foi liberada.',
  },
  phone_scam: {
    type: 'phone_scam', task: 'call', title: 'Golpe por Telefone', description: 'Um morador quase fez uma transferência.',
    vehicles: 0, officers: 1, minutes: 2, reward: { money: 260, reputation: 4 }, energyCost: 8, wearRisk: 0, report: 'O número foi bloqueado e ninguém perdeu dinheiro.',
  },
  parking_dispute: {
    type: 'parking_dispute', task: 'call', title: 'Briga por Vaga', description: 'Dois motoristas querem a mesma vaga.',
    vehicles: 0, officers: 1, minutes: 1, reward: { money: 180, reputation: 4 }, energyCost: 8, wearRisk: 0, report: 'Os motoristas fizeram um acordo e a rua acalmou.',
  },
  lost_child: {
    type: 'lost_child', task: 'community', title: 'Criança Perdida', description: 'Uma criança se separou da mãe na feira.',
    vehicles: 0, officers: 2, minutes: 2, reward: { money: 60, reputation: 18 }, energyCost: 8, wearRisk: 0, report: 'A criança estava na barraca de pastel e voltou para a mãe.',
  },
  school_talk: {
    type: 'school_talk', task: 'community', title: 'Palestra na Escola', description: 'A escola pediu uma conversa sobre segurança.',
    vehicles: 0, officers: 1, minutes: 3, reward: { money: 60, reputation: 14 }, energyCost: 8, wearRisk: 0, report: 'A turma fez perguntas até tocar o sinal.',
  },
  roof_cat: {
    type: 'roof_cat', task: 'community', title: 'Gato no Telhado', description: 'Uma moradora pede ajuda para resgatar o gato.',
    vehicles: 0, officers: 1, minutes: 1, reward: { money: 80, reputation: 10 }, energyCost: 6, wearRisk: 0, report: 'O gato desceu sozinho quando viu a ração.',
  },
};
export const CALL_TYPES = Object.keys(CALLS) as CallType[];

export const CALL_RULES = {
  /** Minutos entre um chamado e outro, sorteados neste intervalo. */
  minInterval: 5,
  maxInterval: 8,
  /** Um tipo só volta depois de tantos outros. */
  noRepeat: 4,
  /** Chamados à espera de decisão ao mesmo tempo. */
  maxOpen: 2,
  /** Minutos até um chamado sem resposta sumir. */
  expiresMinutes: 10,
  /** Chance de um chamado perigoso trazer uma apreensão. */
  seizureChance: 0.35,
  /** Fichas para cada policial enviado. */
  tokens: 2,
} as const;

export const PATROL_RULES = {
  minMinutes: 5,
  maxMinutes: 10,
  reward: { money: 100, orderPoints: 5 },
  /** Fichas para cada policial, por ciclo completo. */
  tokens: 1,
  /** Chance por ciclo de achar uma pista de Procurado. */
  clueChance: 0.1,
  energyCost: 20,
  wearRisk: 0.1,
} as const;
