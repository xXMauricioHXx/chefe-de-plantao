// PROTOTYPE - NOT FOR PRODUCTION
import { useMemo } from 'react';
import { CONFIG } from '../../config/game.ts';
import { caseConfig, useCaseStore } from '../../store/caseStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { personOf } from './cast.ts';
import { INTERROGATION_LANE, INTERROGATION_SIGN, INTERROGATION_STOPS, interrogationDecor, RECORDING_LIGHT, SUSPECT_SEAT } from './interrogationDecor.ts';
import { LowPolyPerson } from './LowPolyPerson.tsx';
import { Props, WallSign } from './SceneProps.tsx';
import { Worker } from './Worker.tsx';

const INVESTIGATOR = personOf('detetive', 'interrogation');
const SUSPECT = personOf('detento', 'suspect');

/** Interrogatório comprado: um investigador na sala. Com uma etapa de interrogatório em andamento, o suspeito está à mesa e a luz de gravação acende. */
export function InterrogationProps() {
  const isOpen = useMapStore((s) => s.zones.some((z) => z.id === 'interrogation' && z.isUnlocked));
  return isOpen ? <Room /> : null;
}

function Room() {
  const busy = useCaseStore((s) => s.records.some((r) => r.running && caseConfig(r.id).steps[r.step].kind === 'interrogation'));
  const decor = useMemo(interrogationDecor, []);
  const { x, y, z } = RECORDING_LIGHT;
  return (
    <>
      <Props geometry={decor} />
      <WallSign text="INTERROGATÓRIO" {...INTERROGATION_SIGN} />
      <mesh position={[x, y, z]} raycast={() => null}>
        <boxGeometry args={[0.32, 0.08, 0.04]} />
        <meshStandardMaterial color={busy ? '#ff4a3d' : '#5a2f2c'} emissive="#ff3020" emissiveIntensity={busy ? 1.2 : 0} />
      </mesh>
      <Worker stops={INTERROGATION_STOPS} lane={INTERROGATION_LANE} person={INVESTIGATOR} />
      {busy && <LowPolyPerson isSeated isCuffed person={SUSPECT} position={[SUSPECT_SEAT.x, CONFIG.floorHeight, SUSPECT_SEAT.z]} />}
    </>
  );
}
