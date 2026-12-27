// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect, useMemo, useRef } from 'react';
import { Color } from 'three';
import { CONFIG } from '../../config/game.ts';
import { FLEET_YARD, GRID, PATIO_MARKS, sideYard, ZONES, type Bounds, type ZoneArea, type ZoneConfig } from '../../config/zones.ts';
import { currentReach, inBounds, isAreaOpen, isDoor, zoneAreas } from '../../store/grid.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { Boxes, type Box } from './Boxes.tsx';
import { Pop } from './Pop.tsx';
import { Trees } from './Trees.tsx';

const C = CONFIG.colors;
const FLOOR: number = CONFIG.floorHeight;
const WALL = CONFIG.wall;

/** Caixa que cobre um retângulo do chão. */
const slab = (b: Bounds, y: number, h: number, color: string): Box => ({
  x: (b.xStart + b.xEnd) / 2, z: (b.zStart + b.zEnd) / 2, w: b.xEnd - b.xStart, d: b.zEnd - b.zStart, y, h, color,
});

/** Mesma cor, mais clara ou mais escura. */
const shade = (color: string, factor: number) => `#${new Color(color).multiplyScalar(factor).getHexString()}`;

/** Piso de uma área: liso, ladrilhos de 1 m em dois tons ou tábuas. */
function floorBoxes({ floorColor, floorPattern }: ZoneConfig, a: Bounds): Box[] {
  if (!floorPattern) return [slab(a, 0, FLOOR, floorColor)];
  const dark = shade(floorColor, 0.93);
  const boxes: Box[] = [];
  if (floorPattern === 'planks') {
    const width = 0.5;
    for (let i = 0; a.zStart + i * width < a.zEnd; i++) {
      const zStart = a.zStart + i * width;
      boxes.push(slab({ ...a, zStart, zEnd: zStart + width }, 0, FLOOR, i % 2 ? dark : floorColor));
    }
    return boxes;
  }
  for (let z = a.zStart; z < a.zEnd; z++) {
    for (let x = a.xStart; x < a.xEnd; x++) {
      boxes.push(slab({ xStart: x, xEnd: x + 1, zStart: z, zEnd: z + 1 }, 0, FLOOR, (x + z) % 2 ? dark : floorColor));
    }
  }
  return boxes;
}

const SKIRTING = { height: 0.14, depth: 0.05 };

/** Parede com moldura clara no topo e rodapé escuro dos dois lados. */
function wallBoxes(run: { x: number; z: number; w: number; d: number }, color: string): Box[] {
  const alongX = run.w > run.d;
  return [
    { ...run, y: FLOOR, h: WALL.height - WALL.cap, color },
    { ...run, y: FLOOR + WALL.height - WALL.cap, h: WALL.cap, color: C.wallCap },
    {
      ...run, y: FLOOR, h: SKIRTING.height, color: shade(color, 0.55),
      w: run.w + (alongX ? -0.01 : SKIRTING.depth), d: run.d + (alongX ? SKIRTING.depth : -0.01),
    },
  ];
}

/** Trechos seguidos de [from, to) em que `solid` é verdadeiro. */
function runs(from: number, to: number, solid: (i: number) => boolean): [number, number][] {
  const out: [number, number][] = [];
  for (let i = from; i < to; i++) {
    if (!solid(i)) continue;
    const last = out.at(-1);
    if (last && last[1] === i) last[1] = i + 1;
    else out.push([i, i + 1]);
  }
  return out;
}

/** Piso, paredes e grades de uma área aberta. */
function areaBoxes(zone: ZoneConfig, { bounds: a }: ZoneArea) {
  const t = WALL.thickness;
  const floor = floorBoxes(zone, a);
  const boxes: Box[] = [];
  const bars: Box[] = [];

  for (const side of zone.walls) {
    const alongX = side === 'north' || side === 'south';
    const tile = { north: zone.bounds.zStart, south: zone.bounds.zEnd - 1, west: zone.bounds.xStart, east: zone.bounds.xEnd - 1 }[side];
    if (alongX ? tile < a.zStart || tile >= a.zEnd : tile < a.xStart || tile >= a.xEnd) continue;
    const behind = side === 'north' || side === 'west';
    const line = behind ? tile + t / 2 : tile + 1 - t / 2;
    const [from, to] = alongX ? [a.xStart, a.xEnd] : [a.zStart, a.zEnd];
    for (const [s, e] of runs(from, to, (i) => !(alongX ? isDoor(zone, i, tile) : isDoor(zone, tile, i)))) {
      const mid = (s + e) / 2;
      // Pontas 1 cm recuadas: rentes, elas disputariam o mesmo plano com a parede que cruza e piscariam.
      const len = e - s - 0.02;
      const run = { x: alongX ? mid : line, z: alongX ? line : mid, w: alongX ? len : t, d: alongX ? t : len };
      boxes.push(...wallBoxes(run, zone.sideColors?.[side] ?? zone.wallColor ?? C.wallCap));
    }
  }

  for (const { kind, bounds: w } of zone.innerWalls ?? []) {
    for (let z = Math.max(w.zStart, a.zStart); z < Math.min(w.zEnd, a.zEnd); z++) {
      for (let x = Math.max(w.xStart, a.xStart); x < Math.min(w.xEnd, a.xEnd); x++) {
        if (isDoor(zone, x, z)) continue;
        if (kind === 'solid') {
          const run = { x: x + 0.5, z: z + 0.5, w: t, d: 1 };
          boxes.push(...wallBoxes(run, zone.wallColor ?? C.wallCap));
        } else {
          for (const o of [0.1, 0.3, 0.5, 0.7, 0.9]) {
            bars.push({ x: x + o, z: z + 0.5, y: FLOOR, h: WALL.height, w: 0.07, d: 0.07, color: C.bars });
          }
          boxes.push({ x: x + 0.5, z: z + 0.5, y: FLOOR + WALL.height * 0.5, h: 0.05, w: 1, d: 0.09, color: C.bars });
          boxes.push({ x: x + 0.5, z: z + 0.5, y: FLOOR + WALL.height, h: 0.08, w: 1, d: 0.1, color: C.bars });
        }
      }
    }
  }

  for (const d of zone.doors) {
    if (inBounds(a, d.x, d.z)) floor.push({ x: d.x + 0.5, z: d.z + 0.5, y: FLOOR, h: 0.02, w: 0.9, d: 0.9, color: C.door });
  }
  return { floor, boxes, bars };
}

