// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect } from 'react';
import type { TutorialStepId } from '../../config/tutorialSteps.ts';
import { newCases, useCaseStore } from '../../store/caseStore.ts';
import { useDailyStore, welcomeReady } from '../../store/dailyStore.ts';
import { useDispatchStore } from '../../store/dispatchStore.ts';
import { missingRequirement, useGameStore } from '../../store/gameStore.ts';
import { missionStatus, useMissionStore } from '../../store/missionStore.ts';
import { dayOf } from '../../store/monetizationStore.ts';
import { useStaffStore } from '../../store/staffStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { useTutorialStore } from '../../store/tutorialStore.ts';
import { useWantedStore } from '../../store/wantedStore.ts';

/** Passo de uma tela: dispara ao abrir. `open` serve para uma tela dentro de outra. */
export function useTutorialStep(id: TutorialStepId | undefined, open = true) {
  useEffect(() => {
    if (!id || !open) return;
    useTutorialStore.getState().triggerStep(id);
    return () => useTutorialStore.getState().leaveScreen(id);
  }, [id, open]);
}

/** Passos de eventos do jogo. Olham o estado, e não o instante: valem também para quem carrega um save. */
export function useTutorialEvents() {
  const completed = useTutorialStore((s) => s.completedStepIds);
  const enabled = useTutorialStore((s) => s.tutorialEnabled);
  const radio = useDispatchStore((s) => s.calls.some((c) => c.status === 'open'));
  const office = useMapStore((s) => s.zones.some((z) => z.id === 'chief_office' && z.isUnlocked));
  const phone = useCaseStore((s) => newCases(s.records).length > 0) && office;
  const clue = useWantedStore((s) => s.spareClues > 0 || Object.values(s.records).some((r) => r.clues > 0)) && office;
  const zones = useMapStore((s) => s.zones);
  const members = useStaffStore((s) => s.members);
  const missions = useMissionStore((s) => s.activeMissions);
  const claimable = useGameStore((game) => missions.some((m) => missionStatus(m, { game, zones, members }).done));
  const gift = useDailyStore((s) => welcomeReady(s, dayOf(Date.now())));
  const slot = useMapStore((s) => s.zones.find((z) => z.id === 'slot_1')!);
  const slotReady = useGameStore((s) => !slot.slot!.owned && missingRequirement(slot, s) === null);
  useEffect(() => {
    const { triggerStep } = useTutorialStore.getState();
    triggerStep('welcome');
    // Um de cada vez, depois da primeira visita à Recepção.
    if (completed.includes('first_reception')) triggerStep('first_missions');
    if (claimable) triggerStep('first_claim');
    if (completed.includes('first_claim')) triggerStep('first_guide');
    if (gift && completed.includes('first_guide')) triggerStep('first_daily');
    if (radio) triggerStep('first_radio');
    if (phone) triggerStep('first_chief_office');
    if (clue) triggerStep('first_wanted');
    if (slotReady) triggerStep('first_support_slot');
  }, [completed, enabled, radio, phone, clue, slotReady, claimable, gift]);
}
