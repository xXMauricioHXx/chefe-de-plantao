// PROTOTYPE - NOT FOR PRODUCTION
import { useState } from 'react';
import { chiefLevel, reputationForChief } from '../../config/economy.ts';
import { MISSION_CATEGORIES, type MissionConfig } from '../../config/missions.ts';
import { newCases, useCaseStore } from '../../store/caseStore.ts';
import { useDispatchStore } from '../../store/dispatchStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { hasRewardScreen, missionStatus, useMissionStore, type MissionStatus } from '../../store/missionStore.ts';
import { readyToEvolve, useStaffStore } from '../../store/staffStore.ts';
import { readyWanted, useWantedStore } from '../../store/wantedStore.ts';
import { ChiefPortrait } from './ChiefPortrait.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { readyTasks, useDailyStore, welcomeActive, welcomeReady } from '../../store/dailyStore.ts';
import { dayOf } from '../../store/monetizationStore.ts';
import { compactDollars, dollars, missionLabel } from './labels.ts';
import { NoticeToast } from './NoticeToast.tsx';
import { usePending } from './usePending.ts';

/** Superfície comum. As peças levam `data-solid`: rótulos do mapa somem enquanto passam por baixo delas. */
const SURFACE = 'pointer-events-auto border border-white/15 bg-slate-900/80';
/** Saldo do topo: cápsula azul-escura com aro claro. */
const PILL = 'wallet pointer-events-auto flex h-10 items-center gap-1 rounded-full pr-2 pl-1 text-sm font-extrabold @min-[350px]:pr-2.5 @min-[350px]:text-[15px] whitespace-nowrap text-white tabular-nums @max-[310px]:h-9 @max-[310px]:pr-2 @max-[310px]:pl-1 @max-[310px]:text-xs';
const COIN = 'h-6 w-6.5 @min-[350px]:h-7 @min-[350px]:w-7.5 @max-[310px]:h-5 @max-[310px]:w-5.5';
const number = (n: number) => n.toLocaleString('pt-BR');

/** Barra de progresso verde, em calha escura. */
const Bar = ({ value }: { value: number }) => <span aria-hidden className="mission-bar"><span style={{ width: `${Math.min(1, value) * 100}%` }} /></span>;

function ChiefBadge() {
  const reputation = useGameStore((s) => s.reputation);
  /** Números longos no topo: letra menor, para não encostar no dinheiro. */
  const tight = useGameStore((s) => s.gems >= 1000 || s.reputation >= 10_000);
  const level = chiefLevel(reputation);
  return (
    <div data-solid className="flex min-w-0 flex-1 items-center gap-2" role="group" aria-label={`Chefe nível ${level}, reputação ${reputation}`}>
      <span className="relative size-11 shrink-0" aria-hidden>
        <ChiefPortrait className="chief size-11 rounded-full" />
        <b className="coin absolute -right-1.5 -bottom-0.5 grid h-5 min-w-5 place-items-center rounded-full px-0.5 text-[11px] leading-none">{level}</b>
      </span>
      <span className="grid max-w-24 min-w-0 flex-1 gap-1 leading-none font-bold text-white @max-[310px]:hidden" aria-hidden>
        <span className={`whitespace-nowrap [text-shadow:0_1px_2px_#000,0_0_2px_#000] ${tight ? 'text-[10px] tracking-tight @min-[350px]:text-[11.5px]' : 'text-xs @min-[350px]:text-[13px]'}`}>Rep. {number(reputation)}</span>
        <span className="flex"><Bar value={(reputation - reputationForChief(level)) / (reputationForChief(level + 1) - reputationForChief(level))} /></span>
      </span>
    </div>
  );
}

