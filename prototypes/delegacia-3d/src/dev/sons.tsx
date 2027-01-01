// PROTOTYPE - NOT FOR PRODUCTION
/** Página de desenvolvimento: cada ação do jogo com o som que ela faz hoje. Usa a lista e o tocador do próprio jogo. */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createSoundPlayer } from '../components/ui/soundPlayer.ts';
import { MUSIC, SOUND_IDS, SOUNDS, type SoundId } from '../config/sounds.ts';
import './sons.css';

const ACTIONS: Record<SoundId, { name: string; actions: readonly string[] }> = {
  boss: { name: 'Chefão preso', actions: ['Prender o chefão de uma quadrilha'] },
  caught: { name: 'Procurado preso', actions: ['Prender um comparsa', 'Prender um braço direito'] },
  mission: { name: 'Missão completa', actions: ['Resgatar missão com tela de prêmio', 'Completar as três missões do dia'] },
  success: { name: 'Sucesso', actions: ['Concluir um caso'] },
  fail: { name: 'Falha', actions: ['Um caso falhou', 'Um procurado escapou'] },
  phone: { name: 'Telefone', actions: ['Chegou um chamado', 'Chegou um caso novo'] },
  built: { name: 'Obra pronta', actions: ['Uma sala ou área ficou pronta', 'Uma melhoria com espera terminou'] },
  siren: { name: 'Sirene', actions: ['Equipe sai para um chamado', 'Equipe sai em patrulha'] },
  radio: { name: 'Rádio', actions: ['Equipe sai para uma etapa de caso', 'Equipe sai para uma captura'] },
  coins: { name: 'Receber dinheiro', actions: ['Resgatar missão sem tela de prêmio', 'Fechar uma tela de prêmio', 'Coletar o que rendeu com o jogo fechado'] },
  buy: { name: 'Gastar', actions: ['Melhorar sala, item ou equipamento', 'Contratar um funcionário', 'Construir ou comprar uma área', 'Comprar uma viatura', 'Acelerar uma obra com gemas'] },
  denied: { name: 'Negado', actions: ['Tocar em um botão apagado'] },
  mouse: { name: 'Mouse', actions: ['Qualquer clique com o computador aberto'] },
  open: { name: 'Abrir tela', actions: ['Abrir uma janela', 'Tocar em uma sala no mapa'] },
  tap: { name: 'Toque', actions: ['Apertar um botão qualquer'] },
};
const SILENT = ['Encontrar uma pista de procurado', 'Uma missão ficou pronta', 'Fechar uma tela tocando fora dela', 'Um policial se feriu', 'Uma viatura foi para a oficina', 'Dinheiro que entra sozinho'];

const player = createSoundPlayer();
const wait = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000));
/** Muda a cada toque: interrompe a sequência de "Tocar todos". */
let turn = 0;

async function start(id: SoundId) {
  await Promise.all([player.context.resume(), player.loaded]);
  player.stopAll();
  return player.play(id);
}

function App() {
  /** Ação ou som tocando agora. */
  const [now, setNow] = useState('');
  const [music, setMusic] = useState(false);
  const playMusic = (on: boolean) => { setMusic(on); void player.context.resume(); void player.setMusic(on); };
  const play = async (id: SoundId, key: string) => {
    const mine = ++turn;
    setNow(key);
    await wait(await start(id));
    if (mine === turn) setNow('');
  };
  const playAll = async () => {
    const mine = ++turn;
    for (const id of SOUND_IDS) {
      const length = await start(id);
      if (mine !== turn) return;
      setNow(id);
      document.getElementById(id)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await wait(length + 0.6);
      if (mine !== turn) return;
    }
    setNow('');
  };
  const stop = () => { turn++; player.stopAll(); setNow(''); playMusic(false); };
  return (
    <main>
      <header>
        <h1>Sons do jogo</h1>
        <p>Toque em uma ação para ouvir o som que ela faz hoje, no volume do jogo. Se várias acontecem juntas, só a que está mais acima toca.</p>
        <div className="row"><button className="main" onClick={() => { void playAll(); }}>Tocar todos</button><button onClick={stop}>Parar</button></div>
      </header>
      <section className={music ? 'on' : ''}>
        <h2>Música de fundo</h2>
        <p className="files">{MUSIC.file} a {Math.round(MUSIC.volume * 100)}%, {MUSIC.length} s de música e {MUSIC.gap} s de pausa. Deixe tocando e aperte as ações abaixo para ouvir tudo junto.</p>
        <div className="row"><button aria-pressed={music} onClick={() => playMusic(!music)}>{music ? 'Parar a música' : 'Tocar a música'}</button></div>
      </section>
      {SOUND_IDS.map((id) => (
        <section key={id} id={id} className={now === id || now.startsWith(`${id}:`) ? 'on' : ''}>
          <h2>{ACTIONS[id].name}</h2>
          <p className="files">{SOUNDS[id].map(({ file, at, volume }) => `${file} a ${Math.round(volume * 100)}%${at > 0 ? `, aos ${at.toLocaleString('pt-BR')} s` : ''}`).join(' + ')}</p>
          <div className="row">
            {ACTIONS[id].actions.map((action) => <button key={action} aria-pressed={now === `${id}:${action}`} onClick={() => { void play(id, `${id}:${action}`); }}><span aria-hidden>▶ </span>{action}</button>)}
          </div>
        </section>
      ))}
      <section className="silent"><h2>Sem som hoje</h2><ul>{SILENT.map((s) => <li key={s}>{s}</li>)}</ul></section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
