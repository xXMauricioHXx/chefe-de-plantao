// PROTOTYPE - NOT FOR PRODUCTION
/** Falas da secretária. Cada passo aparece uma vez só, quando a mecânica ou a tela surge pela primeira vez, e pode acompanhar o jogador por várias telas. */
import type { SectorId } from './sectorBuffs.ts';
import type { ZoneId } from './zones.ts';

export const SECRETARY = 'Secretária Clara';

export interface TutorialMessage {
  /** `**texto**` vira negrito. */
  text: string;
  /** `data-tutorial-id` do elemento a destacar. */
  highlightTarget?: string;
  /**
   * O que leva à próxima fala. `button` (padrão): o botão do balão. `tap`: tocar no destaque.
   * `ready`: o destaque da próxima fala ficar disponível, como um botão que só acende com a equipe completa.
   */
  advance?: 'button' | 'tap' | 'ready';
  /** Lado preferido do balão: acima ou abaixo do destaque; sem destaque, no alto ou no pé da tela. Troca de lado se não couber. */
  position?: 'top' | 'bottom' | 'center';
  /** Zona até onde a câmera vai. */
  focusZone?: ZoneId;
}

export interface TutorialStep {
  id: string;
  /** `event`: algo aconteceu no jogo, e a primeira fala espera os painéis fecharem. `screen`: a tela abriu, e a fala vai por cima dela. */
  trigger: 'event' | 'screen';
  speakerName: string;
  messages: readonly TutorialMessage[];
}

const step = <const T extends string>(id: T, trigger: TutorialStep['trigger'], ...messages: TutorialMessage[]) =>
  ({ id, trigger, speakerName: SECRETARY, messages });