/** Um espaço da faixa. O cartão inteiro é um botão: em curso, abre o painel em que ela se cumpre; pronta, paga o prêmio. */
function MissionCard({ slot, status: { mission, progress, done }, onOpen }: { slot: number; status: MissionStatus; onOpen: (mission: MissionConfig) => void }) {
  const claim = useMissionStore((s) => s.claim);
  const [paid, setPaid] = useState<MissionConfig | null>(null);
  const { icon, text } = missionLabel(mission);
  const { money, reputation, gems = 0, wildcards = 0 } = mission.reward;
  /** Palavra que não cabe na linha do cartão no tamanho normal, como Interrogatório. */
  const long = text.split(/[ \u00a0]/).some((word) => word.length > 9);
  const amount = (n: number) => (mission.type === 'earn_money' ? compactDollars(n).replace('$', '') : number(n));
  return (
    <li className="@container relative grid min-w-0 grid-cols-[minmax(0,1fr)]">
      <div data-solid title={mission.title} role="group" aria-label={`${mission.title}: ${progress} de ${mission.target}`}
        className={`mission pointer-events-auto relative grid min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto_auto] gap-1 rounded-xl px-1.5 py-1.5 text-xs @max-[104px]:text-[11px] leading-none text-white ${done ? 'ready' : ''}`}>
        {!done && <button className="absolute inset-0 min-h-0 rounded-xl bg-transparent p-0" aria-label={`Abrir: ${mission.title}`} onClick={() => onOpen(mission)} />}
        {/* Altura de duas linhas sempre: trocar de missão não empurra o que vem abaixo. */}
        <span className="flex min-h-7 min-w-0 items-center gap-1.5">
          <GameIcon name={icon} className={`shrink-0 ${long ? 'size-4.5 @max-[104px]:size-4' : 'size-5 @max-[104px]:size-4.5'}`} />
          <span className={`line-clamp-2 min-w-0 leading-[1.1] font-semibold ${long ? 'text-[10.5px] tracking-tight @max-[104px]:text-[9.5px]' : ''}`}>{text}</span>
        </span>
        {/* after: estende o toque do botão ao cartão inteiro. */}
        {done
          ? (
            <button data-tutorial-id="mission-claim" className="h-4.5 min-h-0 rounded-md bg-[#3d7a2a] p-0 text-[11px] leading-none font-bold after:absolute after:inset-0"
              aria-label={`Resgatar: ${mission.title}`} onClick={() => { if (!hasRewardScreen(mission)) setPaid(mission); claim(slot); }}>RESGATAR</button>
          )
          : <span className="flex h-4.5 items-center gap-1"><Bar value={progress / mission.target} /><b className="text-[11px] @max-[104px]:text-[10px] whitespace-nowrap tabular-nums">{amount(progress)}/{amount(mission.target)}</b></span>}
        <span className={`flex items-center justify-between gap-0.5 font-extrabold ${gems || wildcards ? 'text-[9.5px] tracking-tight @max-[104px]:text-[8.5px]' : 'text-[10.5px] @max-[104px]:text-[9px]'} whitespace-nowrap`}>
          <span className="text-[#7fe07a]">{compactDollars(money)}</span>
          {gems > 0 && <span className="flex items-center"><GameIcon name="gem" label="Gemas" className="size-3" />{gems}</span>}
          {wildcards > 0 && <span className="flex items-center"><GameIcon name="wildcard" label="Fichas coringa" className="size-3" />{wildcards}</span>}
          {reputation > 0 && <span className="mission-rep">+{reputation} Rep</span>}
        </span>
      </div>
      {paid && (
        <span key={paid.id} className="popup pointer-events-none absolute inset-x-0 top-full z-10 mt-1 grid justify-items-center text-base leading-tight" onAnimationEnd={() => setPaid(null)}>
          <span>+{dollars(paid.reward.money)}</span>
          <small className="text-xs text-[#ffd24a]">{paid.reward.reputation > 0 && `+${paid.reward.reputation} Rep`}{!!paid.reward.gems && <> <InlineIcon name="gem" label="Gemas" />{paid.reward.gems}</>}</small>
        </span>
      )}
    </li>
  );
}

