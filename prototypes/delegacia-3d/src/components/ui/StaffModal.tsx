// PROTOTYPE - NOT FOR PRODUCTION
import { ArrowRight, ArrowUpFromLine, Info } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { chiefLevel } from '../../config/economy.ts';
import { SECTORS } from '../../config/sectorBuffs.ts';
import {
  HIRING, PASSIVES, PROFESSION, RARITIES, SPECIAL_LOOK_STARS, STAFF, STAR_COST, type Profession, type Rarity, type Stars,
} from '../../config/staff.ts';
import { useGameStore } from '../../store/gameStore.ts';
import {
  evolutionBlock, evolutionQuote, hasSpecialLook, hireCost, inPool, newMember, readyToEvolve, staffConfig, strengthOf, trainingLimit, useStaffStore, type StaffMember,
} from '../../store/staffStore.ts';
import { ActionButton } from './ActionButton.tsx';
import { Balances } from './Balances.tsx';
import { EnergyBar } from './EnergyBar.tsx';
import { finishStaffWithGems } from '../../systems/speedUp.ts';
import { FinishNow } from './FinishNow.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import {
  decimal, dollars, idealTasks, passiveLabel, plural, PROFESSION_NAME, RARITY_EDGE, RARITY_TAG, shortName, STAFF_ROLE, STAFF_STATUS_DOT, STAFF_STATUS_STYLE, starText, statusText,
} from './labels.ts';
import { useTutorialStep } from './useTutorialTriggers.ts';
import { StaffPhoto } from './StaffPhoto.tsx';
import { Modal } from './Modal.tsx';
import { countdown, useNow } from './useNow.ts';

const RARITY_IDS = Object.keys(RARITIES) as Rarity[];
const rank = (m: StaffMember) => RARITY_IDS.indexOf(staffConfig(m.id).rarity);

const StarRow = ({ stars }: { stars: Stars }) => <span className="stars text-[15px] leading-4" role="img" aria-label={plural(stars, 'estrela', 'estrelas')}>{starText(stars)}</span>;
const Passives = ({ id }: { id: string }) => staffConfig(id).passives.map((p) => (
  <small key={p}><b>{PASSIVES[p].name}:</b> {PASSIVES[p].description}</small>
));

type Filter = 'all' | Profession;
const FILTERS: readonly Filter[] = ['all', 'patrol', 'investigation', 'tactical', 'support'];

const RARITY_FILTERS: readonly ('all' | Rarity)[] = ['all', ...RARITY_IDS];

/** `roomy`: botões maiores, para poucas opções. */
function Chips<T extends string>({ options, value, label, roomy, onChange }: { roomy?: boolean; options: readonly T[]; value: T; label: (option: T) => string; onChange: (value: T) => void }) {
  return (
    // py-2: espaço para o alvo de toque (after), que é maior que o desenho.
    <div className="-mx-3 -my-2 flex gap-1.5 overflow-x-auto px-3 py-2 [scrollbar-width:none]">
      {options.map((o) => (
        <button key={o} aria-pressed={o === value} onClick={() => onChange(o)}
          className={`chip relative min-h-0 shrink-0 rounded-full font-semibold whitespace-nowrap after:absolute after:-inset-x-0.5 after:-inset-y-2 ${roomy ? 'h-8 px-2.5 text-xs min-[350px]:px-3' : 'h-7 px-2 text-[11px]'}`}>
          {label(o)}
        </button>
      ))}
    </div>
  );
}

