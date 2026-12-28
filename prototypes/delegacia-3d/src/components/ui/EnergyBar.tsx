// PROTOTYPE - NOT FOR PRODUCTION
import { GameIcon } from './GameIcon.tsx';

/** Energia de 0 a 100: verde acima de 60, âmbar de 30 a 60, vermelha abaixo. `track` define a largura da barra. */
export function EnergyBar({ energy, track = 'w-20' }: { energy: number; track?: string }) {
  const color = energy > 60 ? 'bg-green-500' : energy >= 30 ? 'bg-amber-400' : 'bg-red-500';
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1 text-[10px] leading-none tabular-nums">
      <GameIcon name="bolt" label="Energia" className="size-3.5" />
      <span className={`h-1.5 overflow-hidden rounded-full bg-current/20 ${track}`}><span className={`block h-full rounded-full ${color}`} style={{ width: `${energy}%` }} /></span>
      <span className={energy < 30 ? 'font-bold' : ''}>{energy}</span>
    </span>
  );
}