/** Uma área aberta. `isNew` = acabou de ser desbloqueada: dá um pulso de escala. */
function OpenArea({ zone, area, isNew }: { zone: ZoneConfig; area: ZoneArea; isNew: boolean }) {
  const { floor, boxes, bars } = useMemo(() => areaBoxes(zone, area), [zone, area]);
  const { bounds: b } = area;
  return (
    <Pop x={(b.xStart + b.xEnd) / 2} z={(b.zStart + b.zEnd) / 2} onMount={isNew}>
      <Boxes boxes={floor} roughness={zone.floorRoughness ?? 0.95} />
      <Boxes boxes={boxes} roughness={0.95} />
      <Boxes boxes={bars} roughness={0.45} shape="cylinder" />
    </Pop>
  );
}

/** Terreno em volta e pinturas do pátio. */
const SURROUNDINGS: Box[] = (() => {
  const outline = (b: Bounds) => {
    const w = 0.1;
    return [
      { ...b, xEnd: b.xStart + w }, { ...b, xStart: b.xEnd - w }, { ...b, zEnd: b.zStart + w }, { ...b, zStart: b.zEnd - w },
    ].map((r) => slab(r, FLOOR, 0.02, C.line));
  };
  const { xStart: X, xEnd: W, zStart: N, zEnd: D } = GRID;
  const patio = ZONES.find((z) => z.id === 'patio');
  const patioStart = patio?.bounds.zStart ?? D;
  const YARD = patio?.floorColor ?? C.ground;
  return [
    slab({ xStart: -150, xEnd: 170, zStart: -150, zEnd: 190 }, -0.1, 0.1, C.ground),
    slab({ xStart: X - 5, xEnd: W + 12, zStart: N - 5, zEnd: patioStart }, 0, 0.03, C.grass),
    slab({ xStart: X - 5, xEnd: 0, zStart: patioStart, zEnd: D }, 0, 0.03, C.grass),
    slab({ xStart: X - 4, xEnd: FLEET_YARD.bounds.xEnd + 1.5, zStart: D, zEnd: D + 2.5 }, 0, 0.04, C.sidewalk),
    ...Array.from({ length: 18 }, (_, i) =>
      slab({ xStart: -36 + i * 5, xEnd: -33.5 + i * 5, zStart: D + 7, zEnd: D + 7.25 }, 0, 0.02, C.line)),
    slab(PATIO_MARKS.walkway, FLOOR, 0.02, C.sidewalk),
    ...PATIO_MARKS.bays.flatMap(outline),
    ...outline(PATIO_MARKS.bus),
    slab(FLEET_YARD.bounds, 0, FLOOR, YARD),
    slab(sideYard(0), 0, FLOOR, YARD),
    slab(FLEET_YARD.workshop, FLOOR, 0.02, shade(YARD, 0.7)),
    ...[...FLEET_YARD.bays, ...FLEET_YARD.workshopSpots].flatMap(outline),
  ];
})();

/** Tiles coloridos: transitável, parede ou trancado. */
function GridDebug() {
  const tiles = useMapStore((s) => s.tiles);
  const boxes = useMemo(() => tiles.filter((t) => t.zoneId).map((t): Box => ({
    x: t.x + 0.5, z: t.z + 0.5, y: 0.09, h: 0.02, w: 0.88, d: 0.88,
    color: t.locked ? CONFIG.debug.locked : t.walkable ? CONFIG.debug.walkable : CONFIG.debug.wall,
  })), [tiles]);
  return <Boxes boxes={boxes} opacity={0.6} shadows={false} />;
}

/** Terreno, zonas abertas e grade de depuração. */
export function MapGrid() {
  const zones = useMapStore((s) => s.zones);
  const gridVisible = useMapStore((s) => s.gridVisible);
  const reach = currentReach(zones);
  const started = useRef(false);
  useEffect(() => { started.current = true; }, []);
  return (
    <>
      <Boxes boxes={SURROUNDINGS} roughness={1} />
      <Trees />
      {zones.flatMap((zone) => zoneAreas(zone).map((area, i) =>
        isAreaOpen(zone, area, reach) && <OpenArea key={`${zone.id}-${i}`} zone={zone} area={area} isNew={started.current} />))}
      {gridVisible && <GridDebug />}
    </>
  );
}
