// PROTOTYPE - NOT FOR PRODUCTION
import { SEIZED_ITEMS, SEIZURE_RULES } from '../../config/seizures.ts';
import { equipmentValue } from '../../store/mapStore.ts';
import { auctionQuote, shelfSpace, useSeizureStore } from '../../store/seizureStore.ts';
import { useStaffStore } from '../../store/staffStore.ts';
import { EquipmentPanel } from './EquipmentPanel.tsx';
import { GameIcon } from './GameIcon.tsx';
import { compactDollars, dollars, finePercent } from './labels.ts';
import type { RoomModalProps } from './RoomSheet.tsx';

/** Provas e Apreensões: equipamentos na grade; o que está guardado e o leilão na aba Apreensões. */
export function EvidenceModal(props: RoomModalProps) {
  const items = useSeizureStore((s) => s.items);
  const auction = useSeizureStore((s) => s.auction);
  // O chefe do setor muda o preço.
  useStaffStore((s) => s.members);
  const space = shelfSpace();
  const { base, full, bonus, total } = auctionQuote(items);
  const fullBonus = finePercent(SEIZURE_RULES.fullBonus);
  return (
    <EquipmentPanel {...props} title="PROVAS" sector="evidence" theme="evidence"
      note="Casos resolvidos e Procurados capturados sempre trazem uma apreensão; chamados perigosos, às vezes."
      metrics={[
        ['seizure', 'Guardados', `${items.length}/${space}`],
        ['cash', 'Leilão', compactDollars(total)],
        ['item_stamp', 'Bônus', `+${finePercent(bonus)}`],
        ['item_vault', 'Casos', `+${finePercent(equipmentValue('evidence_locker', 0))}`],
      ]}
      extraTabs={[{
        id: 'seizures',
        label: `Apreensões ${items.length}/${space}`,
        content: (
          <div className="grid gap-2">
            <p className={`m-0 rounded-lg px-2.5 py-1.5 text-left text-xs leading-4 font-semibold ${full ? 'bg-amber-200 text-amber-950' : 'bg-white text-slate-700'}`} role="status">
              {items.length === 0 ? 'Nada guardado ainda. Resolva casos, capture Procurados ou atenda chamados perigosos.'
                : full ? `Prateleiras cheias: o leilão paga +${fullBonus}, mas a próxima apreensão se perde.`
                  : `Encha as prateleiras para o leilão pagar +${fullBonus}, ou venda agora.`}
            </p>
            <ul className="m-0 grid list-none grid-cols-1 gap-1.5 p-0">
              {items.map(({ id, kind, value, from }) => (
                <li key={id} className="flex items-center gap-2.5 rounded-xl border border-(--line) bg-white px-2.5 py-1.5 text-left text-slate-900">
                  <GameIcon name={SEIZED_ITEMS[kind].icon} className="size-8 text-xl" />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-[13px] leading-4.5 font-bold">{SEIZED_ITEMS[kind].name}</strong>
                    <span className="block truncate text-[11px] leading-4 text-slate-600">{from}</span>
                  </span>
                  <span className="text-[13px] font-bold tabular-nums">{dollars(value)}</span>
                </li>
              ))}
            </ul>
          </div>
        ),
        footer: (
          <button disabled={items.length === 0} onClick={() => auction()}
            className="grid h-12 w-full content-center rounded-xl bg-emerald-600 text-white disabled:cursor-default disabled:bg-slate-300 disabled:text-slate-600">
            <strong className="text-sm leading-5 font-extrabold">LEILOAR TUDO{items.length > 0 && ` • ${dollars(total)}`}</strong>
            {items.length > 0 && <span className="text-[11px] leading-4 font-semibold">{dollars(base)} + {finePercent(bonus)} de bônus</span>}
          </button>
        ),
      }]} />
  );
}
