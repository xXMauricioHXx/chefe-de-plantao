// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect } from 'react';
import { SOUND_GATHER_MS, type SoundId } from '../../config/sounds.ts';
import { useRewardStore } from '../../store/rewardStore.ts';
import { useSoundStore } from '../../store/soundStore.ts';
import { hearing, onGameChange, soundFor } from '../../systems/soundEvents.ts';
import { useDialogs } from './dialogStack.ts';
import { createSoundPlayer } from './soundPlayer.ts';

/** Toca os sons e a música do jogo enquanto a tela existir. */
export function useSounds() {
  useEffect(() => {
    if (!('AudioContext' in window)) return;
    const player = createSoundPlayer();
    const { context } = player;
    const play = (id: SoundId) => { if (useSoundStore.getState().on && !document.hidden) player.play(id); };

    // Fica pronta e só se ouve a partir do primeiro toque, quando o navegador libera o som.
    void player.setMusic(useSoundStore.getState().music);

    let before = hearing();
    let acted = false;
    let extra: SoundId[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const listen = () => {
      timer = undefined;
      const now = hearing();
      const sound = soundFor(before, now, acted, extra);
      before = now;
      acted = false;
      extra = [];
      if (sound) play(sound);
    };
    const gather = (...sounds: SoundId[]) => {
      extra.push(...sounds);
      timer ??= setTimeout(listen, SOUND_GATHER_MS);
    };

    /** O navegador só libera o som dentro de um toque; no iPhone, de novo depois de uma ligação. */
    const wake = () => { if (context.state !== 'running') void context.resume().catch(() => {}); };
    const onClick = (e: MouseEvent) => {
      wake();
      acted = true;
      const target = e.target instanceof Element ? e.target : null;
      gather(...(target?.closest('dialog.pc') ? ['mouse' as const] : target?.closest('button') ? ['tap' as const] : []));
    };
    // Botão desligado não gera clique.
    const onPointerUp = (e: PointerEvent) => { if (e.target instanceof Element && e.target.closest('button:disabled')) { wake(); gather('denied'); } };
    const onVisibility = () => { void (document.hidden ? context.suspend() : context.resume()).catch(() => {}); };
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerup', onPointerUp, true);
    document.addEventListener('visibilitychange', onVisibility);
    const stops = [
      onGameChange(() => gather()),
      useDialogs.subscribe((s, old) => {
        if (s.open.length <= old.open.length) return;
        // Quem abriu uma tela já ouviu o telefone.
        player.stop('phone');
        // A tela de prêmio já tem o som dela, e pode abrir um instante depois dele.
        if (useRewardStore.getState().rewards.length === 0) gather('open');
      }),
      useSoundStore.subscribe((s, old) => {
        if (!s.on) player.stopAll();
        if (s.music !== old.music) void player.setMusic(s.music);
      }),
    ];
    return () => {
      clearTimeout(timer);
      stops.forEach((stop) => stop());
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerup', onPointerUp, true);
      document.removeEventListener('visibilitychange', onVisibility);
      void context.close().catch(() => {});
    };
  }, []);
}
