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
import { compactDollars, dollars, missionLabel } from './labels.ts';
import { NoticeToast } from './NoticeToast.tsx';
import { usePending } from './usePending.ts';

/** Superfície comum. As peças levam `data-solid`: rótulos do mapa somem enquanto passam por baixo delas. */
const SURFACE = 'pointer-events-auto border border-white/15 bg-slate-900/80';
const PILL = `${SURFACE} flex h-9 items-center gap-1 rounded-full px-3 text-sm @max-[310px]:px-2 @max-[310px]:text-xs font-bold whitespace-nowrap tabular-nums backdrop-blur`;
const number = (n: number) => n.toLocaleString('pt-BR');

function Meter({ value }: { value: number }) {
  return (
    <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
      <span className="block h-full rounded-full bg-[#7ed957]" style={{ width: `${Math.min(1, value) * 100}%` }} />
    </span>
  );
}

function ChiefBadge() {
  const reputation = useGameStore((s) => s.reputation);
  const level = chiefLevel(reputation);
  return (
    <div data-solid className="flex shrink-0 items-center gap-2" role="group" aria-label={`Chefe nível ${level}, reputação ${reputation}`}>
      <span className="relative grid size-10 place-items-center rounded-full border-2 border-white/80 bg-[#4274aa] text-xl" aria-hidden>
        👮
        <b className="absolute -right-1.5 -bottom-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-[#ffd24a] px-1 text-[11px] leading-none text-slate-900">{level}</b>
      </span>
      <span className="grid w-15 gap-1 @max-[310px]:hidden text-[11px] leading-none font-semibold" aria-hidden>
        <span className="whitespace-nowrap [text-shadow:0_1px_2px_#000]">Rep. {number(reputation)}</span>
        <span className="flex rounded-full bg-slate-900/60"><Meter value={(reputation - reputationForChief(level)) / (reputationForChief(level + 1) - reputationForChief(level))} /></span>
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
  const amount = (n: number) => (mission.type === 'earn_money' ? compactDollars(n).replace('$', '') : number(n));
  return (
    <li className="relative grid min-w-0">
      <div data-solid title={mission.title} role="group" aria-label={`${mission.title}: ${progress} de ${mission.target}`}
        className={`${SURFACE} mission relative grid min-w-0 grid-rows-[1fr_auto_auto] gap-1 rounded-xl p-1.5 text-[11px] leading-none ${done ? 'ready' : ''}`}>
        {!done && <button className="absolute inset-0 min-h-0 rounded-xl bg-transparent p-0" aria-label={`Abrir: ${mission.title}`} onClick={() => onOpen(mission)} />}
        {/* Altura de duas linhas sempre: trocar de missão não empurra o que vem abaixo. */}
        <span className="flex min-h-6.5 min-w-0 items-center gap-1">
          <span className="text-sm leading-none" aria-hidden>{icon}</span>
          <span className="line-clamp-2 min-w-0 leading-[1.1] font-semibold">{text}</span>
        </span>
        {/* after: estende o toque do botão ao cartão inteiro. */}
        {done
          ? (
            <button data-tutorial-id="mission-claim" className="h-4.5 min-h-0 rounded-md bg-[#3d7a2a] p-0 text-[11px] leading-none font-bold after:absolute after:inset-0"
              aria-label={`Resgatar: ${mission.title}`} onClick={() => { if (!hasRewardScreen(mission)) setPaid(mission); claim(slot); }}>RESGATAR</button>
          )
          : <span className="flex h-4.5 items-center gap-1"><Meter value={progress / mission.target} /><b className="text-[10px] whitespace-nowrap tabular-nums">{amount(progress)}/{amount(mission.target)}</b></span>}
        <span className="flex items-center justify-between gap-0.5 text-[10px] font-bold whitespace-nowrap">
          <span className="text-[#b8f58f]">{compactDollars(money)}</span>
          {gems > 0 && <span><span role="img" aria-label="Gemas">💎</span>{gems}</span>}
          {wildcards > 0 && <span><span role="img" aria-label="Fichas coringa">🃏</span>{wildcards}</span>}
          <span className="rounded-full bg-[#ffd24a]/20 px-1 py-0.5 text-[#ffd24a]">+{reputation} Rep</span>
        </span>
      </div>
      {paid && (
        <span key={paid.id} className="popup pointer-events-none absolute inset-x-0 top-full z-10 mt-1 grid justify-items-center text-base leading-tight" onAnimationEnd={() => setPaid(null)}>
          <span>+{dollars(paid.reward.money)}</span>
          <small className="text-xs text-[#ffd24a]">+{paid.reward.reputation} Rep{paid.reward.gems ? ` 💎${paid.reward.gems}` : ''}</small>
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

/** Lateral direita: loja e impulso, que ainda não existem e ficam apagados, o guia e o atalho para os procurados já localizados. */
function SideRail({ onOpenWanted, onOpenGuide }: Pick<GameHudProps, 'onOpenWanted' | 'onOpenGuide'>) {
  const reputation = useGameStore((s) => s.reputation);
  const located = useWantedStore((s) => readyWanted(s.records, reputation).length);
  return (
    <div className="-mr-1 grid gap-2 self-end">
      {[['🛒', 'Loja'], ['⚡', 'Boost 2x']].map(([icon, label]) => (
        <button key={label} data-solid disabled aria-label={`${label}: em breve`}
          className={`${SURFACE} relative grid size-11 cursor-default place-items-center rounded-xl p-0 text-xl leading-none opacity-50`}>
          <span aria-hidden>{icon}</span>
          <span className="absolute top-0.5 right-0.5 text-[10px] leading-none" aria-hidden>🔒</span>
        </button>
      ))}
      <button data-solid data-tutorial-id="guide" aria-label="Guia dos setores" onClick={onOpenGuide}
        className={`${SURFACE} grid size-11 place-items-center rounded-xl p-0 text-xl leading-none`}><span aria-hidden>📖</span></button>
      {located > 0 && (
        <button data-solid aria-label={`Procurados localizados: ${located}`} onClick={onOpenWanted}
          className={`${SURFACE} relative grid size-11 place-items-center rounded-xl p-0 text-xl leading-none`}>
          <span aria-hidden>🚨</span><Count n={located} />
        </button>
      )}
    </div>
  );
}

/** Botão da barra inferior. `detail` completa o nome para o leitor de tela. */
function NavButton({ id, icon, label, detail, count = 0, ask, blink, onClick }: { /** Para o tutorial destacar. */ id: string; icon: string; label: string; detail?: string; count?: number; /** Mostra o `?`: falta o jogador agir. `stuck` = falta algo antes. */ ask?: 'ready' | 'stuck' | null; blink?: boolean; onClick: () => void }) {
  return (
    <button data-solid data-tutorial-id={id} onClick={onClick} aria-label={detail ? `${label}, ${detail}` : label}
      className={`${SURFACE} relative grid h-14 min-w-0 content-center justify-items-center gap-1 rounded-xl p-0 ${blink ? 'radio' : ''}`}>
      <span className="text-xl leading-none" aria-hidden>{icon}</span>
      <span className="text-[11px] leading-none font-semibold whitespace-nowrap">{label}</span>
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
      <NavButton id="nav-radio" icon="📞" label="Telefone" detail={`chamados à espera: ${waiting}`} count={waiting} blink={waiting > 0} onClick={onOpenCalls} />
      <NavButton id="nav-cases" icon="🖥️" label="Casos" detail={`novos: ${newCount}, à espera de equipe: ${pending}`}
        count={newCount} ask={pending > 0 ? stuck ? 'stuck' : 'ready' : null} blink={newCount > 0} onClick={onOpenCases} />
      <NavButton id="nav-fleet" icon="🚓" label="Frota" onClick={onOpenFleet} />
      <NavButton id="nav-staff" icon="👮" label="Equipe" detail={`prontos para evoluir: ${ready}`} count={ready} onClick={onOpenStaff} />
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
  /** Painel em que a missão se cumpre. */
  onOpenMission: (mission: MissionConfig) => void;
  devOpen: boolean;
  /** Ausente = sem os controles de teste. */
  onToggleDev?: () => void;
}

/** Interface do jogo nas bordas da tela. O centro fica livre para o mapa; Recepção, Fichamento e salas à venda abrem tocando nelas. */
export function GameHud({ onOpenCalls, onOpenFleet, onOpenCases, onOpenWanted, onOpenStaff, onOpenGuide, onOpenMission, devOpen, onToggleDev }: GameHudProps) {
  const money = useGameStore((s) => s.money);
  const gems = useGameStore((s) => s.gems);
  return (
    <div className="hud pointer-events-none absolute inset-0 z-20 flex flex-col gap-2 px-3 pt-[max(8px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))]">
      <header className="@container flex h-11 shrink-0 items-center gap-1.5">
        <ChiefBadge />
        <span data-solid className={`${PILL} money ml-auto`} title={dollars(money)}>
          <span role="img" aria-label="Dinheiro">💵</span>{compactDollars(money, 1_000_000)}
        </span>
        <span data-solid className={PILL}><span role="img" aria-label="Gemas">💎</span>{number(gems)}</span>
        {/* after: alvo de toque maior que o desenho. */}
        {onToggleDev && <button data-solid className={`${SURFACE} relative ml-auto grid size-9 min-h-0 shrink-0 place-items-center rounded-full p-0 text-base leading-none after:absolute after:-inset-1 aria-pressed:bg-[#4274aa]`}
          aria-label="Controles de teste" aria-pressed={devOpen} onClick={onToggleDev}>⚙️</button>}
      </header>
      <MissionStrip onOpen={onOpenMission} />
      <SideRail onOpenWanted={onOpenWanted} onOpenGuide={onOpenGuide} />
      <NoticeToast />
      <BottomNav onOpenCalls={onOpenCalls} onOpenCases={onOpenCases} onOpenFleet={onOpenFleet} onOpenStaff={onOpenStaff} />
    </div>
  );
}