/** Fichas do funcionário / custo da próxima estrela. Verde = já dá para subir só com fichas; `5+5/10` = 5 próprias e 5 coringa. */
function TokenBar({ member: m, wildcardTokens }: { member: StaffMember; wildcardTokens: number }) {
  if (m.stars === 5) return <span className="grid h-4 place-items-center bg-amber-500 text-[10px] leading-none font-bold text-slate-950">MÁX.</span>;
  const cost = STAR_COST[m.stars];
  const ready = readyToEvolve(m, wildcardTokens);
  const wildcards = ready ? evolutionQuote(m, wildcardTokens)!.wildcards : 0;
  return (
    <span className="relative flex h-4 items-center justify-center bg-slate-600">
      <span className={`absolute inset-y-0 left-0 ${ready ? 'bg-emerald-500' : 'bg-sky-600'}`}
        style={{ width: ready ? '100%' : `${Math.min(100, (m.tokens / cost) * 100)}%` }} />
      {ready && <span className="absolute inset-0 animate-pulse bg-white/25 motion-reduce:hidden" />}
      <span role="img" aria-label={`${m.tokens} de ${cost} fichas${ready ? ', pronto para evoluir' : ''}`}
        className="relative text-[10px] leading-none font-bold text-white tabular-nums [text-shadow:0_1px_2px_#000,0_0_2px_#000]">
        {m.tokens}{wildcards > 0 && `+${wildcards}`}/{cost}
      </span>
    </span>
  );
}

function StaffCard({ member: m, wildcardTokens, onPick }: { member: StaffMember; wildcardTokens: number; onPick: () => void }) {
  const { name, rarity } = staffConfig(m.id);
  const { color } = RARITIES[rarity];
  return (
    <button data-tutorial-id="staff-card" onClick={onPick} style={{ borderColor: hasSpecialLook(m) ? '#ffd24a' : m.owned ? color : '#94a3b8' }}
      className={`flex w-full flex-col overflow-hidden rounded-lg border bg-white p-0 text-white ${hasSpecialLook(m) ? 'shadow-[0_0_0_1px_#ffd24a]' : ''}`}>
      <span className={`block w-full py-0.5 text-center text-[10px] leading-3 font-bold ${RARITY_TAG[rarity]}`}>{RARITIES[rarity].name}</span>
      <span className={`relative grid aspect-[3/4] w-full place-items-center pb-5 ${m.owned ? '' : 'opacity-75 grayscale'}`}
        style={{ background: `radial-gradient(circle at 50% 40%, ${color}99, ${color}22 75%)` }}>
        <StaffPhoto id={m.id} className="absolute bottom-6 aspect-square w-full text-[56px]" />
        {m.owned && <span role="img" aria-label={statusText(m)} className={`absolute top-1.5 right-1.5 size-3 rounded-full border-2 border-white shadow-[0_1px_2px_#0008] ${STAFF_STATUS_DOT[m.status]}`} />}
        {m.assignedSectorId && <span aria-hidden className="absolute top-1 left-1 rounded bg-amber-800 px-1 text-[9px] leading-4 font-bold whitespace-nowrap">{SECTORS[m.assignedSectorId].name}</span>}
        <span className="absolute inset-x-0 bottom-0 flex items-center gap-0.5 bg-[#1e3a5f] px-0.5 py-1">
          {m.owned && <span role="img" aria-label={plural(m.stars, 'estrela', 'estrelas')} className="shrink-0 rounded bg-amber-400 px-0.5 text-[10px] leading-4 font-extrabold text-slate-950">{m.stars}★</span>}
          <span className="min-w-0 flex-1 truncate text-center text-[10px] leading-4 font-bold tracking-tight">{shortName(name)}</span>
        </span>
      </span>
      <span className="block w-full"><TokenBar member={m} wildcardTokens={wildcardTokens} /></span>
    </button>
  );
}

/** Contratados e, abaixo, quem falta; os mais raros primeiro. */
function Collection({ filter, onPick }: { filter: Filter; onPick: (id: string) => void }) {
  const { members, wildcardTokens } = useStaffStore();
  const chapter = useGameStore((s) => s.chapter);
  const shown = Object.values(members).filter((m) => (m.owned || inPool(m.id, chapter)) && (filter === 'all' || PROFESSION[staffConfig(m.id).role] === filter))
    .sort((a, b) => rank(b) - rank(a) || strengthOf(b) - strengthOf(a));
  const section = (title: string, group: StaffMember[], empty: string) => (
    <section className="mb-3">
      <h3 className="m-0 mb-2 flex justify-between rounded-lg bg-[#1E40AF]/90 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white uppercase">
        {title} <span className="tabular-nums">{group.length}</span>
      </h3>
      {group.length === 0 ? <p className="note">{empty}</p> : (
        <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
          {group.map((m) => <li key={m.id} className="min-w-0"><StaffCard member={m} wildcardTokens={wildcardTokens} onPick={() => onPick(m.id)} /></li>)}
        </ul>
      )}
    </section>
  );
  return (
    <>
      {section('Contratados', shown.filter((m) => m.owned), 'Ninguém desta profissão ainda.')}
      {section('A ser encontrado', shown.filter((m) => !m.owned), 'Todos já estão na equipe.')}
    </>
  );
}

