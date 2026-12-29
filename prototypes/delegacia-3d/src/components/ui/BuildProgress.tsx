// PROTOTYPE - NOT FOR PRODUCTION
import { gemsToFinish } from '../../config/monetization.ts';
import { SUPPORT_ROOMS } from '../../config/rooms.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { buildProgress, finishBuildWithGems, workEnd, workMinutes } from '../../systems/construction.ts';
import { BUTTON_LOOK } from './buttonLook.ts';
import { InlineIcon } from './GameIcon.tsx';
import { Modal } from './Modal.tsx';
import { useConfirm } from './useConfirm.ts';
import { countdown, useNow } from './useNow.ts';

/** Área ou sala em obra: quanto falta e terminar agora com gemas. */
export function BuildProgress({ zone, onClose }: { zone: ZoneConfig; onClose: () => void }) {
  const gems = useGameStore((s) => s.gems);
  const now = useNow(true);
  const readyAt = workEnd(zone) ?? now;
  const price = gemsToFinish(readyAt, now);
  const { sure, onClick } = useConfirm(() => { if (finishBuildWithGems(zone.id).ok) onClose(); });
  const done = Math.round(buildProgress(workMinutes(zone), readyAt, now) * 100);
  const short = price - gems;
  return (
    <Modal sheet="half" theme="works" icon="works" title={zone.slot?.room ? SUPPORT_ROOMS[zone.slot.room].name : zone.name} detail="Em obra" onClose={onClose}>
      <div className="grid gap-3">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">Progresso da obra</span>
            <span className="font-extrabold text-slate-800 tabular-nums"><InlineIcon name="time" />{countdown(readyAt, now)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Progresso da obra" aria-valuenow={done}>
            <div className="h-full rounded-full bg-amber-500 transition-all duration-1000 ease-linear motion-reduce:transition-none" style={{ width: `${done}%` }} />
          </div>
        </div>
        <button disabled={short > 0} onClick={onClick}
          className={`h-11 text-sm font-extrabold ${sure ? BUTTON_LOOK.red : BUTTON_LOOK.blue}`}>
          {sure ? 'CONFIRMAR?' : 'TERMINAR AGORA'} • <InlineIcon name="gem" label="gemas" />{price}
        </button>
        {short > 0 && <p className="m-0 text-center text-xs font-semibold text-amber-700">{short === 1 ? 'Falta 1 gema.' : `Faltam ${short} gemas.`}</p>}
      </div>
    </Modal>
  );
}
