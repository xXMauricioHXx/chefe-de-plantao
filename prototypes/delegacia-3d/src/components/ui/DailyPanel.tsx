// PROTOTYPE - NOT FOR PRODUCTION
import { DAILY_RULES, DAILY_TASKS, type DailyKind } from '../../config/daily.ts';
import { dayMoney, daysDone, nextMidnight, taskMoney, taskStatus, useDailyStore } from '../../store/dailyStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { BUTTON_LOOK } from './buttonLook.ts';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { compactDollars, DAILY_ICON } from './labels.ts';
import { Modal } from './Modal.tsx';
import { Pill } from './Pills.tsx';
import { countdown, useNow } from './useNow.ts';

const Money = ({ n }: { n: number }) => <Pill color="bg-green-100 text-green-800">+{compactDollars(n, 100_000)}</Pill>;
const Wildcards = ({ n }: { n: number }) => <Pill color="bg-amber-100 text-amber-900"><InlineIcon name="wildcard" />+{n} fichas coringa</Pill>;

/** As três tarefas de hoje, o prêmio de completar o dia e os dias da semana. */
export function DailyPanel({ onGo, onClose }: { onGo: (kind: DailyKind) => void; onClose: () => void }) {
  const daily = useDailyStore();
  const game = useGameStore();
  const now = useNow(true);
  const { tasks, totals, claimTask } = daily;
  const done = tasks.filter((t) => t.claimed).length;
  const days = Math.min(DAILY_RULES.weekDays, daysDone(daily, daily.day));
  return (
    <Modal sheet="max" theme="blue" icon="trophy" title="MISSÕES DO DIA" detail={`${done}/${tasks.length}`} onClose={onClose}>
      <p className="m-0 mb-2.5 text-center text-xs leading-4 font-semibold text-slate-600"><InlineIcon name="time" />Novas tarefas em <span className="tabular-nums">{countdown(nextMidnight(now), now)}</span></p>
      <ul className="m-0 grid list-none gap-2 p-0">
        {tasks.map((task, i) => {
          const { progress, target, ready } = taskStatus(task, totals, game);
          const { title } = DAILY_TASKS[task.kind];
          return (
            <li key={task.kind} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border bg-white p-2.5 shadow-sm ${ready ? 'border-emerald-600' : 'border-slate-200'}`}>
              <GameIcon name={DAILY_ICON[task.kind]} className="size-11 rounded-lg bg-slate-100 p-1.5" />
              <div className="grid gap-1.5">
                <strong className="text-[13px] leading-4">{title}</strong>
                <span className="flex items-center gap-1.5">
                  <span role="progressbar" aria-label={title} aria-valuenow={progress} aria-valuemax={target} className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200"><span className="block h-full rounded-full bg-emerald-600" style={{ width: `${(progress / target) * 100}%` }} /></span>
                  <span className="text-[11px] leading-4 font-bold text-slate-700 tabular-nums">{progress}/{target}</span>
                </span>
                <span className="flex text-[11px] font-bold"><Money n={taskMoney()} /></span>
              </div>
              {task.claimed ? <span className="w-20 text-center text-xs font-extrabold text-emerald-700">✓ Feita</span>
                // O prêmio do dia abre em tela cheia, que espera este painel fechar.
                : ready ? <button className={`h-11 w-20 px-0 text-xs font-extrabold ${BUTTON_LOOK.green}`} aria-label={`Resgatar: ${title}`} onClick={(e) => { const panel = e.currentTarget.closest('dialog'); if (claimTask(i)) panel?.close(); }}>RESGATAR</button>
                  : <button className={`h-11 w-20 px-0 text-xs font-bold ${BUTTON_LOOK.gray}`} aria-label={`Ir para: ${title}`} onClick={() => onGo(task.kind)}>Ir</button>}
            </li>
          );
        })}
      </ul>
      <section className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-2.5">
        <h3 className="m-0 flex items-center gap-1.5 text-[13px] leading-5 font-extrabold"><span className="flex-1">{done === tasks.length ? 'Dia completo!' : 'Complete as três'}</span></h3>
        <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-bold"><Money n={dayMoney()} /><Wildcards n={DAILY_RULES.dayWildcards} /></div>
      </section>
      <section className="mt-2 rounded-xl border border-slate-200 bg-white p-2.5">
        <h3 className="m-0 text-[13px] leading-5 font-extrabold">Dias completos nesta semana</h3>
        <div role="img" aria-label={`${days} de ${DAILY_RULES.weekDays} dias`} className="my-2 flex gap-2">
          {Array.from({ length: DAILY_RULES.weekDays }, (_, i) => (
            <span key={i} className={`grid h-8 flex-1 place-items-center rounded-lg text-sm font-extrabold ${i < days ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'}`}>{i < days ? '✓' : i + 1}</span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold"><Wildcards n={DAILY_RULES.weekWildcards} /><span className="font-semibold text-slate-600">Não precisam ser seguidos. Recomeça na segunda.</span></div>
      </section>
    </Modal>
  );
}