/** Três missões, uma por categoria, sempre no mesmo lugar. */
function MissionStrip({ onOpen }: { onOpen: (mission: MissionConfig) => void }) {
  const game = useGameStore();
  const zones = useMapStore((s) => s.zones);
  const members = useStaffStore((s) => s.members);
  const active = useMissionStore((s) => s.activeMissions);
  return (
    // O HUD já tem 12 px de margem; a faixa usa 8.
    <ul className="-mx-1 my-0 grid shrink-0 list-none grid-cols-3 gap-1.5 p-0" data-tutorial-id="missions" aria-label="Missões">
      {active.map((mission, slot) => <MissionCard key={MISSION_CATEGORIES[slot]} slot={slot} status={missionStatus(mission, { game, zones, members })} onOpen={onOpen} />)}
    </ul>
  );
}

/** Quantos itens esperam, no canto do botão. */
const Count = ({ n }: { n: number }) =>
  n > 0 && <b className="absolute -top-1 -left-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-[#d3392c] px-1 text-[11px] leading-none">{n}</b>;

const RAIL = 'dock pointer-events-auto relative grid size-11 place-items-center rounded-xl p-0 text-white';
/** Lateral direita: loja e impulso, que ainda não existem e ficam apagados, o guia, as missões do dia e o atalho para os procurados já localizados. */
function SideRail({ onOpenWanted, onOpenGuide, onOpenDaily }: Pick<GameHudProps, 'onOpenWanted' | 'onOpenGuide' | 'onOpenDaily'>) {
  const daily = useDailyStore();
  const today = dayOf(Date.now());
  // O dinheiro muda a toda hora: assim o presente aparece logo que o dia vira.
  const prizes = useGameStore((s) => readyTasks(daily, s) + (welcomeReady(daily, dayOf(Date.now())) ? 1 : 0));
  const located = useWantedStore((s) => readyWanted(s.records).length);
  return (
    <div className="-mr-1 grid gap-2 self-end">
      {[['cart', 'Loja'], ['bolt', 'Boost 2x']].map(([icon, label]) => (
        <button key={label} data-solid disabled aria-label={`${label}: em breve`} className={`${RAIL} cursor-default`}>
          <GameIcon name={icon} className="size-5.5 opacity-45" />
          <GameIcon name="lock" className="absolute -top-1 -right-1 size-4" />
        </button>
      ))}
      <button data-solid data-tutorial-id="guide" aria-label="Guia dos setores" onClick={onOpenGuide} className={RAIL}><GameIcon name="book" className="size-5.5" /></button>
      {(daily.day !== '' || welcomeActive(daily, today)) && (
        <button data-solid data-tutorial-id="daily" aria-label={`Missões do dia, prêmios prontos: ${prizes}`} onClick={onOpenDaily} className={RAIL}>
          <GameIcon name="trophy" className="size-5.5" /><Count n={prizes} />
        </button>
      )}
      {located > 0 && (
        <button data-solid aria-label={`Procurados localizados: ${located}`} onClick={onOpenWanted} className={RAIL}>
          <GameIcon name="siren" className="size-5.5" /><Count n={located} />
        </button>
      )}
    </div>
  );
}

/** Botão da barra inferior. `detail` completa o nome para o leitor de tela. */
function NavButton({ id, icon, label, detail, count = 0, ask, blink, onClick }: { /** Para o tutorial destacar. */ id: string; icon: string; label: string; detail?: string; count?: number; /** Mostra o `?`: falta o jogador agir. `stuck` = falta algo antes. */ ask?: 'ready' | 'stuck' | null; blink?: boolean; onClick: () => void }) {
  return (
    <button data-solid data-tutorial-id={id} onClick={onClick} aria-label={detail ? `${label}, ${detail}` : label}
      className={`dock pointer-events-auto relative grid h-16 min-w-0 content-center justify-items-center gap-1 rounded-xl p-0 text-white ${blink ? 'radio' : ''}`}>
      <GameIcon name={icon} className="size-8" />
      <span className="text-xs leading-none font-bold whitespace-nowrap">{label}</span>
      <Count n={count} />
      {ask && <span className={`ask absolute -top-1 -right-1 ${ask}`} aria-hidden>?</span>}
    </button>
  );
}