/** Cartão claro da ficha, sobre o fundo azul. */
const SHEET = 'rounded-2xl bg-[#fbf7ee] p-3 text-left text-slate-900';

/** Saldo de um tipo de ficha; verde quando já basta. */
const TokenBox = ({ title, icon, value, enough }: { title: string; icon: string; value: string; enough: boolean }) => (
  <div className="rounded-lg border border-stone-200 bg-white px-3 py-2 shadow-sm">
    <span className="block text-xs font-bold">{title}</span>
    <span className={`mt-0.5 flex items-center gap-1.5 text-lg leading-6 font-extrabold tabular-nums ${enough ? 'text-emerald-700' : 'text-slate-700'}`}><GameIcon name={icon} className="size-5" />{value}</span>
  </div>
);

/** Custo e ganho da próxima estrela. Gastar gemas pede um segundo toque. */
function Evolution({ member }: { member: StaffMember }) {
  const { wildcardTokens, evolve } = useStaffStore();
  const gems = useGameStore((s) => s.gems);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const quote = evolutionQuote(member, wildcardTokens);
  if (!quote) return <section className={`${SHEET} text-center text-sm font-bold`}>Nível máximo de estrelas. <StarRow stars={5} /></section>;
  const next = (member.stars + 1) as Stars;
  const cost = STAR_COST[member.stars as Exclude<Stars, 5>];
  const blocked = evolutionBlock(member, wildcardTokens, gems);
  const parts = [
    quote.tokens > 0 && plural(quote.tokens, 'ficha', 'fichas'),
    quote.wildcards > 0 && plural(quote.wildcards, 'coringa', 'coringas'),
  ].filter(Boolean).join(' + ');
  const onClick = () => {
    if (quote.gems > 0 && !sure) { setSure(true); return; }
    const result = evolve(member.id, quote);
    setError(result.ok ? null : result.reason);
    setSure(false);
  };
  const [now, then] = [strengthOf(member), strengthOf({ ...member, stars: next })];
  return (
    <section className={SHEET}>
      <h3 className="m-0! flex items-center gap-2 text-[15px]!">Próxima estrela <StarRow stars={next} /></h3>
      <span role="img" aria-label={`${Math.min(cost, member.tokens + wildcardTokens)} de ${cost} fichas para a próxima estrela`} className="mt-2 block h-2 overflow-hidden rounded-full bg-stone-300">
        <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, ((member.tokens + wildcardTokens) / cost) * 100)}%` }} />
      </span>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px]">
        <span className="font-bold">Força</span>
        <span className="flex items-center gap-1.5 tabular-nums">
          {decimal(now)}<ArrowRight role="img" aria-label="passa a" className="size-4 text-emerald-700" />
          <b className="text-lg leading-6">{decimal(then)}</b><span className="text-emerald-700">(+{decimal(Math.round((then - now) * 100) / 100)})</span>
        </span>
      </div>
      {next === SPECIAL_LOOK_STARS && <p className="m-0! mt-2! rounded-lg bg-amber-100 px-3 py-1.5 text-left! text-xs font-bold text-amber-900">Libera o visual especial</p>}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <TokenBox title="Fichas próprias" icon="officer_token" value={`${member.tokens} / ${cost}`} enough={member.tokens >= cost} />
        <TokenBox title="Fichas coringa" icon="wildcard" value={`${wildcardTokens}`} enough={false} />
      </div>
      {(error ?? blocked) && <p role="status" className="m-0! mt-2! text-xs font-semibold text-amber-800">{error ?? blocked}</p>}
      <button className="upgrade mt-3 flex h-12 items-center justify-center gap-1.5 text-[15px]" disabled={blocked !== null} onClick={onClick}>
        <ArrowUpFromLine aria-hidden className="size-4.5 shrink-0" />
        <span>{blocked ? 'EVOLUIR' : <>{sure ? 'CONFIRMAR' : 'EVOLUIR'} • {parts}{quote.gems > 0 && <>{parts && ' + '}<InlineIcon name="gem" label="gemas" />{quote.gems}</>}</>}</span>
      </button>
      <p className="m-0! mt-2.5! text-[11px] leading-4 text-stone-600">Chamados, patrulhas e casos dão fichas a quem participou. Gemas cobrem até metade do custo.</p>
    </section>
  );
}

function Profile({ id }: { id: string }) {
  const member = useStaffStore((s) => s.members[id]);
  const now = useNow(true);
  const { name, rarity, role, passives } = staffConfig(id);
  const { color, name: rarityName } = RARITIES[rarity];
  return (
    <div className="staff-file grid gap-3">
      <section className={`${SHEET} flex gap-3 border-l-[6px] ${RARITY_EDGE[rarity]} ${hasSpecialLook(member) ? 'shadow-[0_0_0_2px_#ffd24a]' : ''}`}>
        <div className="flex w-[88px] shrink-0 flex-col items-center gap-2">
          <div className="relative w-full">
            <span className="flex aspect-[5/6] w-full overflow-hidden rounded-xl border-[3px] border-white shadow-[0_1px_4px_#0004]" style={{ background: `radial-gradient(circle at 50% 40%, ${color}77, ${color}22 80%)` }}>
              <StaffPhoto id={id} className="mt-auto aspect-square w-full text-6xl" />
            </span>
            <span className={`absolute -top-1.5 left-1/2 -translate-x-1/2 rounded px-2 text-[10px] leading-4 font-extrabold uppercase shadow-sm ${RARITY_TAG[rarity]}`}>{rarityName}</span>
          </div>
          <span className={`rounded-xl px-2.5 py-0.5 text-center text-[11px] leading-4 font-bold tabular-nums ${STAFF_STATUS_STYLE[member.status]}`}>
            {statusText(member)}{member.busyUntil !== null && ` ${countdown(member.busyUntil, now)}`}
          </span>
        </div>
        <div className="grid min-w-0 flex-1 content-start gap-1.5 text-xs leading-4">
          <strong className="text-[17px] leading-5 font-extrabold">{name}</strong>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="rounded bg-stone-200 px-2 py-0.5 font-bold">{STAFF_ROLE[role]}</span><StarRow stars={member.stars} /></span>
          <EnergyBar energy={member.energy} track="flex-1" total />
          <span><InlineIcon name="strength" />Força: <strong>{decimal(strengthOf(member))}</strong> (treino {decimal(member.trainedStrength)}/{trainingLimit(id)})</span>
          <span><InlineIcon name="target" />Ideal em: {idealTasks(role)}</span>
          {passives.map((p) => (
            <span key={p} className="rounded-lg border border-amber-300 bg-amber-100 px-2.5 py-1.5 text-amber-900"><strong className="block">{PASSIVES[p].name}</strong>{PASSIVES[p].description}</span>
          ))}
        </div>
      </section>
      {member.busyUntil !== null && <FinishNow endsAt={member.busyUntil} now={now} what={`${statusText(member)}, ${name}`} label="LIBERAR AGORA" onFinish={() => finishStaffWithGems(id)} />}
      <Evolution key={member.stars} member={member} />
    </div>
  );
}

const PaymentNote = () => <p className="m-0 mt-3 mb-1 flex items-center justify-center gap-1.5 text-xs text-stone-600"><Info aria-hidden className="size-4 shrink-0" />Pagamento único. Salários ainda não são cobrados.</p>;

/** Cartão com foto 3×4 e a faixa da raridade. Depois de contratar, leva o carimbo e fica até sair da tela. */
function Candidate({ id, onHire }: { id: string; onHire: (id: string) => void }) {
  const { money, reputation } = useGameStore();
  const owned = useStaffStore((s) => s.members[id].owned);
  const { name, rarity, role, passives } = staffConfig(id);
  const { color, name: rarityName } = RARITIES[rarity];
  const cost = hireCost(id);
  const needed = HIRING[rarity].chiefLevel;
  const locked = chiefLevel(reputation) < needed;
  const short = money < cost;
  return (
    <div className={`flex items-center gap-2.5 rounded-xl border border-l-4 border-[#e0d5c3] bg-[#fffefb] p-2.5 text-slate-900 shadow-sm ${RARITY_EDGE[rarity]}`}>
      <span className="flex h-16 w-14 shrink-0 flex-col overflow-hidden rounded-lg border-2 border-white"
        style={{ background: `linear-gradient(${color}55, ${color}bb)`, boxShadow: `0 0 0 1.5px ${color}` }}>
        <span className={`py-px text-center text-[8px] leading-[11px] font-extrabold uppercase ${RARITY_TAG[rarity]}`}>{rarityName}</span>
        <StaffPhoto id={id} className="mx-auto mt-auto size-[47px] text-4xl" />
      </span>
      <div className="grid min-w-0 flex-1 justify-items-start gap-1">
        <strong className="text-[15px] leading-[18px] font-extrabold">{name}</strong>
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-4 text-stone-700">
          {STAFF_ROLE[role]}
          <span className="rounded bg-stone-800 px-1.5 text-[10px] font-bold whitespace-nowrap text-white">Força {decimal(strengthOf(newMember(staffConfig(id))))}</span>
        </span>
        <span className="text-[10px] leading-3 text-stone-700"><InlineIcon name="target" />Ideal em: {idealTasks(role)}</span>
        {passives.map((p) => (
          <span key={p} className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] leading-3 font-semibold text-amber-950">{passiveLabel(p)}</span>
        ))}
      </div>
      {owned ? (
        <span className="shrink-0 -rotate-12 rounded border-2 border-red-700 px-1 py-0.5 text-[10px] font-black tracking-wide text-red-700">CONTRATADO</span>
      ) : (
        <ActionButton id="hire" disabled={locked || short} onClick={() => onHire(id)} top={locked ? <><InlineIcon name="lock" />Nível {needed}</> : 'Contratar'} bottom={dollars(cost)}
          label={`${locked ? `Requer chefe no nível ${needed}` : short ? `Faltam ${dollars(cost - money)} para contratar` : 'Contratar'} ${name}, ${dollars(cost)}`} />
      )}
    </div>
  );
}

