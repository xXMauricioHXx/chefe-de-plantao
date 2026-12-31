// PROTOTYPE - NOT FOR PRODUCTION
import { chiefLevel } from './economy.ts';
import type { TaskKind } from './taskFit.ts';

export type CallType =
  | 'disturbance' | 'shoplifting' | 'traffic_accident' | 'community_support'
  | 'bar_fight' | 'burglar_alarm' | 'street_race' | 'suspicious_person'
  | 'loose_cow' | 'phone_scam' | 'parking_dispute' | 'lost_child' | 'school_talk' | 'roof_cat'
  | 'traffic_lights' | 'stolen_motorcycle' | 'bakery_robbery' | 'fake_courier' | 'lost_elder'
  | 'stolen_cargo' | 'stadium_exit' | 'cloned_cards' | 'lost_hikers' | 'flooded_street'
  | 'jewelry_store' | 'armored_van' | 'hacked_cameras' | 'vip_escort' | 'storm_shelter'
  | 'bank_siege' | 'tunnel_chase' | 'harbor_threat' | 'anonymous_file' | 'city_festival';

export interface Reward { money?: number; reputation?: number; xp?: number; orderPoints?: number }

/** Nível do chefe em que cada faixa de chamados começa, como as áreas: design/balance/ritmo-60-dias.md. */
const BAND_CHIEF = [1, 5, 8, 13, 18];
/** Faixa de 1 a 5 que a reputação alcança. */
export const callBand = (reputation: number) => BAND_CHIEF.filter((level) => chiefLevel(reputation) >= level).length;

