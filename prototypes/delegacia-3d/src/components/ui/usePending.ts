// PROTOTYPE - NOT FOR PRODUCTION
import { casesToStart, useCaseStore, waitingCases } from '../../store/caseStore.ts';
import { useFleetStore } from '../../store/fleetStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { useStaffStore } from '../../store/staffStore.ts';
import { readyWanted, useWantedStore, wantedToStart } from '../../store/wantedStore.ts';

/** Casos e capturas parados até o jogador agir. É o que acende o `?`: azul se já dá para enviar a equipe, laranja se falta algo antes. */
export function usePending() {
  // Sala, equipe, frota e reputação mudam o que dá para começar.
  const hasOffice = useMapStore((s) => s.zones).some((z) => z.id === 'chief_office' && z.isUnlocked);
  useStaffStore((s) => s.members);
  useFleetStore((s) => s.vehicles);
  const reputation = useGameStore((s) => s.reputation);
  const records = useCaseStore((s) => s.records);
  const targets = useWantedStore((s) => s.records);
  const cases = waitingCases(records);
  const wanted = hasOffice ? readyWanted(targets, reputation) : [];
  const readyCases = casesToStart(records);
  const readyTargets = wantedToStart(targets, reputation);
  return { cases, wanted, readyCases, readyTargets, count: cases.length + wanted.length, stuck: readyCases.length + readyTargets.length === 0 };
}
