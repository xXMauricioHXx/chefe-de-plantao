// PROTOTYPE - NOT FOR PRODUCTION
import { Clock } from 'lucide-react';
import { useState } from 'react';
import { CASE_RULES } from '../../config/cases.ts';
import { useCaseStore, type PhoneView } from '../../store/caseStore.ts';
import { InlineIcon } from './GameIcon.tsx';
import { CluePill, Gains, Pill } from './Pills.tsx';
import { useConfirm } from './useConfirm.ts';
import { countdown, useNow } from './useNow.ts';

/** Resumo inicial e prêmio de um caso, no computador. O tipo e a urgência ficam no título do painel. */
export function CaseSummary({ view }: { view: PhoneView }) {
  const now = useNow(view.decideBy !== null);
  return (
    <>
      <p className="about">{view.summary}</p>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
        <Gains reward={view.reward} tokens={0} each="" /><CluePill />
        {view.decideBy !== null && <Pill color="bg-slate-200 text-slate-800"><InlineIcon name="wait" />Decidir em {countdown(view.decideBy, now)}</Pill>}
      </div>
    </>
  );
}

const ACTION = 'min-h-0 h-11 flex-1 rounded-xl text-sm font-extrabold';

/** Aceitar ou recusar. Recusar pede um segundo toque, porque o caso só volta depois de um tempo. */
export function CaseDecision({ id, onDecided }: { id: string; onDecided?: (status: 'accepted' | 'rejected') => void }) {
  const { acceptCase, rejectCase } = useCaseStore();
  const [error, setError] = useState<string | null>(null);
  const decide = (status: 'accepted' | 'rejected') => {
    const result = status === 'accepted' ? acceptCase(id) : rejectCase(id);
    if (result.ok) onDecided?.(status);
    else setError(result.reason);
  };
  const { sure, onClick } = useConfirm(() => decide('rejected'));
  return (
    <>
      <div className="mt-2.5 flex gap-2">
        <button onClick={onClick} className={`${ACTION} border ${sure ? 'border-red-700 bg-red-700 text-white' : 'border-red-200 bg-red-50 text-red-700'}`}>{sure ? 'Confirmar recusa' : 'Recusar'}</button>
        <button data-tutorial-id="case-accept" onClick={() => decide('accepted')} className={`${ACTION} bg-emerald-600 text-white shadow-sm hover:bg-emerald-700`}>Aceitar</button>
      </div>
      <p role="status" className={`m-0 mt-2 flex min-h-4 items-center justify-center gap-1 text-center text-[11px] leading-4 font-semibold ${error || sure ? 'text-red-700' : 'text-slate-600'}`}>{!error && <Clock aria-hidden className="size-3.5 shrink-0" />}{error ?? `Um caso recusado só volta depois de ${CASE_RULES.repeatMinutes} min.`}</p>
    </>
  );
}
