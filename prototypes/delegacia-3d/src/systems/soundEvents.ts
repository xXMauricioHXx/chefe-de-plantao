// PROTOTYPE - NOT FOR PRODUCTION
/** Descobre que som tocar comparando o jogo de antes com o de agora. As regras do jogo não sabem que existe som. */
import { SOUND_IDS, type SoundId } from '../config/sounds.ts';
import { WANTED } from '../config/wanted.ts';
import { newCases, useCaseStore } from '../store/caseStore.ts';
import { useDailyStore } from '../store/dailyStore.ts';
import { useDispatchStore } from '../store/dispatchStore.ts';
import { useGameStore } from '../store/gameStore.ts';
import { runningWorks, useMapStore } from '../store/mapStore.ts';
import { useMissionStore } from '../store/missionStore.ts';
import { useNoticeStore } from '../store/noticeStore.ts';
import { useOfflineStore } from '../store/offlineStore.ts';
import { useRewardStore } from '../store/rewardStore.ts';
import { useWantedStore } from '../store/wantedStore.ts';
import { loadCount } from './persistence.ts';

const BOSS_ICONS = new Set(WANTED.filter((w) => w.role === 'boss').map((w) => `wanted_${w.id}`));

/** O som de uma tela de prêmio, pelo ícone dela. */
function rewardSound(icon: string): SoundId {
  if (BOSS_ICONS.has(icon)) return 'boss';
  if (icon.startsWith('wanted_')) return 'caught';
  return icon === 'trophy' ? 'mission' : 'success';
}

/** Só o que faz barulho quando muda. */
export function hearing() {
  const { money, gems } = useGameStore.getState();
  const { completed, rounds } = useMissionStore.getState();
  const { tasks, welcome } = useDailyStore.getState();
  const { calls, patrols } = useDispatchStore.getState();
  const { records: cases } = useCaseStore.getState();
  const { records: wanted } = useWantedStore.getState();
  return {
    loads: loadCount(), money, gems,
    works: runningWorks(useMapStore.getState().zones),
    claims: completed.length + rounds.reduce((sum, n) => sum + n, 0) + tasks.filter((t) => t.claimed).length + welcome.got,
    offline: useOfflineStore.getState().money,
    rewards: useRewardStore.getState().rewards.map(({ id, icon }) => ({ id, sound: rewardSound(icon) })),
    fails: useNoticeStore.getState().notices.filter((n) => n.icon === 'fail').map((n) => n.id),
    /** O que toca o telefone: chamados e casos à espera. */
    ringing: [...calls.filter((c) => c.status === 'open').map((c) => c.id), ...newCases(cases).map((c) => `case ${c.id}`)],
    /** Equipes em patrulha ou chamado. */
    street: [...patrols.map((p) => p.id), ...calls.filter((c) => c.status === 'active').map((c) => c.id)],
    /** Equipes em casos e capturas. */
    teams: [
      ...cases.filter((c) => c.running).map((c) => `case ${c.id}`), ...Object.keys(wanted).filter((id) => wanted[id].running).map((id) => `wanted ${id}`),
    ],
  };
}
export type Hearing = ReturnType<typeof hearing>;

/** Houve algo em `now` que não havia em `before`? */
const added = <T>(before: readonly T[], now: readonly T[]) => now.some((x) => !before.includes(x));

/** O som mais importante entre dois momentos, ou null. `acted` = o jogador tocou na tela entre os dois; `extra` = o que a tela já sabe (toque, abrir, negado). */
export function soundFor(before: Hearing, now: Hearing, acted: boolean, extra: readonly SoundId[] = []): SoundId | null {
  const heard = new Set<SoundId>(extra);
  // Um save acabou de ser carregado: tudo mudou, mas nada aconteceu.
  if (before.loads === now.loads) {
    now.rewards.filter((r) => !before.rewards.some((b) => b.id === r.id)).forEach((r) => heard.add(r.sound));
    if (added(before.fails, now.fails)) heard.add('fail');
    if (added(before.ringing, now.ringing)) heard.add('phone');
    if (now.works < before.works) heard.add('built');
    if (added(before.street, now.street)) heard.add('siren');
    if (added(before.teams, now.teams)) heard.add('radio');
    if (now.claims > before.claims || (before.offline > 0 && now.offline === 0) || before.rewards.some((b) => !now.rewards.some((r) => r.id === b.id))) heard.add('coins');
    if (acted && (now.money < before.money || now.gems < before.gems)) heard.add('buy');
  }
  return SOUND_IDS.find((id) => heard.has(id)) ?? null;
}

/** Avisa a cada mudança em algum dos stores ouvidos. Devolve a função que desliga. */
export function onGameChange(listener: () => void) {
  const stores = [useGameStore, useMissionStore, useDispatchStore, useCaseStore, useWantedStore, useMapStore, useDailyStore, useOfflineStore, useRewardStore, useNoticeStore];
  const stops = stores.map((s) => s.subscribe(listener));
  return () => stops.forEach((stop) => stop());
}
