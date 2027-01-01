// PROTOTYPE - NOT FOR PRODUCTION
import { DAILY_RULES, DAILY_TASKS, WELCOME_GIFTS, type DailyKind, type WelcomeGift } from '../../config/daily.ts';
import { dayMoney, dayWildcards, nextMidnight, readyTasks, taskMoney, taskStatus, STREAK_DAYS, streakDone, useDailyStore, welcomeActive, WELCOME_DAYS, welcomeMoney, welcomeReady } from '../../store/dailyStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { dayOf } from '../../store/monetizationStore.ts';
import { staffConfig } from '../../store/staffStore.ts';
import { BUTTON_LOOK } from './buttonLook.ts';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { compactDollars, DAILY_ICON, plural, shortName } from './labels.ts';
import { Modal } from './Modal.tsx';
import { Pill } from './Pills.tsx';
import { StaffPhoto } from './StaffPhoto.tsx';
import { countdown, useNow } from './useNow.ts';

const CARD = 'rounded-xl border border-[#e2d6bf] bg-[#fffdf7] shadow-[0_2px_0_#d8c9ac]';
const money = (n: number) => `+${compactDollars(n, 100_000)}`;
const coringa = (n: number) => `${plural(n, 'ficha', 'fichas')} coringa`;

const giftText = (gift: WelcomeGift) => (gift.kind === 'money' ? money(welcomeMoney(gift.minutes)) : gift.kind === 'wildcards' ? `+${coringa(gift.amount)}` : staffConfig(gift.id).name);