/** Telefone, casos, frota e equipe. Telefone e casos piscam quando há algo à espera. */
function BottomNav({ onOpenCalls, onOpenCases, onOpenFleet, onOpenStaff }: Pick<GameHudProps, 'onOpenCalls' | 'onOpenCases' | 'onOpenFleet' | 'onOpenStaff'>) {
  const ready = useStaffStore((s) => Object.values(s.members).filter((m) => readyToEvolve(m, s.wildcardTokens)).length);
  const { count: pending, stuck } = usePending();
  const newCount = useCaseStore((s) => newCases(s.records).length);
  const waiting = useDispatchStore((s) => s.calls.filter((c) => c.status === 'open').length);
  return (
    <nav className="grid shrink-0 grid-cols-4 gap-2" aria-label="Ações">
      <NavButton id="nav-radio" icon="item_phone" label="Telefone" detail={`chamados à espera: ${waiting}`} count={waiting} blink={waiting > 0} onClick={onOpenCalls} />
      <NavButton id="nav-cases" icon="item_computer" label="Casos" detail={`novos: ${newCount}, à espera de equipe: ${pending}`}
        count={newCount} ask={pending > 0 ? stuck ? 'stuck' : 'ready' : null} blink={newCount > 0} onClick={onOpenCases} />
      <NavButton id="nav-fleet" icon="car_patrol" label="Frota" onClick={onOpenFleet} />
      <NavButton id="nav-staff" icon="officer" label="Equipe" detail={`prontos para evoluir: ${ready}`} count={ready} onClick={onOpenStaff} />
    </nav>
  );
}

export interface GameHudProps {
  onOpenCalls: () => void;
  onOpenFleet: () => void;
  /** Casos novos, se houver; senão, computador. */
  onOpenCases: () => void;
  /** Computador, direto nos Procurados. */
  onOpenWanted: () => void;
  onOpenStaff: () => void;
  onOpenGuide: () => void;
  onOpenDaily: () => void;
  /** Painel em que a missão se cumpre. */
  onOpenMission: (mission: MissionConfig) => void;
  onOpenSettings: () => void;
}

/** Interface do jogo nas bordas da tela. O centro fica livre para o mapa; Recepção, Fichamento e salas à venda abrem tocando nelas. */
export function GameHud({ onOpenCalls, onOpenFleet, onOpenCases, onOpenWanted, onOpenStaff, onOpenGuide, onOpenDaily, onOpenMission, onOpenSettings }: GameHudProps) {
  const money = useGameStore((s) => s.money);
  const gems = useGameStore((s) => s.gems);
  return (
    <div className="hud pointer-events-none absolute inset-0 z-20 flex flex-col gap-2 px-3 pt-[max(8px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))]">
      <header className="@container flex h-11 shrink-0 items-center gap-1">
        <ChiefBadge />
        <span data-solid className={`${PILL} money ml-auto`} title={dollars(money)}>
          <GameIcon name="cash" label="Dinheiro" className={COIN} />{compactDollars(money, 1_000_000)}
        </span>
        <span data-solid className={PILL}><GameIcon name="gem" label="Gemas" className={COIN} />{gems < 10_000 ? number(gems) : compactDollars(gems, 10_000).replace('$', '')}</span>
        {/* after: alvo de toque maior que o desenho. */}
        <button data-solid className={`${SURFACE} relative ml-auto grid size-9 min-h-0 shrink-0 place-items-center rounded-full p-0 text-base leading-none after:absolute after:-inset-1`}
          aria-label="Ajustes" onClick={onOpenSettings}><GameIcon name="gear" className="size-6 brightness-150" /></button>
      </header>
      <MissionStrip onOpen={onOpenMission} />
      <SideRail onOpenWanted={onOpenWanted} onOpenGuide={onOpenGuide} onOpenDaily={onOpenDaily} />
      <NoticeToast />
      <BottomNav onOpenCalls={onOpenCalls} onOpenCases={onOpenCases} onOpenFleet={onOpenFleet} onOpenStaff={onOpenStaff} />
    </div>
  );
}
