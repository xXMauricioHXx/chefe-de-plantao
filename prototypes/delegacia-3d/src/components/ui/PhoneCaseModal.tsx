// PROTOTYPE - NOT FOR PRODUCTION
import { ChevronRight, Monitor, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { CASE_RULES } from '../../config/cases.ts';
import { caseConfig, newCases, openCases, phoneView, useCaseStore, type PhoneView } from '../../store/caseStore.ts';
import { CaseDecision } from './CaseDecision.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { CASE_ICON, plural } from './labels.ts';
import { Modal } from './Modal.tsx';
import { CluePill, Gains, Pill } from './Pills.tsx';
import { usePending } from './usePending.ts';
import { countdown, useNow } from './useNow.ts';

const URGENCY: Record<PhoneView['urgency'], string> = { baixa: 'bg-slate-200 text-slate-700', média: 'bg-amber-100 text-amber-900', alta: 'bg-red-100 text-red-800' };
const LINK = 'flex w-full items-center justify-center gap-1.5 bg-transparent text-[13px] font-bold text-emerald-800 underline underline-offset-2';

/** `onDecided` avisa a tela, que guarda o resultado: o cartão some assim que o caso é decidido. */
function CaseCard({ view, now, onDecided, onDetails }: { view: PhoneView; now: number; onDecided: (status: 'accepted' | 'rejected') => void; onDetails: () => void }) {
  return (
    <li className="rounded-xl border border-(--line) bg-white p-3 pb-1 text-slate-900 shadow-sm">
      <div className="flex items-start gap-2.5">
        <GameIcon name={CASE_ICON[view.id]} className="size-12 rounded-lg bg-green-100 p-1.5" />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-[15px] leading-5 font-extrabold">{view.title}</h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
            <Pill color="bg-green-100 text-green-800">{view.type}</Pill>
            <Pill color={URGENCY[view.urgency]}>Urgência {view.urgency}</Pill>
          </div>
        </div>
        {view.decideBy !== null && (
          <span className="shrink-0 rounded-full bg-slate-100 px-2 text-xs leading-5 font-bold tabular-nums"><InlineIcon name="wait" label="Prazo para decidir" />{countdown(view.decideBy, now)}</span>
        )}
      </div>
      <p className="m-0 mt-2.5 text-left text-[13px] leading-[18px] text-slate-700">{view.summary}</p>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold"><Gains reward={view.reward} tokens={0} each="" /><CluePill /></div>
      <CaseDecision id={view.id} onDecided={onDecided} />
      <button className={LINK} onClick={onDetails}><Monitor aria-hidden className="size-4" />Ver detalhes no computador</button>
    </li>
  );
}

/** Todos os casos à espera de decisão, do mais antigo para o mais novo. */
export function PhoneCaseModal({ onOpenComputer, onClose }: { onOpenComputer: (id?: string) => void; onClose: () => void }) {
  const records = useCaseStore((s) => s.records);
  const queue = newCases(records);
  const now = useNow(queue.length > 0);
  const [last, setLast] = useState<{ id: string; status: 'accepted' | 'rejected' } | null>(null);
  const { count: pending, stuck } = usePending();
  const accepted = last?.status === 'accepted';
  return (
    <Modal sheet="max" theme="phone" icon="folder" title="CASOS NOVOS" detail={queue.length > 0 ? plural(queue.length, 'pendente', 'pendentes') : ''} onClose={onClose}>
      <div className="grid grid-cols-1 gap-2.5">
        {pending > 0 && (
          <button className="flex w-full items-center gap-2 rounded-xl border border-amber-300 bg-amber-100 px-3 text-left text-[13px] font-bold text-amber-900" onClick={() => onOpenComputer()}>
            <TriangleAlert aria-hidden className="size-5 shrink-0 text-amber-600" />
            <span className="flex-1">{pending === 1 ? 'Um trabalho parado' : `${pending} trabalhos parados`}: {stuck ? 'veja o que falta' : 'escolha a equipe'}</span><ChevronRight aria-hidden className="size-4 shrink-0" />
          </button>
        )}
        {last && (
          <div role="status" className={`rounded-xl px-3 text-xs font-semibold ${accepted ? 'bg-emerald-100 pt-2 text-emerald-900' : 'bg-slate-200 py-2 text-slate-700'}`}>
            {caseConfig(last.id).title}: {accepted ? 'caso aceito.' : 'caso recusado.'}
            {accepted && <button data-tutorial-id="case-open" className={LINK} onClick={() => onOpenComputer(last.id)}>Abrir no computador</button>}
          </div>
        )}
        {queue.length === 0 && (
          <div className="grid justify-items-center gap-1 py-6 text-center text-sm text-slate-600"><GameIcon name="item_phone" className="size-10 opacity-60 grayscale" />{openCases(records).length >= CASE_RULES.maxOpen ? `Limite de ${CASE_RULES.maxOpen} casos abertos. Conclua um para receber outro.` : 'Nenhum caso novo aguardando decisão.'}</div>
        )}
        {queue.length > 0 && (
          <ul className="m-0 grid list-none grid-cols-1 gap-2.5 p-0">
            {queue.map(phoneView).map((view) => (
              <CaseCard key={view.id} view={view} now={now} onDecided={(status) => setLast({ id: view.id, status })} onDetails={() => onOpenComputer(view.id)} />
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