/** Calendário de boas-vindas: um presente por dia de visita. O último, uma pessoa para a equipe, ocupa as duas linhas. */
function WelcomeCalendar({ today }: { today: string }) {
  const daily = useDailyStore();
  const { got } = daily.welcome;
  const ready = welcomeReady(daily, today);
  return (
    <section aria-label="Calendário de boas-vindas" className={`mb-2.5 p-2.5 ${CARD}`}>
      <h3 className="m-0 text-[15px] leading-5 font-extrabold">Seus {WELCOME_DAYS} primeiros dias</h3>
      <ol className="m-0 my-2 grid list-none grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.35fr)] gap-1.5 p-0">
        {WELCOME_GIFTS.map((gift, i) => {
          const taken = i < got;
          const now = ready && i === got;
          const last = gift.kind === 'staff';
          const look = taken ? 'border-emerald-700 bg-emerald-600 text-white' : now ? 'border-amber-500 bg-[#ffe28a] text-[#713f12]' : last ? 'border-blue-500 bg-[#dbeafe] text-blue-950' : 'border-slate-300 bg-slate-100 text-slate-700';
          return (
            <li key={i} aria-current={now ? 'step' : undefined} aria-label={`Dia ${i + 1}: ${giftText(gift)}${taken ? ', recebido' : ''}`}
              className={`relative grid grid-cols-[minmax(0,1fr)] content-between justify-items-center overflow-hidden rounded-lg border-2 pt-1 text-center ${last ? 'col-start-4 row-span-2 row-start-1' : 'h-19 pb-1'} ${look} ${now ? 'outline-2 outline-offset-1 outline-amber-600' : ''}`}>
              <span className="text-[11px] leading-4 font-bold whitespace-nowrap">{now ? 'Hoje' : `Dia ${i + 1}`}</span>
              {last ? (
                <>
                  <span className="w-full text-xs leading-4 font-extrabold">{shortName(staffConfig(gift.id).name)}<span className="block text-[11px] font-semibold">Rara</span></span>
                  <StaffPhoto id={gift.id} className={`size-20 max-w-none self-end max-[340px]:size-16 ${taken ? 'opacity-50' : ''}`} />
                  {taken && <span className="absolute inset-x-0 bottom-4 text-4xl font-extrabold">✓</span>}
                </>
              ) : taken ? <span className="self-center text-2xl leading-8 font-extrabold">✓</span> : (
                <>
                  <GameIcon name={gift.kind === 'money' ? 'cash' : 'wildcard'} className="size-7" />
                  <span className="text-xs leading-4 font-extrabold whitespace-nowrap max-[340px]:text-[11px]">{gift.kind === 'money' ? compactDollars(welcomeMoney(gift.minutes), 10_000) : `+${gift.amount}`}</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {ready ? (
        // A chegada de alguém abre em tela cheia, que espera este quadro fechar.
        <button data-tutorial-id="welcome-claim" className={`h-12 w-full text-base font-extrabold ${BUTTON_LOOK.green}`}
          onClick={(e) => { const panel = e.currentTarget.closest('dialog'); if (daily.claimWelcome()?.kind === 'staff') panel?.close(); }}>
          RECEBER {WELCOME_GIFTS[got].kind === 'staff' ? 'PRESENTE' : giftText(WELCOME_GIFTS[got])}
        </button>
      ) : <p role="status" className="m-0 text-left text-xs leading-4 font-semibold text-slate-600">{got < WELCOME_DAYS ? `Recebido! Volte amanhã: ${giftText(WELCOME_GIFTS[got])}. Se faltar um dia, nada se perde.` : 'Você recebeu todos! Amanhã começa a sequência de fichas coringa.'}</p>}
    </section>
  );
}

/** Quadro das missões do dia: nos primeiros dias, o calendário de boas-vindas no lugar da sequência. Depois, o prêmio de completar, as três tarefas, a sequência de dias e um só botão, que resgata tudo o que está pronto. */
export function DailyPanel({ onGo, onClose }: { onGo: (kind: DailyKind) => void; onClose: () => void }) {
  const daily = useDailyStore();
  const game = useGameStore();
  const now = useNow(true);
  const { tasks, totals, claimReady } = daily;
  const done = tasks.filter((t) => t.claimed).length;
  const ready = readyTasks(daily, game);
  const open = daily.day !== '';
  const complete = open && done === tasks.length;
  const today = dayOf(now);
  const welcome = welcomeActive(daily, today);
  const days = streakDone(daily, daily.day);
  return (
    <Modal board icon="trophy" title="MISSÕES DO DIA" detail={open ? `${done}/${tasks.length}` : ''} onClose={onClose}
      footer={(
        <div className="grid justify-items-center gap-2.5">
          <span className="rounded-full bg-red-700 px-3 py-1 text-xs leading-4 font-bold text-white"><InlineIcon name="time" />{open ? 'Novas tarefas em' : 'Novo dia em'} <span className="tabular-nums">{countdown(nextMidnight(now), now)}</span></span>
          {ready > 0 && (
            // O prêmio do dia abre em tela cheia, que espera este quadro fechar.
            <button className={`claim h-13 w-full max-w-64 text-lg font-extrabold ${BUTTON_LOOK.green}`} onClick={(e) => { const panel = e.currentTarget.closest('dialog'); if (claimReady()) panel?.close(); }}>
              RESGATAR {money(taskMoney() * ready + (done + ready === tasks.length ? dayMoney() : 0))}
            </button>
          )}
        </div>
      )}>
      {welcome && <WelcomeCalendar today={today} />}
      {!open && <p className={`m-0 p-2.5 text-left text-[13px] leading-[18px] font-semibold ${CARD}`}>As três missões do dia chegam no nível {DAILY_RULES.minChiefLevel} de chefe. Atenda chamados para ganhar reputação.</p>}
      {open && <section className="flex items-center gap-3 rounded-xl border-2 border-amber-500 bg-linear-to-b from-[#ffe28a] to-[#f9bf3b] px-3 py-2 shadow-[0_2px_0_#b45309]">
        <GameIcon name={complete ? 'money_case_open' : 'money_case_closed'} className="w-18 max-[340px]:w-12" />
        <div className="grid min-w-0 gap-1.5">
          <h3 className="m-0 text-base leading-5 font-extrabold text-[#713f12]">{complete ? 'Dia completo! ✓' : 'Complete as três'}</h3>
          <div className="flex flex-wrap gap-1.5">
            <Pill color="bg-[#fffbeb] text-green-800"><InlineIcon name="cash" />{money(dayMoney())}</Pill>
            {!welcome && <Pill color="bg-[#fffbeb] text-amber-900"><InlineIcon name="wildcard" />+{coringa(dayWildcards(daily, daily.day))}</Pill>}
          </div>
        </div>
      </section>}
      <ul className="m-0 mt-2.5 grid list-none gap-2.5 p-0">
        {tasks.map((task) => {
          const { progress, target, ready: canClaim } = taskStatus(task, totals, game);
          const { title } = DAILY_TASKS[task.kind];
          return (
            <li key={task.kind} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 p-2.5 ${CARD} ${canClaim ? 'outline-2 outline-emerald-600' : ''}`}>
              <GameIcon name={DAILY_ICON[task.kind]} className="size-12 rounded-lg bg-[#dfe7f1] p-1" />
              <div className="grid gap-1.5">
                <strong className="text-[13px] leading-4">{title}</strong>
                <span className="flex items-center gap-1.5">
                  <span role="progressbar" aria-label={title} aria-valuenow={progress} aria-valuemax={target} className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#e2dccd]"><span className="block h-full rounded-full bg-linear-to-b from-emerald-400 to-emerald-600" style={{ width: `${(progress / target) * 100}%` }} /></span>
                  <span className="text-xs leading-4 font-bold text-slate-700 tabular-nums">{progress}/{target}</span>
                </span>
                <span className="flex"><Pill color="bg-green-100 text-green-800">{money(taskMoney())}</Pill></span>
              </div>
              {task.claimed ? <span className="w-16 text-center text-[13px] font-extrabold text-emerald-700">✓ Feita</span>
                : canClaim ? <span className="w-16 rounded-full bg-emerald-600 py-1 text-center text-xs leading-4 font-extrabold text-white">Pronta!</span>
                  : <button className={`h-11 w-16 px-0 text-sm font-extrabold ${BUTTON_LOOK.blue}`} aria-label={`Ir para: ${title}`} onClick={() => onGo(task.kind)}>Ir</button>}
            </li>
          );
        })}
      </ul>
      {!welcome && <section className={`mt-2.5 p-2.5 ${CARD}`}>
        <h3 className="m-0 text-[13px] leading-4 font-extrabold">Sequência de {STREAK_DAYS} dias</h3>
        <ol className="m-0 my-2 flex list-none gap-1.5 p-0">
          {DAILY_RULES.streakWildcards.map((prize, i) => {
            const last = i === STREAK_DAYS - 1;
            const got = i < days;
            const today = !complete && i === days;
            const look = got ? 'border-emerald-700 bg-emerald-600 text-white' : last ? 'border-amber-500 bg-[#ffe28a] text-[#713f12]' : 'border-slate-300 bg-slate-100 text-slate-700';
            return (
              <li key={i} aria-current={today ? 'step' : undefined} aria-label={`Dia ${i + 1}: ${coringa(prize)}${got ? ', recebido' : ''}`}
                className={`grid h-15 content-center justify-items-center gap-0.5 rounded-lg border-2 text-center ${last ? 'flex-[1.5]' : 'flex-1'} ${look} ${today ? 'outline-2 outline-offset-1 outline-blue-600' : ''}`}>
                <span className="text-[11px] leading-4 font-bold whitespace-nowrap">{today ? 'Hoje' : `Dia ${i + 1}`}</span>
                {got ? <span className="text-lg leading-6 font-extrabold">✓</span>
                  : <span className="flex items-center gap-0.5 text-sm leading-6 font-extrabold"><GameIcon name="wildcard" className={last ? 'size-6' : 'size-4'} />+{prize}</span>}
              </li>
            );
          })}
        </ol>
        <p className="m-0 text-left text-xs leading-4 font-semibold text-slate-600">{complete && days === STREAK_DAYS ? 'Sequência completa! Amanhã começa outra.' : 'Complete as três todos os dias. Se faltar um dia, volta ao dia 1.'}</p>
      </section>}
    </Modal>
  );
}