/** Contrata e guarda quem entrou, para o carimbo, e o motivo da última recusa. */
function useHiring() {
  const hire = useStaffStore((s) => s.hire);
  const [hired, setHired] = useState<readonly string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const onHire = (id: string) => {
    const result = hire(id);
    if (result.ok) setHired([...hired, id]);
    setError(result.ok ? null : result.reason);
  };
  const last = hired.at(-1);
  const status = <p role="status" className={error ? 'warn' : 'sr-only'}>{error ?? (last && `${staffConfig(last).name} entrou na equipe.`)}</p>;
  return { hired, onHire, status };
}

/** Classificados: candidatos dos mais comuns aos mais raros e, em cada raridade, do mais barato ao mais caro. */
function Hiring({ filter }: { filter: 'all' | Rarity }) {
  const members = useStaffStore((s) => s.members);
  const { hired, onHire, status } = useHiring();
  const chapter = useGameStore((s) => s.chapter);
  const candidates = STAFF.filter((s) => inPool(s.id, chapter) && (!members[s.id].owned || hired.includes(s.id)));
  const shown = candidates.filter((s) => filter === 'all' || s.rarity === filter)
    .sort((a, b) => RARITY_IDS.indexOf(a.rarity) - RARITY_IDS.indexOf(b.rarity) || hireCost(a.id) - hireCost(b.id));
  return (
    <>
      {status}
      {shown.length === 0 && <p className="about">{candidates.length === 0 ? 'Todos os funcionários já estão na equipe.' : 'Nenhum candidato desta raridade.'}</p>}
      <ul className="m-0 grid list-none gap-2 p-0">{shown.map((s) => <li key={s.id}><Candidate id={s.id} onHire={onHire} /></li>)}</ul>
      <PaymentNote />
    </>
  );
}

