// PROTOTYPE - NOT FOR PRODUCTION
import musicUrl from '../../assets/music/background-music.mp3?url';
import { MUSIC, SOUNDS, type SoundId } from '../../config/sounds.ts';

const FILES = Object.fromEntries(Object.entries(import.meta.glob<string>('../../assets/sounds/*.wav', { eager: true, import: 'default', query: '?url' }))
  .map(([path, url]) => [path.split('/').at(-1)!.replace('.wav', ''), url]));

/** Carrega os arquivos e toca os sons de `SOUNDS`. Usado pelo jogo e pela página de sons. */
export function createSoundPlayer() {
  const context = new AudioContext();
  const buffers: Record<string, AudioBuffer> = {};
  const playing = new Map<SoundId, AudioBufferSourceNode[]>();
  // Um arquivo que falhe só deixa de tocar.
  const loaded = Promise.all(Object.entries(FILES).map(([name, url]) =>
    fetch(url).then((r) => r.arrayBuffer()).then((data) => context.decodeAudioData(data)).then((b) => { buffers[name] = b; }).catch(() => console.warn('Som indisponível:', name))));
  let music: AudioBufferSourceNode | null = null;
  let musicOn = false;
  let track: Promise<AudioBuffer> | undefined;
  /** Liga ou desliga a música, que se repete sem parar. O arquivo só é baixado se ela for ligada. */
  const setMusic = async (on: boolean) => {
    musicOn = on;
    if (!on) { music?.stop(); music = null; return; }
    try {
      track ??= fetch(musicUrl).then((r) => r.arrayBuffer()).then((data) => context.decodeAudioData(data));
      const buffer = await track;
      // Enquanto baixava, pode ter sido desligada, já ligada ou o jogo fechado.
      if (!musicOn || music || context.state === 'closed') return;
      music = context.createBufferSource();
      const gain = context.createGain();
      // Cada navegador deixa um silêncio diferente no começo do mp3.
      const from = Math.max(0, buffer.getChannelData(0).findIndex((v) => Math.abs(v) > 0.001)) / buffer.sampleRate;
      music.buffer = buffer;
      music.loop = true;
      music.loopStart = from;
      music.loopEnd = Math.min(buffer.duration, from + MUSIC.loop);
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(MUSIC.volume, context.currentTime + MUSIC.fadeIn);
      music.connect(gain).connect(context.destination);
      music.start(0, from);
    } catch {
      track = undefined;
      if (context.state !== 'closed') console.warn('Música indisponível');
    }
  };
  const stop = (id: SoundId) => playing.get(id)?.forEach((s) => s.stop());
  return {
    context,
    loaded,
    stop,
    setMusic,
    stopAll: () => [...playing.keys()].forEach(stop),
    /** Não se repete em cima de si mesmo. Devolve a duração (s). */
    play: (id: SoundId) => {
      // Parado, o navegador guardaria os sons e tocaria todos de uma vez depois.
      if (context.state !== 'running') return 0;
      stop(id);
      let end = 0;
      playing.set(id, SOUNDS[id].flatMap(({ file, at, volume }) => {
        if (!buffers[file]) return [];
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffers[file];
        gain.gain.value = volume;
        source.connect(gain).connect(context.destination);
        source.start(context.currentTime + at);
        end = Math.max(end, at + buffers[file].duration);
        return [source];
      }));
      return end;
    },
  };
}