export const TUTORIAL_STEPS = [
  step('welcome', 'event',
    { text: 'Oi, **Chefe**! Sou a **Clara**, sua secretária. Nossa primeira missão é derrubar a **Quadrilha do Asfalto**, que rouba carros no centro. Eu mostro onde tocar.', position: 'bottom' },
    { text: 'Toque em uma **sala** para cuidar dela. Vamos começar pela **Recepção**, aqui em destaque.', highlightTarget: 'sector-reception', advance: 'tap', position: 'bottom', focusZone: 'reception' }),
  step('first_missions', 'event',
    // No mapa não há o que fechar, e a fala seguinte assume.
    { text: 'Muito bem, Chefe! Toque no **✕** para voltar ao mapa.', highlightTarget: 'close', advance: 'tap', position: 'top' },
    { text: 'Estas são as suas **missões**, Chefe. Toque em uma delas, e eu levo você direto ao lugar certo.', highlightTarget: 'missions', advance: 'tap', position: 'bottom' }),
  step('first_claim', 'event',
    { text: '**Missão cumprida!** Toque nela para receber o prêmio.', highlightTarget: 'mission-claim', advance: 'tap', position: 'bottom' }),
  step('first_guide', 'event',
    { text: 'Esqueceu para que serve um setor? Está tudo aqui no **Guia**. É só tocar quando precisar.', highlightTarget: 'guide', position: 'bottom' }),
  step('first_daily', 'event',
    { text: 'Chefe, chegou um **presente** para você! Toque no **troféu**.', highlightTarget: 'daily', advance: 'tap', position: 'bottom' },
    { text: 'Nos seus primeiros dias, há um presente a cada dia em que você voltar. No sétimo, **alguém novo** entra na equipe!', highlightTarget: 'welcome-claim', advance: 'tap', position: 'bottom' }),
  step('first_radio', 'event',
    { text: 'Chefe, chegou um **chamado** da cidade! Atenda o **Telefone**.', highlightTarget: 'nav-radio', advance: 'tap', position: 'top' },
    { text: 'Toque no chamado para ver o que ele pede. Ele **expira** se demorarmos.', highlightTarget: 'call', advance: 'tap', position: 'bottom' },
    { text: 'Já separei as **equipes**, da melhor para a pior. Toque na primeira para **despachar**. Eu aviso quando voltarem.', highlightTarget: 'call-send', advance: 'tap', position: 'bottom' }),
  step('first_chief_office', 'event',
    { text: 'Chefe, chegou um **caso novo** para investigar! Toque em **Casos**.', highlightTarget: 'nav-cases', advance: 'tap', position: 'top' },
    { text: 'Leia o resumo e toque em **Aceitar** para investigar.', highlightTarget: 'case-accept', advance: 'tap', position: 'top' },
    { text: 'Caso aceito! Agora abra-o no **computador** para escolher a equipe.', highlightTarget: 'case-open', advance: 'tap', position: 'bottom' },
    { text: 'Cada etapa precisa de uma equipe, e eu já separei algumas. Toque na primeira para **iniciar**. Quando acabar, um **?** avisa que o caso espera você de novo.', highlightTarget: 'step-start', advance: 'tap', position: 'top' }),
  step('first_wanted', 'event',
    { text: 'Achamos a primeira **pista** de um criminoso, Chefe! Toque em **Casos**.', highlightTarget: 'nav-cases', advance: 'tap', position: 'top' },
    { text: 'Toque na aba **Procurados**.', highlightTarget: 'tab-wanted', advance: 'tap', position: 'bottom' },
    { text: 'Aqui você vê quantas **pistas** faltam. Com todas, dá para montar a **captura**. Casos e patrulhas trazem mais.', highlightTarget: 'wanted', position: 'bottom' }),
  step('first_support_slot', 'event',
    { text: 'Chefe, liberaram uma **sala livre**! Toque nela.', highlightTarget: 'slot_1', advance: 'tap', position: 'bottom', focusZone: 'slot_1' },
    { text: 'Toque em cada sala para ver **para que serve** e escolha uma.', highlightTarget: 'room-options', position: 'top' },
    { text: 'Decidiu? Toque em **CONSTRUIR**. A obra leva alguns minutos.', highlightTarget: 'build', advance: 'tap', position: 'top' }),

  step('first_reception', 'screen',
    { text: 'Aqui atendemos os **cidadãos**, Chefe. Cada atendimento rende **dinheiro**.', position: 'top' },
    { text: 'Cada **item** tem o seu preço: **balcões** atendem mais gente, **cadeiras** trazem mais gente e **equipamentos** pagam mais.', position: 'top' },
    { text: 'Já escolhi o item **mais barato** da sala. Toque no botão verde para comprar, Chefe!', highlightTarget: 'item-upgrade', advance: 'tap', position: 'top' }),
  step('first_booking', 'screen',
    { text: 'Todo detento passa por aqui para ser **fichado**, e cada um rende dinheiro.', position: 'top' },
    { text: 'Aqui também cada **item** se compra à parte: **mesas** ficham mais gente, **policiais** fazem mais escoltas e **equipamentos** pagam mais.', position: 'top' },
    { text: 'Toque aqui para comprar a melhoria **mais barata**.', highlightTarget: 'item-upgrade', advance: 'tap', position: 'top' }),
  step('first_cells', 'screen',
    { text: 'Os detentos esperam aqui até a **transferência**, que rende dinheiro.', position: 'top' },
    { text: 'Sem **cama livre**, a fila para. Toque aqui para pôr mais uma cama nesta cela.', highlightTarget: 'item-upgrade', advance: 'tap', position: 'top' }),
  step('first_fleet', 'screen',
    { text: 'Estas são as suas **viaturas**, Chefe. Vamos mandar uma para a rua: toque em **Patrulha**.', highlightTarget: 'tab-patrol', advance: 'tap', position: 'top' },
    { text: 'Escolha a viatura e quem vai nela. Pode tocar em quem eu **indicar**.', highlightTarget: 'team', advance: 'ready', position: 'top' },
    { text: 'Tudo pronto! Toque em **INICIAR PATRULHA**. Ela se repete sozinha até a equipe cansar.', highlightTarget: 'patrol-start', advance: 'tap', position: 'top' }),
  step('first_staff', 'screen',
    { text: 'Esta é a sua **equipe**, Chefe. Toque em um cartão para ver a ficha. Com **fichas** suficientes, a pessoa sobe de estrela.', highlightTarget: 'staff-card', position: 'bottom' },
    { text: 'Precisa de mais gente? Toque em **Contrate mais!**', highlightTarget: 'staff-hire', advance: 'tap', position: 'top' }),
  step('first_hire', 'screen',
    { text: 'Estes são os **candidatos**, Chefe. Toque em **Contratar**: o pagamento é único.', highlightTarget: 'hire', advance: 'tap', position: 'bottom' }),
  step('first_kitchen', 'screen',
    { text: 'Na **Cozinha**, quem está cansado recupera a **energia** mais rápido. Toque em **Descanso** para mandar alguém.', highlightTarget: 'tab-rest', advance: 'tap', position: 'top' }),
  step('first_gym', 'screen',
    { text: 'Na **Academia**, a equipe ganha **força**. Toque em **Treino** para escolher quem treina. Durante o treino, a pessoa não sai em missão.', highlightTarget: 'tab-training', advance: 'tap', position: 'top' }),
  step('first_armory', 'screen',
    { text: 'O **Arsenal** aumenta a **chance de sucesso** das operações e evita feridos.', position: 'top' },
    { text: 'Toque aqui para comprar a **melhoria** mais barata.', highlightTarget: 'item-upgrade', advance: 'tap', position: 'top' }),
  step('first_infirmary', 'screen',
    { text: 'Quem se fere em operação vem para cá e volta mais cedo. Toque em **Pacientes** para ver quem está nos leitos.', highlightTarget: 'tab-patients', advance: 'tap', position: 'top' }),
  step('first_forensic_lab', 'screen',
    { text: 'O **Laboratório** acelera as **investigações** dos casos. Ele trabalha sozinho, Chefe!', position: 'top' }),
  step('first_radio_center', 'screen',
    { text: 'A **Central de Rádio** cuida dos chamados **tranquilos** que você não atender a tempo. Os **perigosos** ainda dependem de você, Chefe!', position: 'top' }),
  step('first_evidence', 'screen',
    { text: 'Aqui guardamos o que a polícia **apreende**. Toque em **Apreensões** para ver o que há e fazer o **leilão**.', highlightTarget: 'tab-seizures', advance: 'tap', position: 'top' }),
  step('first_detectives', 'screen',
    { text: 'Os **detetives** acham mais **pistas** de Procurados e aceleram as **investigações**. Eles trabalham sozinhos, Chefe!', position: 'top' }),
  step('first_lead', 'screen',
    { text: 'Cada setor pode ter um **Chefe do Setor**, que melhora o trabalho ali. Toque aqui para escolher.', highlightTarget: 'lead', advance: 'tap', position: 'top' },
    { text: 'Toque em **Alocar** na pessoa certa. Ela **não sai** em missões enquanto comanda. Se preferir, deixe para depois.', highlightTarget: 'lead-choose', position: 'top' }),
] as const;

export type TutorialStepId = (typeof TUTORIAL_STEPS)[number]['id'];
export const TUTORIAL_STEP_IDS: readonly TutorialStepId[] = TUTORIAL_STEPS.map((s) => s.id);
export const tutorialStep = (id: TutorialStepId): TutorialStep => TUTORIAL_STEPS.find((s) => s.id === id)!;

/** Passo da primeira visita a cada painel. A Sala do Chefe se apresenta pelo telefone. */
export const SECTOR_STEP: Partial<Record<SectorId, TutorialStepId>> = {
  reception: 'first_reception', booking: 'first_booking', cells: 'first_cells', patio: 'first_fleet',
  kitchen: 'first_kitchen', gym: 'first_gym', armory: 'first_armory', infirmary: 'first_infirmary', forensic_lab: 'first_forensic_lab',
  radio_center: 'first_radio_center', evidence: 'first_evidence', detectives: 'first_detectives',
};
