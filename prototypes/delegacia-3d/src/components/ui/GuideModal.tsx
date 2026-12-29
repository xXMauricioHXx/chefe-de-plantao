// PROTOTYPE - NOT FOR PRODUCTION
import { BUTTON_LOOK } from './buttonLook.ts';
import { GUIDE, GUIDE_IDS, type GuideId } from '../../config/guide.ts';
import { SUPPORT_ROOMS } from '../../config/rooms.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { zoneOf } from '../../store/sectors.ts';
import { useTutorialStore } from '../../store/tutorialStore.ts';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { Modal } from './Modal.tsx';

/** O que é, o que rende e como usar. */
export function GuideText({ id }: { id: GuideId }) {
  const { about, gain, how } = GUIDE[id];
  return (
    <div className="guide">
      <p>{about}</p>
      <p><strong>Você ganha:</strong> {gain}</p>
      <p><strong>Como usar:</strong> {how}</p>
    </div>
  );
}

/** Explicação de um setor só, aberta pelo `?` do painel dele. */
export function SectorGuide({ id, onClose }: { id: GuideId; onClose: () => void }) {
  return <Modal sheet="half" icon={GUIDE[id].icon} title={GUIDE[id].name.toUpperCase()} detail="" onClose={onClose}><GuideText id={id} /></Modal>;
}

/** Todos os setores, inclusive os que ainda não foram abertos. */
export function GuideModal({ onClose }: { onClose: () => void }) {
  const zones = useMapStore((s) => s.zones);
  const { tutorialEnabled: enabled, setTutorialEnabled, resetTutorial } = useTutorialStore();
  return (
    <Modal sheet="tall" icon="book" title="GUIA DOS SETORES" detail="" onClose={onClose}
      footer={(
        <div className="flex gap-2">
          <button className={`h-11 flex-1 text-xs font-bold ${BUTTON_LOOK.gray}`} onClick={() => setTutorialEnabled(!enabled)}>Dicas da Clara: {enabled ? 'ligadas' : 'desligadas'}</button>
          <button className={`h-11 flex-1 text-xs font-bold ${BUTTON_LOOK.blue}`} onClick={(e) => { e.currentTarget.closest('dialog')?.close(); resetTutorial(); }}>Rever as dicas</button>
        </div>
      )}>
      <ul className="m-0 grid list-none gap-1.5 p-0">
        {GUIDE_IDS.map((id) => (
          <li key={id}>
            <details name="guide" className="rounded-xl border border-slate-300 bg-white">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 text-sm font-bold">
                <GameIcon name={GUIDE[id].icon} className="size-8" />
                <span className="flex-1">{GUIDE[id].name}</span>
                <small className="font-semibold text-slate-600">{zoneOf(id, zones) ? '✓ Em uso' : id in SUPPORT_ROOMS ? <><InlineIcon name="lock" />Vai em um espaço livre</> : <><InlineIcon name="lock" />À venda no mapa</>}</small>
              </summary>
              <div className="px-3 pb-3"><GuideText id={id} /></div>
            </details>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