/** Um candidato só, com as passivas por extenso. */
function CandidateDetail({ id }: { id: string }) {
  const { onHire, status } = useHiring();
  return (
    <>
      {status}
      <Candidate id={id} onHire={onHire} />
      <div className="mt-3 grid gap-1"><Passives id={id} /></div>
      <PaymentNote />
    </>
  );
}

export type StaffScreen = 'collection' | 'hire' | { staff: string };

/** Equipe: coleção de cartões; dela se abre a ficha de um funcionário ou a contratação. */
export function StaffModal({ start = 'collection', onClose }: { start?: StaffScreen; onClose: () => void }) {
  const [screen, setScreen] = useState<StaffScreen>(start);
  useTutorialStep('first_staff', screen === 'collection');
  useTutorialStep('first_hire', screen === 'hire');
  const [filter, setFilter] = useState<Filter>('all');
  const [rarity, setRarity] = useState<'all' | Rarity>('all');
  const members = useStaffStore((s) => s.members);
  const size = Object.values(members).filter((m) => m.owned).length;
  const chapter = useGameStore((s) => s.chapter);
  const total = STAFF.filter((s) => members[s.id].owned || inPool(s.id, chapter)).length;
  const back = useRef<HTMLButtonElement>(null);
  const listScroll = useRef(0);
  const body = () => back.current?.closest('.screen')?.querySelector('.body');
  // Outras telas começam do topo; a coleção volta para onde estava.
  useLayoutEffect(() => { body()?.scrollTo(0, screen === 'collection' ? listScroll.current : 0); }, [screen]);
  const open = (next: StaffScreen) => {
    if (screen === 'collection') listScroll.current = body()?.scrollTop ?? 0;
    setScreen(next);
    back.current?.focus({ preventScroll: true });
  };
  const toTop = () => body()?.scrollTo(0, 0);
  const classifieds = screen === 'hire' || (screen !== 'collection' && !members[screen.staff].owned);
  const toolbar = screen === 'collection' ? (
    <Chips options={FILTERS} value={filter} label={(f) => (f === 'all' ? 'Todos' : PROFESSION_NAME[f])} onChange={(f) => { setFilter(f); toTop(); }} />
  ) : screen === 'hire' && (
    <>
      <p className="-mt-1 mb-2 text-left text-xs opacity-80">Candidatos disponíveis para a delegacia</p>
      <Chips roomy options={RARITY_FILTERS} value={rarity} label={(r) => (r === 'all' ? 'Todos' : RARITIES[r].name)} onChange={(r) => { setRarity(r); toTop(); }} />
    </>
  );
  const footer = (
    <div className="flex gap-2">
      <button ref={back} className="shrink-0 px-4 font-semibold" onClick={() => (screen === 'collection' ? onClose() : setScreen('collection'))}>‹ Voltar</button>
      {screen !== 'hire' && size < total && (
        <button data-tutorial-id="staff-hire" className="flex-1 bg-amber-500 font-extrabold text-slate-950 shadow-[0_3px_0_#b45309]" onClick={() => open('hire')}>Contrate mais!</button>
      )}
    </div>
  );
  return (
    <Modal title={classifieds ? 'CLASSIFICADOS' : 'EQUIPE'} detail={`${size}/${total}`} onClose={onClose} topBar={<Balances wildcards />} theme={classifieds ? 'paper' : 'blue'} footer={footer}
      toolbar={toolbar}>
      {screen === 'collection' ? <Collection filter={filter} onPick={(staff) => open({ staff })} />
        : screen === 'hire' ? <Hiring filter={rarity} />
          : members[screen.staff].owned ? <Profile id={screen.staff} /> : <CandidateDetail id={screen.staff} />}
    </Modal>
  );
}
