// PROTOTYPE - NOT FOR PRODUCTION
import { CHAPTERS, type Chapter } from '../config/chapters.ts';
import type { SlotState, SupportSlotId, ZoneId } from '../config/zones.ts';
import { useCaseStore } from '../store/caseStore.ts';
import { useDailyStore } from '../store/dailyStore.ts';
import { useDispatchStore } from '../store/dispatchStore.ts';
import { useFleetStore } from '../store/fleetStore.ts';
import { useGameStore } from '../store/gameStore.ts';
import { sectorOpen, useMapStore } from '../store/mapStore.ts';
import { useMissionStore } from '../store/missionStore.ts';
import { useMonetizationStore } from '../store/monetizationStore.ts';
import { useNpcStore } from '../store/npcStore.ts';
import { useOfflineStore } from '../store/offlineStore.ts';
import { useRewardStore } from '../store/rewardStore.ts';
import { useSeizureStore } from '../store/seizureStore.ts';
import { useStaffStore } from '../store/staffStore.ts';
import { useTutorialStore } from '../store/tutorialStore.ts';
import { chapterNews, useWantedStore } from '../store/wantedStore.ts';
import { parseSave, SAVE_VERSION, type SaveData } from './saveFormat.ts';

/** A chave não muda com o formato: `version`, dentro do save, diz qual é. */
export const SAVE_KEY = 'police_department_tycoon_save_v1';
/** Ligação com o save da nuvem (`accountStore`). Vale só junto do save do aparelho. */
export const LINK_KEY = 'police_department_tycoon_cloud_link';
/** Espera entre a mudança e a gravação (ms). Várias mudanças seguidas viram uma gravação só. */
const SAVE_DELAY = 1000;

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Fotografia do progresso. Pessoas e viatura da cena não são salvas: recomeçam ao abrir. */
export function snapshot(): SaveData {
  const game = useGameStore.getState();
  const { zones } = useMapStore.getState();
  const { activeMissions, completed, rounds } = useMissionStore.getState();
  const { chapter, money, gems, reputation, orderPoints, xp, receptionLevel, bookingLevel, roomItems, beds, served, transferred, earned, calls: callsDone, patrols: patrolsDone } = game;
  const { members, wildcardTokens } = useStaffStore.getState();
  const { vehicles, nextVehicle, extraBays } = useFleetStore.getState();
  const { patrols, calls, nextCallAt, nextId, recentCalls } = useDispatchStore.getState();
  const { records, nextCaseAt, tierSeen, clueDue } = useCaseStore.getState();
  const { records: wantedRecords, spareClues } = useWantedStore.getState();
  const { items, nextId: nextItem } = useSeizureStore.getState();
  const { day, used } = useMonetizationStore.getState();
  const { day: dailyDay, tasks, totals, streak, welcome } = useDailyStore.getState();
  const { money: offlineMoney, ms } = useOfflineStore.getState();
  const { completedStepIds, tutorialEnabled } = useTutorialStore.getState();
  return {
    version: SAVE_VERSION,
    chapter, money, gems, reputation, orderPoints, xp, receptionLevel, bookingLevel, roomItems, beds, served, transferred, earned, calls: callsDone, patrols: patrolsDone,
    unlockedZones: zones.filter((z) => z.isUnlocked && !z.unlockedByDefault && !z.slot).map((z) => z.id),
    slots: Object.fromEntries(zones.flatMap((z) => (z.slot?.owned ? [[z.id, z.slot]] : []))),
    works: Object.fromEntries(zones.flatMap((z) => (z.readyAt ? [[z.id, z.readyAt]] : []))),
    missions: { activeMissions, completed, rounds },
    staff: { members, wildcardTokens }, fleet: { vehicles, nextVehicle, extraBays },
    dispatch: { patrols, calls, nextCallAt, nextId, recentCalls }, cases: { records, nextCaseAt, tierSeen, clueDue },
    wanted: { records: wantedRecords, spareClues }, seizures: { items, nextId: nextItem }, ads: { day, used },
    daily: { day: dailyDay, tasks, totals, streak, welcome },
    offline: { money: offlineMoney, ms },
    tutorial: { completedStepIds, tutorialEnabled },
  };
}

