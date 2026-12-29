// PROTOTYPE - NOT FOR PRODUCTION
import { BUTTON_LOOK } from './buttonLook.ts';
import { useEffect, useState, type ComponentType } from 'react';
import { useAccountStore } from '../../store/accountStore.ts';
import { startClock } from '../../systems/gameClock.ts';
import { SaveChoice } from './SaveChoice.tsx';

/** O jogo em si, com a cena 3D: é a parte pesada, baixada enquanto a abertura aparece. */
const loadGame = () => import('../../App.tsx').then((m) => m.App);
/** Tempo mínimo da abertura, para o título não piscar (ms). */
const MIN_MS = 1500;
/** Depois disto sem resposta da conta, dá para jogar sem esperar (ms). */
const SLOW_MS = 8000;

const BUTTON = 'min-h-13 w-full rounded-xl px-4 text-base font-extrabold';
const PRIMARY = `min-h-13 w-full px-4 text-base font-extrabold ${BUTTON_LOOK.green}`;
const PLAIN = 'min-h-11 w-full rounded-xl bg-transparent text-sm font-bold text-slate-200 underline underline-offset-4';

const GoogleLogo = () => (
  <svg aria-hidden viewBox="0 0 48 48" className="size-5 shrink-0">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/** Abertura: título, carregamento do jogo e login. Quem já entrou antes conecta sozinho e vai direto para a delegacia. */
export function TitleScreen() {
  const { phase, user, message, prepare, signIn } = useAccountStore();
  const [game, setGame] = useState<{ App: ComponentType } | null>(null);
  const [broken, setBroken] = useState(false);
  const [shown, setShown] = useState(false);
  const [slow, setSlow] = useState(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    loadGame().then((App) => setGame({ App }), () => setBroken(true));
    void prepare();
    const timers = [setTimeout(() => setShown(true), MIN_MS), setTimeout(() => setSlow(true), SLOW_MS)];
    return () => timers.forEach(clearTimeout);
  }, [prepare]);
  // Conta conectada e save conferido: entra sozinho.
  useEffect(() => { if (game && shown && user && phase === 'synced') setPlaying(true); }, [game, shown, user, phase]);
  // O relógio do jogo só anda com ele aberto.
  useEffect(() => (playing ? startClock() : undefined), [playing]);
  if (playing && game) return <game.App />;

  const play = () => setPlaying(true);
  const waiting = phase === 'idle' || phase === 'loading' || phase === 'syncing';
  const status = !game ? 'Carregando a delegacia…' : phase === 'syncing' && user ? `Entrando como ${user.name || user.email}…` : waiting ? 'Conectando com o Google…' : '';
  const progress = 0.1 + (game ? 0.5 : 0) + (waiting ? 0 : 0.4);
  return (
    <main className="frame title-screen flex flex-col items-center overflow-y-auto px-5 pt-[max(28px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] text-center text-white">
      {/* O título e a delegacia estão na imagem de fundo (`.title-screen`). */}
      <h1 className="sr-only">Chefe de Plantão</h1>
      <div className="mt-auto grid w-full max-w-sm gap-2">
        {broken ? (
          <>
            <p className="m-0 text-sm leading-5" role="alert">Não foi possível carregar o jogo. Confira a conexão.</p>
            <button className={PRIMARY} onClick={() => location.reload()}>Tentar de novo</button>
          </>
        ) : phase === 'choice' ? (
          <div className="grid gap-3 rounded-2xl bg-slate-100 p-3"><SaveChoice /></div>
        ) : status ? (
          <>
            <div aria-hidden className="h-2.5 overflow-hidden rounded-full bg-white/15"><span className="block h-full rounded-full bg-[#ffce4a] transition-[width] duration-500" style={{ width: `${progress * 100}%` }} /></div>
            <p className="m-0 truncate text-sm leading-6 text-slate-200" role="status">{status}</p>
            {slow && game && <button className={PLAIN} onClick={play}>Jogar sem esperar</button>}
          </>
        ) : (
          <>
            {phase === 'signed_out' && (
              <button className={`${BUTTON} flex items-center justify-center gap-3 bg-white text-slate-800 shadow-lg hover:bg-slate-100`} onClick={() => { void signIn(); }}><GoogleLogo />Entrar com Google</button>
            )}
            {phase === 'error' && !user && <button className={PRIMARY} onClick={() => { void prepare(); }}>Tentar conectar de novo</button>}
            {phase === 'off' || user ? <button className={PRIMARY} onClick={play}>Jogar</button> : <button className={PLAIN} onClick={play}>Jogar sem conta</button>}
            {phase === 'signed_out' && !message && <p className="m-0 text-xs leading-4 text-slate-300">Com a conta, o progresso fica salvo na nuvem. Sem ela, só neste aparelho.</p>}
          </>
        )}
        {message && <p className="m-0 text-sm leading-5 font-semibold text-amber-300" role="alert">{message}</p>}
      </div>
    </main>
  );
}
