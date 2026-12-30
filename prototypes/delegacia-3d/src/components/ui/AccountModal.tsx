// PROTOTYPE - NOT FOR PRODUCTION
import { BUTTON_LOOK } from './buttonLook.ts';
import { useEffect } from 'react';
import { useSoundStore } from '../../store/soundStore.ts';
import { useAccountStore } from '../../store/accountStore.ts';
import { InlineIcon } from './GameIcon.tsx';
import { duration } from './labels.ts';
import { Modal } from './Modal.tsx';
import { SaveChoice } from './SaveChoice.tsx';
import { useConfirm } from './useConfirm.ts';
import { useNow } from './useNow.ts';

const BUTTON = 'min-h-12 w-full px-3 text-sm leading-5 font-bold';
const PRIMARY = `${BUTTON} ${BUTTON_LOOK.green}`;
const PLAIN = `${BUTTON} ${BUTTON_LOOK.gray}`;
const TEXT = 'm-0 text-left text-sm leading-5 text-slate-600';

function SoundSwitch({ label, on, words, onToggle }: { label: string; on: boolean; /** Ligado e desligado. */ words: readonly [string, string]; onToggle: () => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={onToggle} className="flex min-h-12 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800">
      {label}
      <span className="flex items-center gap-2" aria-hidden>
        <span className="text-xs text-slate-600">{words[on ? 0 : 1]}</span>
        <span className={`flex h-6 w-11 rounded-full p-0.5 ${on ? 'justify-end bg-emerald-600' : 'bg-slate-400'}`}><span className="size-5 rounded-full bg-white shadow" /></span>
      </span>
    </button>
  );
}

/** Ajustes: sons, música e a conta do jogador. Entrar com Google, situação do save na nuvem e a escolha entre dois progressos. */
export function AccountModal({ onClose, onToggleDev }: { onClose: () => void; /** Só com `npm run dev`. */ onToggleDev?: () => void }) {
  const { phase, user, message, lastSyncAt, prepare, signIn, signOut, sync, erase } = useAccountStore();
  const { on, music, toggle } = useSoundStore();
  const now = useNow(true);
  const erasing = useConfirm(() => { void erase(); });
  useEffect(() => { void prepare(); }, [prepare]);
  const status = phase === 'syncing' ? 'Salvando na nuvem…'
    : phase === 'error' ? 'O save na nuvem falhou. O progresso está guardado neste aparelho.'
      : lastSyncAt ? `Salvo na nuvem ${now - lastSyncAt < 60_000 ? 'agora há pouco' : `há ${duration(now - lastSyncAt)}`}.` : '';
  return (
    <Modal sheet="tall" theme="blue" icon="gear" title="AJUSTES" detail="" onClose={onClose}>
      <div className="grid gap-3">
        {phase !== 'choice' && (
          <>
            <SoundSwitch label="Sons" on={on} words={['Ligados', 'Desligados']} onToggle={() => toggle('on')} />
            <SoundSwitch label="Música" on={music} words={['Ligada', 'Desligada']} onToggle={() => toggle('music')} />
          </>
        )}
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
