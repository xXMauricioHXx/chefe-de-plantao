// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { tutorialStep, type TutorialStepId } from '../config/tutorialSteps.ts';

/** Parte salva. */
export interface TutorialData {
  completedStepIds: readonly TutorialStepId[];
  tutorialEnabled: boolean;
}

export interface TutorialState extends TutorialData {
  activeStepId: TutorialStepId | null;
  currentMessageIndex: number;
  /** Passos à espera do atual. */
  queue: readonly TutorialStepId[];
  /** Fala em que parou um passo que cedeu a vez. */
  paused: Partial<Record<TutorialStepId, number>>;
  /** Mostra o passo, ou o põe na fila. Um passo já concluído nunca volta. */
  triggerStep: (id: TutorialStepId) => void;
  /** Próxima fala; na última, conclui o passo. */
  nextMessage: () => void;
  /** Vai para outra fala do passo atual, quando o jogador se adianta ou volta atrás. */
  goToMessage: (index: number) => void;
  completeStep: () => void;
  /** Conclui sem mostrar o resto das falas. */
  skipStep: () => void;
  /** A tela do passo fechou: o que estava à vista fica concluído, e o que nem apareceu espera a próxima visita. */
  leaveScreen: (id: TutorialStepId) => void;
  /** Liga ou desliga todas as falas, sem esquecer as já vistas. */
  setTutorialEnabled: (enabled: boolean) => void;
  /** Esquece tudo: todos os passos voltam a valer. */
  resetTutorial: () => void;
  loadTutorial: (data?: TutorialData) => void;
}

const isScreen = (id: TutorialStepId) => tutorialStep(id).trigger === 'screen';
const idle = { activeStepId: null, currentMessageIndex: 0, queue: [], paused: {} };

export const useTutorialStore = create<TutorialState>()((set, get) => ({
  completedStepIds: [], tutorialEnabled: true, ...idle,
  triggerStep: (id) => {
    const { tutorialEnabled, completedStepIds, activeStepId, queue } = get();
    if (!tutorialEnabled || completedStepIds.includes(id) || activeStepId === id || queue.includes(id)) return;
    if (!activeStepId) set({ activeStepId: id, currentMessageIndex: 0 });
    // A tela aberta passa na frente, e a fala de evento continua depois. O chefe de setor não: ele interromperia um passo a passo no meio.
    else if (isScreen(id) && !isScreen(activeStepId) && id !== 'first_lead') {
      set((s) => ({ activeStepId: id, currentMessageIndex: 0, queue: [activeStepId, ...queue], paused: { ...s.paused, [activeStepId]: s.currentMessageIndex } }));
    }
    else set({ queue: [...queue, id] });
  },
  nextMessage: () => {
    const { activeStepId, currentMessageIndex } = get();
    if (!activeStepId) return;
    if (currentMessageIndex + 1 < tutorialStep(activeStepId).messages.length) set({ currentMessageIndex: currentMessageIndex + 1 });
    else get().completeStep();
  },
  goToMessage: (index) => set({ currentMessageIndex: index }),
  completeStep: () => {
    const { activeStepId, completedStepIds, queue, paused } = get();
    if (!activeStepId) return;
    // As missões vêm antes dos outros eventos: são elas que levam o jogador da primeira tela de volta ao mapa.
    const next = queue.find(isScreen) ?? queue.find((q) => q === 'first_missions') ?? queue[0] ?? null;
    set({ completedStepIds: [...completedStepIds, activeStepId], activeStepId: next, currentMessageIndex: (next && paused[next]) ?? 0, queue: queue.filter((q) => q !== next) });
  },
  skipStep: () => get().completeStep(),
  leaveScreen: (id) => {
    if (get().queue.includes(id)) set((s) => ({ queue: s.queue.filter((q) => q !== id) }));
    if (get().activeStepId === id) get().completeStep();
  },
  setTutorialEnabled: (tutorialEnabled) => set({ tutorialEnabled, ...idle }),
  resetTutorial: () => set({ completedStepIds: [], tutorialEnabled: true, ...idle }),
  loadTutorial: (data) => set({ completedStepIds: data?.completedStepIds ?? [], tutorialEnabled: data?.tutorialEnabled ?? true, ...idle }),
}));
