// PROTOTYPE - NOT FOR PRODUCTION
import { BUTTON_LOOK } from './buttonLook.ts';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AD_SECONDS } from '../../config/monetization.ts';
import { SEIZED_ITEMS } from '../../config/seizures.ts';
import { adsLeft, useMonetizationStore } from '../../store/monetizationStore.ts';
import { canDouble, useRewardStore, type PendingReward, type RewardItem } from '../../store/rewardStore.ts';
import { staffConfig, useStaffStore } from '../../store/staffStore.ts';
import { useTutorialStore } from '../../store/tutorialStore.ts';
import { useDialogEntry, useTopDialog } from './dialogStack.ts';
import { GameIcon } from './GameIcon.tsx';
import { dollars, plural, shortName } from './labels.ts';
import { Portrait } from './LeadSlot.tsx';

/** Espera antes de cada item (ms). */
const REVEAL_MS = 650;
const COUNT_MS = 500;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Número que sobe até `to`; se `to` mudar, continua de onde estava. */
function CountUp({ to, format }: { to: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    const from = last.current;
    const since = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = calm() ? 1 : Math.min(1, Math.max(0, (now - since) / COUNT_MS));
      last.current = Math.round(from + (to - from) * t);
      setShown(last.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <><span aria-hidden>{format(shown)}</span><span className="sr-only">{format(to)}</span></>;
}

const plus = (n: number) => `+${n.toLocaleString('pt-BR')}`;
const LOOK = {
  money: { icon: 'cash', label: 'Dinheiro', format: (n: number) => `+${dollars(n)}` },
  reputation: { icon: 'reputation', label: 'Reputação', format: plus },
  xp: { icon: 'xp', label: 'XP', format: plus },
  gems: { icon: 'gem', label: 'Gemas', format: plus },
  wildcards: { icon: 'wildcard', label: 'Fichas coringa', format: plus },
};

function Row({ icon, label, value, boosted, children }: { icon: string; label: string; value?: ReactNode; boosted?: boolean; children?: ReactNode }) {
  return (
    <li className={`reward-item rounded-2xl border px-3 py-2.5 ${boosted ? 'border-[#ffd24a] bg-[#ffd24a]/20' : 'border-white/15 bg-white/10'}`}>
      <div className="flex items-center gap-3">
        <GameIcon name={icon} className="size-10 text-3xl" />
        <span className="min-w-0 flex-1 text-left text-sm leading-5 font-semibold">{label}</span>
        {value && <strong className="text-2xl leading-8 font-extrabold whitespace-nowrap text-[#ffd24a] tabular-nums">{value}</strong>}
      </div>
      {children}
    </li>
  );
}

function Item({ item, doubled }: { item: RewardItem; doubled: boolean }) {
  const members = useStaffStore((s) => s.members);
  if (item.kind === 'clue') return <Row icon="clue" label="Pista de Procurado" value="+1" />;
  if (item.kind === 'news') return <Row icon={item.icon} label={item.title}><p className="m-0 mt-1.5 text-left text-[13px] leading-[18px]">{item.text}</p></Row>;
  if (item.kind === 'seized') return <Row icon={SEIZED_ITEMS[item.item].icon} label={`Apreensão: ${SEIZED_ITEMS[item.item].name}`} />;
  const boosted = doubled && canDouble(item);
  const amount = item.amount * (boosted ? 2 : 1);
  if (item.kind !== 'tokens') return <Row {...LOOK[item.kind]} boosted={boosted} value={<CountUp to={amount} format={LOOK[item.kind].format} />} />;
  return (
    <Row icon="officer_token" label={item.officerIds.length > 1 ? 'Fichas para cada policial' : 'Fichas'} boosted={boosted} value={<CountUp to={amount} format={plus} />}>
      <ul className="m-0 mt-2 flex list-none flex-wrap justify-center gap-x-4 gap-y-2 p-0">
        {item.officerIds.map((id) => (
          <li key={id} className="grid justify-items-center gap-1 text-[11px] leading-4 font-semibold">
            <span className="text-slate-900"><Portrait member={members[id]} /></span>{shortName(staffConfig(id).name)}
          </li>
        ))}
      </ul>
    </Row>
  );
}

/** Anúncio de mentira, no lugar do SDK que ainda não existe. */
function FakeAd({ onDone }: { onDone: (watched: boolean) => void }) {
  const [left, setLeft] = useState(AD_SECONDS);
  useEffect(() => {
    const timer = setTimeout(() => (left > 1 ? setLeft(left - 1) : onDone(true)), 1000);
    return () => clearTimeout(timer);
    // Só `left` conta o tempo: `onDone` muda a cada desenho.
  }, [left]);
  return (
    <div className="grid h-full grid-rows-[auto_1fr_auto] bg-black p-4 text-center">
      <p className="m-0 text-right text-sm leading-6 font-bold tabular-nums" role="timer">Recompensa em {left} s</p>
      <div className="grid content-center justify-items-center gap-3">
        <GameIcon name="ad" className="size-24" />
        <strong className="text-xl">Anúncio de teste</strong>
        <span className="text-sm text-slate-300">O anúncio de verdade entra aqui.</span>
      </div>
      <button className="h-12 bg-white/10 text-sm font-semibold" onClick={() => onDone(false)}>Desistir e não dobrar</button>
    </div>
  );
}

/** O que o jogador terá ao todo se dobrar. */
const doubledText = (items: readonly RewardItem[]) => items.flatMap((i) => {
  if (i.kind === 'money') return [dollars(i.amount * 2)];
  return i.kind === 'tokens' ? [plural(i.amount * 2, 'ficha', 'fichas') + (i.officerIds.length > 1 ? ' cada' : '')] : [];
}).join(' · ');

/** Os ganhos entram um por um; um toque mostra todos. Depois, obter ou ver um anúncio para dobrar. */
function RewardModal({ reward, onClose }: { reward: PendingReward; onClose: () => void }) {
  const { icon, title, subtitle, items, notes, noAd, doubled } = reward;
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useDialogEntry(dialog);
  const usage = useMonetizationStore();
  const [shown, setShown] = useState(() => (calm() ? items.length : 0));
  const [ad, setAd] = useState(false);
  const done = shown >= items.length;
  const left = adsLeft(usage, 'extra_reward', Date.now());
  useEffect(() => { dialog.current?.showModal(); dialog.current?.focus(); }, []);
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setShown(shown + 1), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [shown, done]);
  // Em tela pequena a lista rola sozinha até o ganho que acabou de entrar.
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: calm() ? 'auto' : 'smooth' }); }, [shown]);
  const finishAd = (watched: boolean) => {
    setAd(false);
    if (watched) useRewardStore.getState().doubleReward(reward.id);
  };
  return (
    <dialog ref={dialog} tabIndex={-1} className="reward" aria-labelledby={titleId} onClose={onClose}
      // Voltar ou Esc no meio do anúncio desiste dele, sem fechar o prêmio.
      onCancel={(e) => { if (ad) { e.preventDefault(); setAd(false); } }}>
      {ad ? <FakeAd onDone={finishAd} /> : (
        <div className="flex h-full flex-col px-4 pt-[max(20px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))]" onClick={() => setShown(items.length)}>
          <header className="shrink-0 text-center">
            <GameIcon name={icon} className="reward-icon mx-auto block size-20 text-6xl [@media(max-height:640px)]:size-12 [@media(max-height:640px)]:text-4xl" />
            <h2 id={titleId} className="m-0 mt-2 text-2xl leading-8 font-extrabold text-[#ffd24a] max-[340px]:text-xl">{title}</h2>
            <p className="m-0 text-sm leading-5">{subtitle}</p>
          </header>
          <div ref={list} className="min-h-0 flex-1 overflow-y-auto py-4 [scrollbar-color:#ffffff55_transparent] [scrollbar-width:thin]">
            <ul className="m-0 grid list-none gap-2 p-0" role="status">
              {items.slice(0, shown).map((item, i) => <Item key={i} item={item} doubled={doubled} />)}
            </ul>
            {done && notes && <p className="m-0 mt-3 text-center text-xs leading-4 text-slate-300">{notes}</p>}
          </div>
          {/* A altura dos botões fica reservada: eles não empurram a lista ao entrar. */}
          <footer className="grid min-h-29 shrink-0 content-end gap-2">
            {done && !doubled && !noAd && left > 0 && items.some(canDouble) && (
              <button className="grid h-14 content-center px-1 bg-[#ffd24a] leading-5 text-slate-950 shadow-[0_3px_0_#b45309] active:translate-y-0.5 active:shadow-none" onClick={() => setAd(true)}>
                <strong className="flex items-center justify-center gap-1.5 text-base font-extrabold whitespace-nowrap max-[340px]:text-sm"><GameIcon name="ad" className="size-6" />DOBRAR: {doubledText(items)}</strong>
                <small className="text-[11px] leading-4 font-semibold">Ver um anúncio · {left === 1 ? 'resta 1' : `restam ${left}`} hoje</small>
              </button>
            )}
            {done
              ? <button className={`h-13 text-base font-extrabold ${BUTTON_LOOK.green}`} onClick={() => dialog.current?.close()}>{doubled ? 'CONTINUAR' : items.every((i) => i.kind === 'news') ? 'ENTENDI' : 'OBTER'}</button>
              : <p className="m-0 text-center text-xs leading-5 text-slate-300">Toque para ver tudo</p>}
          </footer>
        </div>
      )}
    </dialog>
  );
}

/** Mostra a fila de prêmios, um por vez. Espera painéis e falas da secretária; depois de aberta, a tela não some por causa deles. */
export function RewardScreen() {
  const reward = useRewardStore((s) => s.rewards[0]);
  const dismiss = useRewardStore((s) => s.dismissReward);
  const top = useTopDialog();
  const talking = useTutorialStore((s) => s.activeStepId !== null);
  const [openId, setOpenId] = useState<number | null>(null);
  const id = reward?.id;
  useEffect(() => {
    if (id !== undefined && !top && !talking) setOpenId(id);
  }, [id, top, talking]);
  return reward && openId === id ? <RewardModal key={id} reward={reward} onClose={() => dismiss(reward.id)} /> : null;
}
