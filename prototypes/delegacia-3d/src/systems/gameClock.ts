// PROTOTYPE - NOT FOR PRODUCTION
import type { SupportSlotId } from '../config/zones.ts';
import { casesToStart, newCases, useCaseStore } from '../store/caseStore.ts';
import { useDailyStore } from '../store/dailyStore.ts';
import { useDebugStore } from '../store/debugStore.ts';
import { useDispatchStore } from '../store/dispatchStore.ts';
import { useFleetStore } from '../store/fleetStore.ts';
import { useMapStore } from '../store/mapStore.ts';
import { useStaffStore } from '../store/staffStore.ts';
import { useWantedStore, wantedToStart } from '../store/wantedStore.ts';

/** Conclui tudo o que venceu até `now`. Usa o relógio real, então também vale para o tempo com o jogo fechado. */
export function advanceAll(now = Date.now(), random: () => number = Math.random) {
  useMapStore.getState().finishBuilds(now);
  useStaffStore.getState().advanceStaff(now);
  useFleetStore.getState().advanceFleet(now);
  useDispatchStore.getState().advanceDispatch(now, random);
  useCaseStore.getState().advanceCases(now, random);
  useWantedStore.getState().advanceWanted(now, random);
  // Patrulhas antigas podem ter deixado descansos e reparos que também já venceram.
  useStaffStore.getState().advanceStaff(now);
  useFleetStore.getState().advanceFleet(now);
  const { records } = useCaseStore.getState();
  const toDecide = newCases(records).length + casesToStart(records).length + wantedToStart(useWantedStore.getState().records).length;
  useDispatchStore.getState().ringWhenQuiet(toDecide > 0, now, random);
  // Por último: o que acabou com o jogo fechado ainda vale para as tarefas em que começou.
  useDailyStore.getState().advanceDaily(now, random);
}

/** Confere uma vez por segundo. Devolve a função que desliga. */
export function startClock(): () => void {
  advanceAll();
  const timer = setInterval(() => advanceAll(), 1000);
  return () => clearInterval(timer);
}

/** Acelerador de testes: vale para o que começar depois e encurta ou alonga o que já está correndo. */
export function changeTimeScale(scale: number, now = Date.now()) {
  const { timeScale, setTimeScale } = useDebugStore.getState();
  const ratio = timeScale / scale;
  const at = (time: number) => (time > now ? Math.round(now + (time - now) * ratio) : time);
  const maybe = (time: number | null) => (time === null ? null : at(time));
  setTimeScale(scale);

  const map = useMapStore.getState();
  map.zones.forEach(({ id, slot, readyAt }) => {
    if (readyAt) map.setWork(id, at(readyAt));
    if (slot?.readyAt || slot?.upgrades) map.setSlot(id as SupportSlotId, {
      ...slot, readyAt: maybe(slot.readyAt), ...(slot.upgrades && { upgrades: Object.fromEntries(Object.entries(slot.upgrades).map(([e, time]) => [e, at(time)])) }),
    });
  });
  useStaffStore.setState((s) => ({
    members: Object.fromEntries(Object.entries(s.members).map(([id, m]) => [id, { ...m, busyUntil: maybe(m.busyUntil) }])),
  }));
  useFleetStore.setState((s) => ({ vehicles: s.vehicles.map((v) => ({ ...v, busyUntil: maybe(v.busyUntil) })) }));
  useDispatchStore.setState((s) => ({
    nextCallAt: at(s.nextCallAt),
    patrols: s.patrols.map((p) => ({ ...p, endsAt: at(p.endsAt) })),
    calls: s.calls.map((c) => ({ ...c, endsAt: at(c.endsAt) })),
  }));
  useWantedStore.setState((s) => ({
    records: Object.fromEntries(Object.entries(s.records).map(([id, r]) => [id, { ...r, running: r.running && { ...r.running, endsAt: at(r.running.endsAt) } }])),
  }));
  useCaseStore.setState((s) => ({
    nextCaseAt: at(s.nextCaseAt),
    records: s.records.map((r) => ({ ...r, decideBy: maybe(r.decideBy), running: r.running && { ...r.running, endsAt: at(r.running.endsAt) } })),
  }));
}