/** Libera quem ficou ocupado sem tarefa e cancela tarefas sem equipe. Só acontece com save remendado. */
function reconcile() {
  const staff = useStaffStore.getState();
  const fleet = useFleetStore.getState();
  const dispatch = useDispatchStore.getState();
  const cases = useCaseStore.getState();
  const wanted = useWantedStore.getState();
  const ready = (officerIds: readonly string[], vehicleId: string | null, staffStatus: string, vehicleStatus: string) =>
    officerIds.every((id) => staff.members[id].status === staffStatus)
    && (vehicleId === null || fleet.vehicles.some((v) => v.id === vehicleId && v.status === vehicleStatus));

  const patrols = dispatch.patrols.filter((p) => ready(p.officerIds, p.vehicleId, 'patrolling', 'on_patrol'));
  const calls = dispatch.calls.filter((c) => c.status === 'open' || ready(c.officerIds, c.vehicleId, 'on_call', 'on_call'));
  const records = cases.records.map((r) =>
    (r.running && !ready(r.running.officerIds, r.running.vehicleId, 'in_operation', 'in_operation') ? { ...r, running: null } : r));
  dispatch.resetDispatch({ ...dispatch, patrols, calls });
  cases.resetCases({ ...cases, records });
  const wantedRecords = Object.fromEntries(Object.entries(wanted.records).map(([id, r]) =>
    [id, r.running && !ready(r.running.officerIds, r.running.vehicleId, 'in_operation', 'in_operation') ? { ...r, running: null } : r]));
  wanted.resetWanted({ ...wanted, records: wantedRecords });

  const tasks = [...patrols, ...calls, ...[...records, ...Object.values(wantedRecords)].flatMap((r) => (r.running ? [r.running] : []))];
  const busyStaff = new Set(tasks.flatMap((t) => t.officerIds));
  const busyVehicles = new Set(tasks.map((t) => t.vehicleId));
  staff.release(Object.values(staff.members)
    .filter((m) => m.status !== 'idle' && m.busyUntil === null && !busyStaff.has(m.id)
      && !(m.assignedSectorId && sectorOpen(m.assignedSectorId))).map((m) => m.id), 0);
  fleet.resetFleet({
    ...fleet,
    vehicles: fleet.vehicles.map((v) => (v.status !== 'maintenance' && v.status !== 'parked' && !busyVehicles.has(v.id) ? { ...v, status: 'parked' } : v)),
  });
}

/** Conta o que mudou a quem jogava com os preços antigos. Aparece uma vez: o próximo save já é do formato novo. */
function announcePrices({ from, to }: NonNullable<SaveData['repriced']>) {
  const money = (n: number) => `$${n.toLocaleString('pt-BR')}`;
  useRewardStore.getState().showReward({
    icon: 'cash', title: 'TUDO MAIS BARATO', subtitle: 'O jogo mudou desde a sua última visita', notes: '', noAd: true,
    items: [
      { kind: 'news', icon: 'build', title: 'Preços menores', text: `Salas, melhorias e contratações custam bem menos.${to < from ? ` A renda também mudou, então o seu dinheiro foi convertido: ${money(from)} virou ${money(to)}, e agora compra mais.` : ''}` },
      { kind: 'news', icon: 'strength', title: 'Equipe forte resolve mais rápido', text: 'A força dos policiais agora encurta chamados, casos e capturas.' },
      { kind: 'news', icon: 'folder', title: 'Trabalho que vale a pena', text: 'Chamados, casos e capturas pagam muito mais.' },
    ],
  });
}

/** Conta a quem já tinha terminado a história que ela continua. */
function announceChapter(chapter: Chapter) {
  const { gang, intro } = CHAPTERS[chapter];
  useRewardStore.getState().showReward({
    icon: 'siren', title: 'A HISTÓRIA CONTINUA', subtitle: gang, notes: '', noAd: true,
    items: [{ kind: 'news', icon: 'night', title: `Capítulo ${chapter}`, text: intro }, ...chapterNews((chapter - 1) as Chapter, chapter)],
  });
}

let loads = 0;
/** Quantas vezes um save foi carregado ou zerado: quem compara antes e depois sabe que não foi o jogador. */
export const loadCount = () => loads;

