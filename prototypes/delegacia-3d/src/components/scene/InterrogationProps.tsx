// PROTOTYPE - NOT FOR PRODUCTION
import { CONFIG } from '../../config/game.ts';
import { ZONES } from '../../config/zones.ts';
import { caseConfig, useCaseStore } from '../../store/caseStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { Boxes, type Box } from './Boxes.tsx';
import { getCharacterAppearance } from './characterPresets.ts';
import { LowPolyPerson } from './LowPolyPerson.tsx';
import { Worker } from './Worker.tsx';

const Y: number = CONFIG.floorHeight;
const { bounds } = ZONES.find((z) => z.id === 'interrogation')!;
const X = (bounds.xStart + bounds.xEnd) / 2 - 0.3;
const Z = (bounds.zStart + bounds.zEnd) / 2 - 0.4;
const DARK = '#2a3038';

/** Mesa com duas cadeiras, luminária e o arquivo no canto. */
const FURNITURE: Box[] = [
  { x: X, z: Z, y: Y, w: 0.3, h: 0.72, d: 0.6, color: DARK }, { x: X, z: Z, y: Y + 0.72, w: 1.8, h: 0.08, d: 1, color: '#aeb6be' },
  { x: X - 0.5, z: Z, y: Y + 0.8, w: 0.4, h: 0.03, d: 0.5, color: '#f1f3f4' }, { x: X + 0.6, z: Z - 0.2, y: Y + 0.8, w: 0.08, h: 0.4, d: 0.08, color: DARK },
  { x: X + 0.5, z: Z - 0.1, y: Y + 1.18, w: 0.36, h: 0.12, d: 0.3, color: '#ffd24a' },
  ...[-1, 1].flatMap((side): Box[] => [
    { x: X, z: Z + side * 1.1, y: Y, w: 0.6, h: 0.42, d: 0.55, color: CONFIG.colors.chair }, { x: X, z: Z + side * 1.38, y: Y, w: 0.6, h: 0.85, d: 0.1, color: CONFIG.colors.chair },
  ]),
  { x: bounds.xStart + 0.8, z: bounds.zStart + 1, y: Y, w: 0.7, h: 1.2, d: 0.6, color: '#55705a' },
];
const STOPS = [{ x: X + 1.6, z: Z, angle: -Math.PI / 2 }, { x: X, z: Z + 2, angle: Math.PI }, { x: bounds.xStart + 1.6, z: Z + 1.6, angle: Math.PI / 2 }];

const INVESTIGATOR = getCharacterAppearance('investigation', 'interrogation');
const SUSPECT = getCharacterAppearance('inmate', 'suspect');

/** Interrogatório comprado: um investigador na sala e o suspeito à mesa enquanto há uma etapa de interrogatório em andamento. */
export function InterrogationProps() {
  const isOpen = useMapStore((s) => s.zones.some((z) => z.id === 'interrogation' && z.isUnlocked));
  const busy = useCaseStore((s) => s.records.some((r) => r.running && caseConfig(r.id).steps[r.step].kind === 'interrogation'));
  if (!isOpen) return null;
  return (
    <>
      <Boxes boxes={FURNITURE} roughness={0.7} />
      <Worker stops={STOPS} lane={Z + 2} appearance={INVESTIGATOR} />
      {busy && <LowPolyPerson isSeated appearance={SUSPECT} position={[X, Y, Z - 1.1]} />}
    </>
  );
}
