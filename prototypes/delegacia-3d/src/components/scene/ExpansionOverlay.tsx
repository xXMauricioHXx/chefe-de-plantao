// PROTOTYPE - NOT FOR PRODUCTION
import { view } from '../../systems/view.ts';
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { CONFIG } from '../../config/game.ts';
import type { Bounds, TilePos, ZoneArea, ZoneConfig, ZoneId } from '../../config/zones.ts';
import { currentReach, isAreaOpen, zoneAreas } from '../../store/grid.ts';
import { SUPPORT_ROOMS } from '../../config/rooms.ts';
import { missingRequirement, useGameStore } from '../../store/gameStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { lowestPrice, workEnd } from '../../systems/construction.ts';
import { InlineIcon } from '../ui/GameIcon.tsx';
import { compactDollars } from '../ui/labels.ts';
import { countdown, useNow } from '../ui/useNow.ts';
import { Boxes, type Box } from './Boxes.tsx';
import { RoomTap } from './RoomTap.tsx';

const C = CONFIG.colors;
const H = CONFIG.hoardingHeight;
const INSET = 0.15;

/** Tapume listrado em volta do terreno, um painel por metro. */
function hoarding(b: Bounds): Box[] {
  const panels: Box[] = [{
    x: (b.xStart + b.xEnd) / 2, z: (b.zStart + b.zEnd) / 2, y: 0, h: CONFIG.floorHeight,
    w: b.xEnd - b.xStart, d: b.zEnd - b.zStart, color: C.locked,
  }];
  const stripe = (i: number) => (i % 2 ? C.hoardingAlt : C.hoarding);
  for (let x = b.xStart; x < b.xEnd; x++) {
    for (const z of [b.zStart + INSET, b.zEnd - INSET]) panels.push({ x: x + 0.5, z, y: 0, h: H, w: 1, d: 0.08, color: stripe(x) });
  }
  for (let z = b.zStart; z < b.zEnd; z++) {
    for (const x of [b.xStart + INSET, b.xEnd - INSET]) panels.push({ x, z: z + 0.5, y: 0, h: H, w: 0.08, d: 1, color: stripe(z) });
  }
  return panels;
}

/** Elemento fixo das etiquetas. Sem ele, o Html do Drei troca de alvo ao montar e perde etiquetas. */
type Labels = RefObject<HTMLElement>;

/** Recebe a sala tocada e o centro dela, em tiles. */
type OnSelect = (id: ZoneId, at: TilePos) => void;

interface LockedAreaProps { zone: ZoneConfig; area: ZoneArea; highlighted: boolean; labels: Labels; onSelect: OnSelect }

function LockedArea({ zone, area, highlighted, labels, onSelect }: LockedAreaProps) {
  const zones = useMapStore((s) => s.zones);
  const price = lowestPrice(zone, zones);
  const affordable = useGameStore((s) => price !== null && s.money >= price && !missingRequirement(zone, s));
  const readyAt = workEnd(zone);
  const now = useNow(readyAt !== null);
  const { bounds: b } = area;
  const boxes = useMemo(() => hoarding(b), [b]);
  const center = [(b.xStart + b.xEnd) / 2, H / 2, (b.zStart + b.zEnd) / 2] as const;
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta <= CONFIG.tapSlopPx) onSelect(zone.id, { x: center[0] - 0.5, z: center[2] - 0.5 });
  };
  return (
    <>
      <Boxes boxes={boxes} />
      <mesh position={center} onClick={zone.followsProgress ? undefined : onClick}>
        <boxGeometry args={[b.xEnd - b.xStart - 0.4, H * 0.9, b.zEnd - b.zStart - 0.4]} />
        <meshBasicMaterial color={highlighted ? '#ffd24a' : '#2b3340'} transparent opacity={highlighted ? 0.55 : 0.35} depthWrite={false} />
      </mesh>
      {!zone.followsProgress && (
        <Html portal={labels} position={center} center pointerEvents="none" zIndexRange={[10, 1]}>
          <div data-tutorial-id={zone.id} className={highlighted ? 'lot highlighted' : 'lot'}>
            {readyAt !== null
              ? <><InlineIcon name="works" />{zone.slot?.room ? SUPPORT_ROOMS[zone.slot.room].name : zone.shortName ?? zone.name} • {countdown(readyAt, now)}</>
              : <>{(zone.fixedRoom || zone.slot) && <InlineIcon name="lock" />}{zone.slot && !zone.fixedRoom ? 'Sala livre' : zone.shortName ?? zone.name} • <span className={affordable ? 'affordable' : undefined}>{compactDollars(price ?? 0)}</span></>}
          </div>
        </Html>
      )}
    </>
  );
}

const EDGE = 4;
/** Com a câmera parada, quantos quadros entre uma medida e outra. */
const STILL_FRAMES = 15;

/**
 * Mantém os rótulos legíveis: perto da borda da tela, encosta por dentro dela; debaixo de um botão ou cartão do HUD, some.
 * Também some quando o meio do terreno está fora da tela.
 */
function useReadableLabels(labels: Labels) {
  const last = useRef({ key: '', skipped: 0 }).current;
  useFrame(() => {
    if (!labels.current) return;
    // Medir a página é caro: com a câmera parada, só de vez em quando, para acompanhar mudanças de texto e de botões.
    const key = `${view.x},${view.z},${view.halfWidth},${view.halfHeight}`;
    if (key === last.key && ++last.skipped < STILL_FRAMES) return;
    Object.assign(last, { key, skipped: 0 });
    const frame = labels.current.getBoundingClientRect();
    const solid = [...document.querySelectorAll('.hud [data-solid], .hud .notice')].map((e) => e.getBoundingClientRect());
    const lots = [...labels.current.querySelectorAll<HTMLElement>('.lot')].map((e) => ({ e, r: e.getBoundingClientRect() }));
    for (const { e, r } of lots) {
      const left = r.left - (parseFloat(e.style.translate) || 0);
      const shift = Math.max(frame.left + EDGE - left, 0) || Math.min(frame.right - EDGE - (left + r.width), 0);
      const [x1, x2] = [left + shift, left + shift + r.width];
      e.style.translate = shift ? `${shift}px` : '';
      e.toggleAttribute('data-covered', Math.abs(shift) > r.width / 2 + EDGE
        || solid.some((s) => x1 < s.right && x2 > s.left && r.top < s.bottom && r.bottom > s.top));
    }
  });
}

/** Terrenos ainda trancados: tapume e névoa. Tocar chama `onSelect`. Preço verde = dá para pagar; amarelo = em destaque. */
export function ExpansionOverlay({ labels, highlighted, onSelect }: { labels: Labels; highlighted?: ZoneId; onSelect: OnSelect }) {
  const zones = useMapStore((s) => s.zones);
  const reach = currentReach(zones);
  useReadableLabels(labels);
  return zones.flatMap((zone) => zoneAreas(zone).map((area, i) => {
    if (isAreaOpen(zone, area, reach)) {
      // Sala de apoio pronta: tocar abre o painel de remodelagem.
      const { bounds: b } = zone;
      const at = { x: (b.xStart + b.xEnd - 1) / 2, z: (b.zStart + b.zEnd - 1) / 2 };
      return zone.slot && <RoomTap key={zone.id} zoneId={zone.id} onSelect={() => onSelect(zone.id, at)} />;
    }
    return <LockedArea key={`${zone.id}-${i}`} zone={zone} area={area}
      highlighted={zone.id === highlighted} labels={labels} onSelect={onSelect} />;
  }));
}
