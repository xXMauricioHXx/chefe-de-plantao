// PROTOTYPE - NOT FOR PRODUCTION
/** Textos do guia: o que é cada setor, para que serve e como usar. */
import type { SectorId } from './sectorBuffs.ts';

export type GuideId = SectorId | 'interrogation';

export interface GuideEntry {
  icon: string;
  name: string;
  /** O que é e o que faz. */
  about: string;
  /** O que o jogador ganha com ela. */
  gain: string;
  /** O que fazer na prática. */
  how: string;
}

/** Na ordem em que o guia mostra. */
export const GUIDE: Record<GuideId, GuideEntry> = {
  reception: {
    icon: 'room_reception', name: 'Recepção', about: 'É a entrada da delegacia. Os cidadãos chegam, esperam sentados e são atendidos no balcão.',
    gain: 'Dinheiro a cada atendimento.', how: 'Cada item se compra à parte: balcões atendem mais gente, cadeiras trazem mais gente e equipamentos pagam mais.',
  },
  booking: {
    icon: 'room_booking', name: 'Fichamento', about: 'É onde o detento é registrado. A viatura traz o suspeito e um policial o leva até a mesa.',
    gain: 'Dinheiro a cada detento fichado.', how: 'Cada item se compra à parte: mesas ficham mais gente, policiais fazem mais escoltas e equipamentos pagam mais.',
  },
  cells: {
    icon: 'room_cells', name: 'Celas', about: 'É onde o detento fica depois de fichado, até o ônibus levá-lo embora.',
    gain: 'Dinheiro a cada transferência.', how: 'Sem cama livre, a fila para. Compre camas e abra mais celas.',
  },
  patio: {
    icon: 'room_patio', name: 'Pátio', about: 'É onde ficam as viaturas, a oficina e o ônibus que leva os detentos.',
    gain: 'Viaturas para patrulhas, chamados e casos.', how: 'Toque no pátio para comprar viaturas, consertar e montar patrulhas.',
  },
  chief_office: {
    icon: 'room_chief', name: 'Sala do Chefe', about: 'É o centro de comando. O telefone toca quando chega um chamado ou um caso novo, e o computador acompanha tudo.',
    gain: 'Chamados desde o início; no nível 2 de chefe, casos com prêmios maiores.', how: 'Atenda o telefone. Um ? no computador diz que um caso espera você escolher a equipe.',
  },
  interrogation: {
    icon: 'room_interrogation', name: 'Interrogatório', about: 'É onde os suspeitos dos casos são ouvidos.',
    gain: 'Permite fazer as etapas de interrogatório.', how: 'Funciona sozinha: inicie a etapa pelo computador da Sala do Chefe.',
  },
  armory: {
    icon: 'room_armory', name: 'Arsenal', about: 'É onde ficam as armas, os coletes e a munição da equipe.',
    gain: 'Mais chance de sucesso nas operações e menos feridos.', how: 'Melhore os equipamentos. A Pesquisa libera os níveis das armas e dos coletes.',
  },
  forensic_lab: {
    icon: 'room_lab', name: 'Laboratório', about: 'É onde a perícia analisa as provas dos casos.',
    gain: 'Etapas de investigação mais rápidas.', how: 'Funciona sozinho. Coloque um chefe do setor para acelerar mais.',
  },
  kitchen: {
    icon: 'room_kitchen', name: 'Cozinha', about: 'É a sala de descanso da equipe.',
    gain: 'Quem descansa sentado recupera a energia mais rápido.', how: 'Mande os policiais cansados descansar e melhore as mesas para caber mais gente.',
  },
  gym: {
    icon: 'room_gym', name: 'Academia', about: 'É onde os policiais treinam.',
    gain: 'Policiais mais fortes, com mais chance nas operações.', how: 'Escolha quem vai treinar. Durante o treino, a pessoa não sai em missão.',
  },
  infirmary: {
    icon: 'room_infirmary', name: 'Enfermaria', about: 'É onde os policiais feridos em operações se recuperam.',
    gain: 'Quem está no leito volta ao trabalho mais cedo.', how: 'Os feridos ocupam os leitos sozinhos. Melhore para tratar mais gente por vez.',
  },
  radio_center: {
    icon: 'room_radio', name: 'Central de Rádio', about: 'É onde um atendente fica no rádio o tempo todo. Se você não despachar um chamado tranquilo, ele resolve quando o prazo acaba.',
    gain: 'Parte do prêmio de chamados que se perderiam, sem gastar equipe.', how: 'Trabalha sozinha. Despachar você mesmo ainda paga mais e dá fichas. Chamado perigoso só vai com equipe.',
  },
  evidence: {
    icon: 'room_evidence', name: 'Provas', about: 'É onde fica o que a polícia apreende. Casos resolvidos e Procurados capturados sempre trazem algo; chamados perigosos, às vezes.',
    gain: 'Dinheiro nos leilões e mais chance nas etapas dos casos.', how: 'Leiloe na aba Apreensões. Com as prateleiras cheias, o leilão paga mais, mas o que chegar depois se perde.',
  },
  detectives: {
    icon: 'room_detectives', name: 'Detetives', about: 'É onde os detetives cruzam pistas e estudam os suspeitos.',
    gain: 'Mais pistas de Procurados, interrogatórios melhores e investigações mais rápidas.', how: 'Trabalha sozinha. Melhore os equipamentos e coloque um chefe do setor para os casos pagarem mais.',
  },
  helipad: {
    icon: 'room_helipad', name: 'Heliponto', about: 'É a base do helicóptero, que persegue os Procurados pelo ar.',
    gain: 'Capturas mais rápidas e, com o Holofote, menos pistas perdidas quando alguém escapa.', how: 'Trabalha sozinho. O Holofote só pode ser melhorado depois da queda do Sindicato.',
  },
};
export const GUIDE_IDS = Object.keys(GUIDE) as GuideId[];