/** Põe o jogo inteiro no ponto salvo; sem dados, no começo. */
export function applySave(data: SaveData | null) {
  loads++;
  const map = useMapStore.getState();
  map.resetMap();
  data?.unlockedZones.forEach(map.unlockZone);
  if (data) (Object.entries(data.slots) as [SupportSlotId, SlotState][]).forEach(([id, slot]) => map.setSlot(id, slot));
  (Object.entries(data?.works ?? {}) as [ZoneId, number][]).forEach(([id, readyAt]) => map.setWork(id, readyAt));
  useGameStore.getState().resetGame(data ?? undefined);
  useStaffStore.getState().resetStaff(data?.staff);
  useFleetStore.getState().resetFleet(data?.fleet);
  useDispatchStore.getState().resetDispatch(data?.dispatch);
  useCaseStore.getState().resetCases(data?.cases);
  useWantedStore.getState().resetWanted(data?.wanted);
  useSeizureStore.getState().resetSeizures(data?.seizures);
  useMonetizationStore.getState().resetAds(data?.ads);
  useRewardStore.getState().resetRewards();
  if (data?.repriced) announcePrices(data.repriced);
  if (data?.continued) announceChapter(data.chapter);
  useOfflineStore.getState().resetOffline(data?.offline);
  useTutorialStore.getState().loadTutorial(data?.tutorial);
  reconcile();
  useNpcStore.getState().resetNpcs();
  // Por último: as missões olham todos os outros.
  useMissionStore.getState().restoreMissions(data?.missions);
  useDailyStore.getState().resetDaily(data?.daily);
}

/** Com o armazenamento bloqueado ou cheio, o jogo segue sem salvar. */
function attempt<T>(action: () => T): T | null {
  try {
    return action();
  } catch (error) {
    console.warn('Não foi possível acessar o save.', error);
    return null;
  }
}

/** `localStorage` pode lançar erro só de ser lido, quando o navegador bloqueia dados do site. */
export const browserStorage = () => attempt(() => window.localStorage);

let timer: ReturnType<typeof setTimeout> | undefined;

function cancelPending() {
  clearTimeout(timer);
  timer = undefined;
}

/** Carrega o save e passa a gravar sozinho. Devolve a função que desliga. */
export function startPersistence(storage: Store | null = browserStorage()): () => void {
  if (!storage) return () => {};
  const saved = parseSave(attempt(() => storage.getItem(SAVE_KEY)));
  let last = '';
  if (saved) {
    applySave(saved);
    last = JSON.stringify(snapshot());
    if (saved.savedAt) useOfflineStore.getState().addAway(Date.now() - saved.savedAt);
  } else {
    last = JSON.stringify(snapshot());
    attempt(() => storage.removeItem(LINK_KEY));
  }

  const isHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';
  /** Desde quando a aba está escondida. O mapa para de rodar nela, então esse tempo também conta como ausência. */
  let hiddenAt = isHidden() ? Date.now() : null;
  const save = () => {
    cancelPending();
    const text = JSON.stringify(snapshot());
    if (text === last) return;
    last = text;
    // A hora fica fora da comparação: sozinha, não é motivo para gravar.
    attempt(() => storage.setItem(SAVE_KEY, JSON.stringify({ ...JSON.parse(text), savedAt: hiddenAt ?? Date.now() })));
  };
  // Não reinicia a contagem a cada mudança: com dinheiro entrando sem parar, nunca salvaria.
  const schedule = () => { timer ??= setTimeout(save, SAVE_DELAY); };
  const stops = [useGameStore, useMapStore, useMissionStore, useStaffStore, useFleetStore, useDispatchStore, useCaseStore, useWantedStore, useMonetizationStore, useOfflineStore, useTutorialStore, useDailyStore]
    .map((store) => store.subscribe(schedule));
  // Fechar a aba ou trocar de app no celular não pode perder o último segundo.
  const onVisibility = () => {
    if (isHidden()) {
      hiddenAt ??= Date.now();
      last = '';
    } else if (hiddenAt !== null) {
      useOfflineStore.getState().addAway(Date.now() - hiddenAt);
      hiddenAt = null;
    }
    save();
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
  return () => {
    cancelPending();
    stops.forEach((stop) => stop());
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
  };
}

/** Apaga o save e recomeça o jogo. */
export function resetSave(storage: Store | null = browserStorage()) {
  applySave(null);
  cancelPending();
  if (storage) attempt(() => { storage.removeItem(SAVE_KEY); storage.removeItem(LINK_KEY); });
}

/** Troca o progresso pelo da nuvem e já o grava no aparelho. Falso, sem mudar nada, se não der para ler. */
export function restoreSave(text: string, savedAt: number, storage: Store | null = browserStorage()): boolean {
  const data = parseSave(text);
  if (!data) return false;
  applySave(data);
  useOfflineStore.getState().addAway(Date.now() - savedAt);
  cancelPending();
  if (storage) attempt(() => storage.setItem(SAVE_KEY, JSON.stringify({ ...snapshot(), savedAt: Date.now() })));
  return true;
}
