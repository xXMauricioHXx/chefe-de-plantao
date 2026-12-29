// PROTOTYPE - NOT FOR PRODUCTION
import { BUTTON_LOOK } from './buttonLook.ts';
import { offlineRate, RECEPTION_MAX } from '../../config/economy.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { isCapped, offlineCap, offlinePerMinute, useOfflineStore } from '../../store/offlineStore.ts';
import { compactDollars, dollars, duration, finePercent } from './labels.ts';
import { LevelRows } from './LevelRows.tsx';
import { Modal } from './Modal.tsx';

/** Ao voltar: quanto a delegacia rendeu sem o jogador. Fechar de qualquer jeito também coleta. */
export function OfflineModal() {
  const { money, ms, collect } = useOfflineStore();
  const level = useGameStore((s) => s.receptionLevel);
  if (money === 0) return null;
  const capped = isCapped({ money, ms });
  const cap = offlineCap();
  const canGrow = level < RECEPTION_MAX;
  return (
    <Modal sheet="half" theme="blue" icon="night" title="ENQUANTO VOCÊ ESTAVA FORA" detail="" onClose={collect}
      footer={(
        <button onClick={(e) => e.currentTarget.closest('dialog')?.close()}
          className={`h-12 w-full text-base font-extrabold ${BUTTON_LOOK.green}`}>COLETAR</button>
      )}>
      <p className="m-0 text-center text-sm leading-5 text-slate-600">A delegacia continuou trabalhando e rendeu</p>
      <p className="m-0 mb-2 text-center text-4xl leading-12 font-extrabold text-emerald-700 tabular-nums" title={dollars(money)}>+{compactDollars(money, 1_000_000)}</p>
      <div className="[--line:#cbd5e1]"><LevelRows rows={[
        ['time', 'Tempo que rendeu', duration(ms)],
        ['cash', 'Renda com o jogo fechado', `${compactDollars(Math.round(offlinePerMinute()), 100_000)}/min`],
      ]} /></div>
      <p className={`m-0 mt-2 text-center text-xs leading-4 font-semibold ${capped ? 'text-amber-800' : 'text-slate-600'}`}>
        {capped ? `Limite de ${duration(cap)} atingido.` : `Rende ${finePercent(offlineRate(level))} do normal, por até ${duration(cap)}.`}
        {canGrow ? ' Melhore os Equipamentos da Recepção para aumentar.' : capped && ' Volte antes para continuar rendendo.'}
      </p>
    </Modal>
  );
}
