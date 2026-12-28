// PROTOTYPE - NOT FOR PRODUCTION
import { useAccountStore, type SaveSummary } from '../../store/accountStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { InlineIcon } from './GameIcon.tsx';
import { compactDollars } from './labels.ts';
import { useNow } from './useNow.ts';

const dateTime = (ms: number) => new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Um dos dois progressos, com o botão que o escolhe. */
function Progress({ icon, name, save, onPick }: { icon: string; name: string; save: SaveSummary | null; onPick: () => void }) {
  return (
    <section className="grid content-between gap-2 rounded-xl border border-slate-300 bg-white p-2.5 text-left text-xs leading-5 text-slate-700">
      <div>
        <strong className="block text-sm text-slate-900"><InlineIcon name={icon} />{name}</strong>
        {save ? (
          <>
            <span className="block text-lg leading-7 font-extrabold text-emerald-700">{compactDollars(save.money, 100_000)}</span>
            <span className="block">Reputação {save.reputation.toLocaleString('pt-BR')}</span>
            <span className="block">Recepção nv. {save.receptionLevel}</span>
            <span className="block">Fichamento nv. {save.bookingLevel}</span>
            <span className="block text-slate-500">{dateTime(save.savedAt)}</span>
          </>
        ) : <span className="block text-amber-800">Não foi possível ler este progresso.</span>}
      </div>
      <button className="min-h-12 w-full rounded-xl bg-emerald-600 px-3 text-sm leading-5 font-bold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-default disabled:bg-slate-300 disabled:text-slate-600"
        disabled={!save} aria-label={`Usar o progresso: ${name}`} onClick={onPick}>Usar este</button>
    </section>
  );
}

/** Há um progresso no aparelho e outro na nuvem: o jogador escolhe com qual ficar. */
export function SaveChoice() {
  const { remote, choose } = useAccountStore();
  const { money, reputation, receptionLevel, bookingLevel } = useGameStore();
  const now = useNow(true);
  return (
    <>
      <p className="m-0 text-left text-sm leading-5 text-slate-600">Há <strong>dois progressos</strong> diferentes. Escolha com qual continuar: o outro será substituído.</p>
      <div className="grid grid-cols-2 gap-2">
        <Progress icon="seized_phones" name="Aparelho" save={{ money, reputation, receptionLevel, bookingLevel, savedAt: now }} onPick={() => { void choose('device'); }} />
        <Progress icon="cloud" name="Nuvem" save={remote} onPick={() => { void choose('cloud'); }} />
      </div>
      <p className="m-0 text-left text-xs leading-4 text-slate-500">Enquanto você não escolher, nada é salvo na nuvem.</p>
    </>
  );
}
