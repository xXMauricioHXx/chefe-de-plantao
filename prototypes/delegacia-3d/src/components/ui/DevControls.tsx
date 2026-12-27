// PROTOTYPE - NOT FOR PRODUCTION
import { useMapStore } from '../../store/mapStore.ts';
import { useTutorialStore } from '../../store/tutorialStore.ts';
import { resetSave } from '../../systems/persistence.ts';
import { RulesTester } from './RulesTester.tsx';
import { CONFIG } from '../../config/game.ts';
import type { ExpansionStage } from '../../config/zones.ts';

const STAGES: readonly ExpansionStage[] = [1, 2, 3, 4];
const LEGEND = [
  { label: 'Livre', color: CONFIG.debug.walkable },
  { label: 'Bloqueado', color: CONFIG.debug.wall },
  { label: 'Trancado', color: CONFIG.debug.locked },
];

/** Controles temporários para testar as expansões. */
export function DevControls() {
  const { zones, gridVisible, toggleGrid, unlockStage } = useMapStore();
  return (
    <aside className="dev" aria-label="Controles de teste">
      {gridVisible && (
        <p className="legend">
          {LEGEND.map((l) => <span key={l.label}><i style={{ background: l.color }} />{l.label}</span>)}
        </p>
      )}
      <div>
        {STAGES.map((stage) => (
          <button key={stage} aria-pressed={zones.every((z) => z.requiredStage > stage || z.isUnlocked)}
            onClick={() => unlockStage(stage)}>Etapa {stage}</button>
        ))}
      </div>
      <div>
        <button aria-pressed={gridVisible} onClick={toggleGrid}>Grade</button>
        <button onClick={() => resetSave()}>Resetar Save</button>
        <button onClick={() => useTutorialStore.getState().resetTutorial()}>Resetar Tutorial</button>
      </div>
      <RulesTester />
    </aside>
  );
}
