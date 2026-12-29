// PROTOTYPE - NOT FOR PRODUCTION
import { MetricIcon, type Glyph } from './MetricIcon.tsx';

/** Símbolo, nome e valor de uma linha. */
export type LevelRow = readonly [icon: Glyph, label: string, value: string];

/** Os valores da sala; com `next`, também os do próximo nível, onde mudam. */
export function LevelRows({ rows, next }: { rows: readonly LevelRow[]; next?: readonly LevelRow[] }) {
  return (
    <dl className="m-0 grid grid-cols-1 rounded-xl border border-(--line) bg-white px-3 shadow-sm">
      {rows.map(([icon, label, value], i) => {
        const after = next?.[i][2];
        return (
          <div key={label} className="items-center border-slate-200 py-2 last:border-0">
            <dt className="flex items-center gap-2 text-xs font-semibold text-slate-600"><MetricIcon name={icon} className="size-5" />{label}</dt>
            <dd className="flex items-center gap-1.5 text-sm leading-5 font-bold">
              {value}
              {after && after !== value && <><span role="img" aria-label="passa para" className="font-normal text-slate-500">→</span><span className="rounded-md bg-emerald-100 px-1.5 text-emerald-800">{after}</span></>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export const seconds = (s: number) => `${s.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} s`;
