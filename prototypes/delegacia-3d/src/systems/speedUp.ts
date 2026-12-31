// PROTOTYPE - NOT FOR PRODUCTION
/** Concluir agora: gemas encerram a espera de casos, capturas, chamados, descansos, treinos e recuperações. Obras ficam em construction.ts; a oficina, em fleetStore.ts. */
import { gemsToFinish } from '../config/monetization.ts';
import { useCaseStore } from '../store/caseStore.ts';
import { useDispatchStore } from '../store/dispatchStore.ts';
import { useGameStore } from '../store/gameStore.ts';
import { useStaffStore } from '../store/staffStore.ts';
import { useWantedStore } from '../store/wantedStore.ts';
import { fail, OK, type Result } from './result.ts';

/** Cobra pelo tempo que falta. Devolve as gemas gastas; null = não havia espera ou saldo. */
function charge(endsAt: number | null | undefined, now: number): number | null {
  if (!endsAt || endsAt <= now) return null;
  const gems = gemsToFinish(endsAt, now);
  return useGameStore.getState().spend({ gems }) ? gems : null;
}
const refused = () => fail('Gemas insuficientes ou espera já encerrada.');

/** Compra tempo, não sucesso: `gems` fica no registro para voltar se a etapa falhar. */
export function finishStepWithGems(id: string, now = Date.now(), random: () => number = Math.random): Result {
  const running = useCaseStore.getState().records.find((r) => r.id === id)?.running;
  const gems = charge(running?.endsAt, now);
  if (!running || gems === null) return refused();
  useCaseStore.setState((s) => ({ records: s.records.map((r) => (r.id === id ? { ...r, running: { ...running, endsAt: now, gems } } : r)) }));
  useCaseStore.getState().advanceCases(now, random);
  return OK;
}

/** O mesmo para uma parte da captura. */
export function finishOperationWithGems(id: string, now = Date.now(), random: () => number = Math.random): Result {
  const record = useWantedStore.getState().records[id];
  const gems = charge(record?.running?.endsAt, now);
  if (!record?.running || gems === null) return refused();
  const running = { ...record.running, endsAt: now, gems };
  useWantedStore.setState((s) => ({ records: { ...s.records, [id]: { ...record, running } } }));
  useWantedStore.getState().advanceWanted(now, random);
  return OK;
}

/** Chamado com a equipe na rua. */
export function finishCallWithGems(id: string, now = Date.now(), random: () => number = Math.random): Result {
  const call = useDispatchStore.getState().calls.find((c) => c.id === id && c.status === 'active');
  if (!call || charge(call.endsAt, now) === null) return refused();
  useDispatchStore.setState((s) => ({ calls: s.calls.map((c) => (c.id === id ? { ...c, endsAt: now } : c)) }));
  useDispatchStore.getState().advanceDispatch(now, random);
  return OK;
}

/** Descanso, treino ou recuperação. */
export function finishStaffWithGems(id: string, now = Date.now()): Result {
  const member = useStaffStore.getState().members[id];
  if (!member || charge(member.busyUntil, now) === null) return refused();
  useStaffStore.setState((s) => ({ members: { ...s.members, [id]: { ...member, busyUntil: now } } }));
  useStaffStore.getState().advanceStaff(now);
  return OK;
}