export interface CallConfig {
  type: CallType;
  /** Primeira e última faixa em que toca: os fáceis param de vir quando a delegacia cresce. */
  bands: readonly [number, number];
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
 * Cada faixa tem mais que `CALL_RULES.noRepeat` chamados, e pelo menos cinco sem viatura, para sempre haver um com o pátio vazio.
 */
export const CALLS: Record<CallType, CallConfig> = {
  disturbance: {
    type: 'disturbance', bands: [1, 1], task: 'danger_call', title: 'Perturbação do Sossego', description: 'Som alto ou briga de vizinhos.',
    vehicles: 1, officers: 2, minutes: 2, reward: { money: 240, reputation: 6 }, energyCost: 10, wearRisk: 0.15, report: 'O som foi desligado e os vizinhos fizeram as pazes.',
  },
  shoplifting: {
    type: 'shoplifting', bands: [1, 2], task: 'call', title: 'Furto em Estabelecimento', description: 'Ladrão de lojas detido por seguranças.',
    vehicles: 1, officers: 1, minutes: 2, reward: { money: 420, reputation: 4 }, energyCost: 12, wearRisk: 0.2, report: 'A mercadoria foi devolvida à loja.',
  },
  traffic_accident: {
    type: 'traffic_accident', bands: [1, 2], task: 'call', title: 'Acidente de Trânsito', description: 'Colisão sem vítimas, apenas suporte.',
    vehicles: 1, officers: 0, minutes: 1, reward: { money: 150, reputation: 4, xp: 25 }, energyCost: 0, wearRisk: 0.25, report: 'A via foi liberada.',
  },
  community_support: {
    type: 'community_support', bands: [1, 3], task: 'community', title: 'Apoio Comunitário', description: 'Auxílio em evento ou escolta simples.',
    vehicles: 0, officers: 2, minutes: 3, reward: { money: 60, reputation: 20 }, energyCost: 8, wearRisk: 0, report: 'O evento terminou com a comunidade agradecida.',
  },
  bar_fight: {
    type: 'bar_fight', bands: [1, 2], task: 'danger_call', title: 'Briga no Bar', description: 'Dois grupos trocam empurrões na calçada.',
    vehicles: 1, officers: 2, minutes: 2, reward: { money: 300, reputation: 6 }, energyCost: 12, wearRisk: 0.15, report: 'Os grupos foram separados e o bar fechou mais cedo.',
  },
  burglar_alarm: {
    type: 'burglar_alarm', bands: [1, 3], task: 'danger_call', title: 'Alarme Disparado', description: 'O alarme de uma loja fechada não para.',
    vehicles: 1, officers: 2, minutes: 2, reward: { money: 320, reputation: 6 }, energyCost: 12, wearRisk: 0.15, report: 'Alguém forçava a porta dos fundos e foi detido.',
  },
  street_race: {
    type: 'street_race', bands: [1, 3], task: 'danger_call', title: 'Racha na Avenida', description: 'Carros correm lado a lado de madrugada.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 380, reputation: 6 }, energyCost: 14, wearRisk: 0.3, report: 'Dois carros foram apreendidos e a avenida esvaziou.',
  },
  suspicious_person: {
    type: 'suspicious_person', bands: [1, 2], task: 'danger_call', title: 'Pessoa Suspeita', description: 'Alguém ronda os carros de um estacionamento.',
    vehicles: 1, officers: 1, minutes: 2, reward: { money: 260, reputation: 6 }, energyCost: 10, wearRisk: 0.1, report: 'A pessoa tinha uma chave mestra e foi levada para averiguação.',
  },
  loose_cow: {
    type: 'loose_cow', bands: [1, 1], task: 'call', title: 'Vaca na Pista', description: 'Um animal solto trava o trânsito.',
    vehicles: 1, officers: 0, minutes: 2, reward: { money: 200, reputation: 4 }, energyCost: 0, wearRisk: 0.15, report: 'A vaca voltou ao sítio e a pista foi liberada.',
  },
  phone_scam: {
    type: 'phone_scam', bands: [1, 2], task: 'call', title: 'Golpe por Telefone', description: 'Um morador quase fez uma transferência.',
    vehicles: 0, officers: 1, minutes: 2, reward: { money: 260, reputation: 4 }, energyCost: 8, wearRisk: 0, report: 'O número foi bloqueado e ninguém perdeu dinheiro.',
  },
  parking_dispute: {
    type: 'parking_dispute', bands: [1, 1], task: 'call', title: 'Briga por Vaga', description: 'Dois motoristas querem a mesma vaga.',
    vehicles: 0, officers: 1, minutes: 1, reward: { money: 180, reputation: 4 }, energyCost: 8, wearRisk: 0, report: 'Os motoristas fizeram um acordo e a rua acalmou.',
  },
  lost_child: {
    type: 'lost_child', bands: [1, 2], task: 'community', title: 'Criança Perdida', description: 'Uma criança se separou da mãe na feira.',
    vehicles: 0, officers: 2, minutes: 2, reward: { money: 60, reputation: 18 }, energyCost: 8, wearRisk: 0, report: 'A criança estava na barraca de pastel e voltou para a mãe.',
  },
  school_talk: {
    type: 'school_talk', bands: [1, 2], task: 'community', title: 'Palestra na Escola', description: 'A escola pediu uma conversa sobre segurança.',
    vehicles: 0, officers: 1, minutes: 3, reward: { money: 60, reputation: 14 }, energyCost: 8, wearRisk: 0, report: 'A turma fez perguntas até tocar o sinal.',
  },
  roof_cat: {
    type: 'roof_cat', bands: [1, 1], task: 'community', title: 'Gato no Telhado', description: 'Uma moradora pede ajuda para resgatar o gato.',
    vehicles: 0, officers: 1, minutes: 1, reward: { money: 80, reputation: 10 }, energyCost: 6, wearRisk: 0, report: 'O gato desceu sozinho quando viu a ração.',
  },

  // Chegam na faixa 2
  traffic_lights: {
    type: 'traffic_lights', bands: [2, 3], task: 'call', title: 'Semáforo Apagado', description: 'O cruzamento mais cheio da cidade ficou sem sinal.',
    vehicles: 1, officers: 0, minutes: 2, reward: { money: 260, reputation: 4 }, energyCost: 0, wearRisk: 0.15, report: 'O trânsito andou até o conserto chegar.',
  },
  stolen_motorcycle: {
    type: 'stolen_motorcycle', bands: [2, 4], task: 'danger_call', title: 'Moto Roubada', description: 'O dono segue a moto pelo rastreador do celular.',
    vehicles: 1, officers: 2, minutes: 2, reward: { money: 440, reputation: 6 }, energyCost: 13, wearRisk: 0.2, report: 'A moto estava em uma garagem, já sem placa.',
  },
  bakery_robbery: {
    type: 'bakery_robbery', bands: [2, 4], task: 'danger_call', title: 'Assalto à Padaria', description: 'O caixa foi levado bem na hora do pão quente.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 460, reputation: 6 }, energyCost: 14, wearRisk: 0.2, report: 'O assaltante foi pego com o dinheiro e um saco de sonhos.',
  },
  fake_courier: {
    type: 'fake_courier', bands: [2, 4], task: 'call', title: 'Falso Entregador', description: 'Um rapaz de boné pede o cartão dos clientes na porta.',
    vehicles: 0, officers: 1, minutes: 2, reward: { money: 340, reputation: 4 }, energyCost: 8, wearRisk: 0, report: 'As maquininhas adulteradas foram recolhidas.',
  },
  lost_elder: {
    type: 'lost_elder', bands: [2, 4], task: 'community', title: 'Idoso Desorientado', description: 'Um senhor não lembra o caminho de casa.',
    vehicles: 0, officers: 1, minutes: 2, reward: { money: 90, reputation: 14 }, energyCost: 8, wearRisk: 0, report: 'A filha o encontrou tomando café na delegacia.',
  },

  // Chegam na faixa 3
  stolen_cargo: {
    type: 'stolen_cargo', bands: [3, 5], task: 'danger_call', title: 'Carga Roubada', description: 'Um caminhão sumiu da rota com televisores.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 560, reputation: 6 }, energyCost: 14, wearRisk: 0.3, report: 'O caminhão foi achado antes de ser descarregado.',
  },
  stadium_exit: {
    type: 'stadium_exit', bands: [3, 5], task: 'danger_call', title: 'Saída do Estádio', description: 'Duas torcidas deixam o jogo pela mesma rua.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 520, reputation: 6 }, energyCost: 14, wearRisk: 0.2, report: 'As torcidas saíram por lados diferentes, sem feridos.',
  },
  cloned_cards: {
    type: 'cloned_cards', bands: [3, 5], task: 'call', title: 'Cartões Clonados', description: 'Clientes do mesmo posto reclamam de compras estranhas.',
    vehicles: 0, officers: 1, minutes: 2, reward: { money: 440, reputation: 4 }, energyCost: 8, wearRisk: 0, report: 'Havia um leitor escondido na bomba de gasolina.',
  },
  lost_hikers: {
    type: 'lost_hikers', bands: [3, 5], task: 'community', title: 'Trilha no Escuro', description: 'Um grupo se perdeu no morro ao anoitecer.',
    vehicles: 0, officers: 2, minutes: 3, reward: { money: 120, reputation: 18 }, energyCost: 10, wearRisk: 0, report: 'O grupo desceu seguindo as lanternas da equipe.',
  },
  flooded_street: {
    type: 'flooded_street', bands: [3, 5], task: 'community', title: 'Rua Alagada', description: 'A chuva deixou famílias sem poder sair de casa.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 120, reputation: 18 }, energyCost: 10, wearRisk: 0.25, report: 'As famílias foram levadas para um lugar seco.',
  },

  // Chegam na faixa 4
  jewelry_store: {
    type: 'jewelry_store', bands: [4, 5], task: 'danger_call', title: 'Joalheria Cercada', description: 'Os ladrões ainda estão lá dentro.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 680, reputation: 6 }, energyCost: 14, wearRisk: 0.2, report: 'Eles saíram com as mãos para o alto e as joias no bolso.',
  },
  armored_van: {
    type: 'armored_van', bands: [4, 5], task: 'danger_call', title: 'Carro-Forte na Mira', description: 'Dois carros seguem o carro-forte desde o banco.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 720, reputation: 6 }, energyCost: 14, wearRisk: 0.3, report: 'Os dois carros foram parados e tinham placas falsas.',
  },
  hacked_cameras: {
    type: 'hacked_cameras', bands: [4, 5], task: 'call', title: 'Câmeras Invadidas', description: 'As câmeras da avenida mostram a rua de ontem.',
    vehicles: 0, officers: 2, minutes: 3, reward: { money: 560, reputation: 4 }, energyCost: 10, wearRisk: 0, report: 'A invasão vinha de uma lan house e foi cortada.',
  },
  vip_escort: {
    type: 'vip_escort', bands: [4, 5], task: 'call', title: 'Escolta de Autoridade', description: 'Uma juíza precisa chegar ao fórum em segurança.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 580, reputation: 4 }, energyCost: 10, wearRisk: 0.15, report: 'A juíza chegou no horário e agradeceu a equipe.',
  },
  storm_shelter: {
    type: 'storm_shelter', bands: [4, 5], task: 'community', title: 'Abrigo de Emergência', description: 'O ginásio recebe moradores depois do temporal.',
    vehicles: 0, officers: 2, minutes: 3, reward: { money: 150, reputation: 18 }, energyCost: 10, wearRisk: 0, report: 'Todos tiveram cobertor, comida e lugar para dormir.',
  },

  // Chegam na faixa 5
  bank_siege: {
    type: 'bank_siege', bands: [5, 5], task: 'danger_call', title: 'Banco Cercado', description: 'O alarme silencioso tocou no banco central.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 860, reputation: 6 }, energyCost: 14, wearRisk: 0.25, report: 'O grupo se entregou antes de abrir o cofre.',
  },
  tunnel_chase: {
    type: 'tunnel_chase', bands: [5, 5], task: 'danger_call', title: 'Fuga no Túnel', description: 'Um carro sem placa foge pela contramão.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 820, reputation: 6 }, energyCost: 14, wearRisk: 0.35, report: 'O carro foi fechado na saída do túnel.',
  },
  harbor_threat: {
    type: 'harbor_threat', bands: [5, 5], task: 'danger_call', title: 'Movimento no Porto', description: 'Homens descarregam caixas sem nota de madrugada.',
    vehicles: 1, officers: 2, minutes: 3, reward: { money: 880, reputation: 6 }, energyCost: 14, wearRisk: 0.25, report: 'As caixas foram lacradas e os homens, detidos.',
  },
  anonymous_file: {
    type: 'anonymous_file', bands: [5, 5], task: 'call', title: 'Dossiê Anônimo', description: 'Uma pasta cheia de nomes foi deixada na recepção.',
    vehicles: 0, officers: 1, minutes: 3, reward: { money: 700, reputation: 4 }, energyCost: 8, wearRisk: 0, report: 'Os documentos eram verdadeiros e já têm investigador.',
  },
  city_festival: {
    type: 'city_festival', bands: [5, 5], task: 'community', title: 'Cidade em Festa', description: 'O aniversário da cidade espera milhares de pessoas.',
    vehicles: 0, officers: 2, minutes: 3, reward: { money: 180, reputation: 20 }, energyCost: 10, wearRisk: 0, report: 'A festa foi até o fim sem nenhuma ocorrência.',
  },
};
export const CALL_TYPES = Object.keys(CALLS) as CallType[];

export const CALL_RULES = {
  /** Minutos entre um chamado e outro, sorteados neste intervalo. */
  minInterval: 5,
  maxInterval: 8,
  /** Um tipo só volta depois de tantos outros, se houver viatura para os demais. */
  noRepeat: 10,
  /** Chamados à espera de decisão ao mesmo tempo. */
  maxOpen: 2,
  /** Minutos da renda da delegacia que um chamado na média da faixa paga. */
  payMinutes: 1.5,
  /** Minutos até um chamado sem resposta sumir. */
  expiresMinutes: 10,
  /** Chance de um chamado perigoso trazer uma apreensão. */
  seizureChance: 0.35,
  /** Fichas para cada policial enviado. */
  tokens: 2,
} as const;

/** Média do dinheiro dos chamados que tocam na faixa: a medida para saber quais pagam mais. */
const bandPay = (band: number) => {
  const pays = CALL_TYPES.filter((t) => CALLS[t].bands[0] <= band && CALLS[t].bands[1] >= band).map((t) => CALLS[t].reward.money ?? 0);
  return pays.reduce((a, b) => a + b, 0) / pays.length;
};
/** Minutos da renda da delegacia que o chamado paga: os que dão mais reputação rendem menos dinheiro. */
export const callPayMinutes = (type: CallType) => (CALL_RULES.payMinutes * (CALLS[type].reward.money ?? 0)) / bandPay(CALLS[type].bands[0]);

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
