// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect } from 'react';
import { useAccountStore } from '../../store/accountStore.ts';
import { InlineIcon } from './GameIcon.tsx';
import { duration } from './labels.ts';
import { Modal } from './Modal.tsx';
import { SaveChoice } from './SaveChoice.tsx';
import { useConfirm } from './useConfirm.ts';
import { useNow } from './useNow.ts';

const BUTTON = 'min-h-12 w-full rounded-xl px-3 text-sm leading-5 font-bold';
const PRIMARY = `${BUTTON} bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 disabled:cursor-default disabled:bg-slate-300 disabled:text-slate-600`;
const PLAIN = `${BUTTON} border border-slate-300 bg-white text-slate-800`;
const TEXT = 'm-0 text-left text-sm leading-5 text-slate-600';

/** Conta do jogador: entrar com Google, situação do save na nuvem e a escolha entre dois progressos. */
export function AccountModal({ onClose, onToggleDev }: { onClose: () => void; /** Só com `npm run dev`. */ onToggleDev?: () => void }) {
  const { phase, user, message, lastSyncAt, prepare, signIn, signOut, sync, erase } = useAccountStore();
  const now = useNow(true);
  const erasing = useConfirm(() => { void erase(); });
  useEffect(() => { void prepare(); }, [prepare]);
  const status = phase === 'syncing' ? 'Salvando na nuvem…'
    : phase === 'error' ? 'O save na nuvem falhou. O progresso está guardado neste aparelho.'
      : lastSyncAt ? `Salvo na nuvem ${now - lastSyncAt < 60_000 ? 'agora há pouco' : `há ${duration(now - lastSyncAt)}`}.` : '';
  return (
    <Modal sheet="tall" theme="blue" icon="gear" title="CONTA" detail="" onClose={onClose}>
      <div className="grid gap-3">
        {phase === 'choice' ? (
          <SaveChoice />
        ) : user ? (
          <>
            <p className={TEXT}><strong className="block truncate text-slate-900">{user.name || 'Conta Google'}</strong><span className="block truncate">{user.email}</span></p>
            <p className={`${TEXT} ${phase === 'error' ? 'text-amber-800' : ''}`} role="status"><InlineIcon name="cloud" />{status}</p>
            <button className={PRIMARY} disabled={phase === 'syncing'} onClick={() => { void sync(); }}>Salvar agora</button>
            <button className={PLAIN} onClick={() => { void signOut(); }}>Sair</button>
          </>
        ) : (
          <>
            <p className={TEXT}>{phase === 'off' ? 'O login ainda não está configurado nesta versão. O progresso fica salvo neste aparelho.'
              : 'Entre com a sua conta Google para guardar o progresso na nuvem e continuar em outro aparelho. Sem login, ele fica salvo só aqui.'}</p>
            {phase !== 'off' && <button className={PRIMARY} disabled={phase !== 'signed_out'} onClick={() => { void signIn(); }}>{phase === 'loading' || phase === 'idle' ? 'Carregando…' : 'Entrar com Google'}</button>}
            {phase === 'error' && <button className={PLAIN} onClick={() => { void prepare(); }}>Tentar de novo</button>}
          </>
        )}
        {message && <p className="m-0 text-left text-xs leading-4 font-semibold text-amber-800" role="alert">{message}</p>}
        {user && (
          <button className="min-h-10 w-full rounded-xl bg-transparent text-xs font-bold text-red-700" onClick={erasing.onClick}>
            {erasing.sure ? 'Toque de novo para apagar a conta e o save da nuvem' : 'Apagar meus dados da nuvem'}
          </button>
        )}
        {onToggleDev && <button className={PLAIN} onClick={(e) => { onToggleDev(); e.currentTarget.closest('dialog')?.close(); }}>Controles de teste</button>}
      </div>
    </Modal>
  );
}
