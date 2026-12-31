// PROTOTYPE - NOT FOR PRODUCTION
import { gemsToFinish } from '../../config/monetization.ts';
import { useGameStore } from '../../store/gameStore.ts';
import type { Result } from '../../systems/result.ts';
import { BUTTON_LOOK } from './buttonLook.ts';
import { InlineIcon } from './GameIcon.tsx';
import { plural } from './labels.ts';
import { useConfirm } from './useConfirm.ts';

/** Encerra uma espera com gemas, em dois toques. `what` completa o rótulo de quem ouve a tela; `small` cabe em um cartão. */
export function FinishNow({ endsAt, now, what, label = 'CONCLUIR AGORA', small, className = '', onFinish }: {
  endsAt: number; now: number; what: string; label?: string; small?: boolean; className?: string; onFinish: () => Result;
}) {
  const gems = useGameStore((s) => s.gems);
  const { sure, onClick } = useConfirm(onFinish);
  const price = gemsToFinish(endsAt, now);
  const short = price - gems;
  return (
    <span className={`grid gap-1 ${className}`}>
      <button disabled={short > 0 || endsAt <= now} onClick={onClick}
        aria-label={`${sure ? 'Confirmar' : label}: ${what}, ${plural(price, 'gema', 'gemas')}${short > 0 ? `, ${short === 1 ? 'falta 1' : `faltam ${short}`}` : ''}`}
        className={`${small ? 'grid h-11 w-full min-w-0 content-center justify-items-center px-1.5 text-[11px] leading-4' : 'h-11 w-full text-sm'} font-extrabold whitespace-nowrap ${sure ? BUTTON_LOOK.red : BUTTON_LOOK.blue}`}>
        {small
          ? <><span>{sure ? 'Confirma?' : label}</span><span><InlineIcon name="gem" />{price}</span></>
          : <>{sure ? 'CONFIRMAR?' : label} • <InlineIcon name="gem" />{price}</>}
      </button>
      {!small && short > 0 && <span className="text-center text-xs font-semibold text-[#8f4a00]">{short === 1 ? 'Falta 1 gema.' : `Faltam ${short} gemas.`}</span>}
    </span>
  );
}
