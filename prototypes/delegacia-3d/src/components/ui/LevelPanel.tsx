// PROTOTYPE - NOT FOR PRODUCTION
import type { ModalProps } from './Modal.tsx';
import type { SectorId } from '../../config/sectorBuffs.ts';
import { plural } from './labels.ts';
import { LevelRows, type LevelRow } from './LevelRows.tsx';
import { RoomBottomSheet, type RoomItem, type RoomMetric } from './RoomBottomSheet.tsx';

/** Parte da sala que cresce em alguns níveis dela: cadeiras, mesas, policiais. */
export interface RoomPart { id: string; icon: string; one: string; many: string; name: string; count: (level: number) => number }

export interface LevelPanelProps {
  title: string;
  sector: SectorId & ModalProps['theme'];
  level: number;
  max: number;
  /** Preço do próximo nível. */
  cost: number;
  metrics: readonly [RoomMetric, RoomMetric, RoomMetric, RoomMetric];
  parts: readonly RoomPart[];
  /** Equipamentos: melhoram em todo nível. */
  effect: string;
  description: string;
  /** Todos os valores, para a aba Info: hoje e no próximo nível. */
  rows: readonly LevelRow[];
  nextRows?: readonly LevelRow[];
  onUpgrade: () => void;
  onClose: () => void;
}

/** Níveis da sala em que a parte cresce, contando o primeiro. */
const steps = ({ count }: RoomPart, max: number) => Array.from({ length: max }, (_, i) => i + 1).filter((l) => l === 1 || count(l) > count(l - 1));

/** Recepção e Fichamento: o nível é da sala inteira, e cada item mostra o que ele faz por aquela parte. */
export function LevelPanel({ title, sector, level, max, cost, metrics, parts, effect, description, rows, nextRows, onUpgrade, onClose }: LevelPanelProps) {
  const upgrade = level < max ? { cost, onClick: onUpgrade, label: `Melhorar a sala para o nível ${level + 1}` } : undefined;
  const items: RoomItem[] = parts.map((part) => {
    const at = steps(part, max);
    const next = at.find((l) => l > level);
    const now = part.count(level);
    return {
      id: part.id, icon: part.icon, name: part.name, level: at.filter((l) => l <= level).length, progress: next ? level / next : 1,
      effect: next ? `${now} → ${part.count(next)} no nível ${next} da sala` : plural(now, part.one, part.many),
      upgrade: next ? upgrade : undefined, action: 'Atualizar sala',
    };
  });
  items.push({ id: 'equipment', icon: '🖥️', name: 'Equipamentos', level, progress: level / max, effect, upgrade, action: 'Atualizar sala' });
  // O próximo ganho de móveis ou gente aparece trancado, com o nível que o traz.
  const soon = parts.flatMap((part) => steps(part, max).filter((l) => l > level).slice(0, 1).map((at) => ({ part, at }))).sort((a, b) => a.at - b.at)[0];
  if (soon) {
    const { part, at } = soon;
    const more = part.count(at) - part.count(at - 1);
    items.push({
      id: 'next', icon: part.icon, name: `+${plural(more, part.one, part.many)}`, level: 0, progress: level / at, locked: `Nível ${at}`,
      effect: `Chega no nível ${at} da sala`, upgrade, action: 'Atualizar sala',
    });
  }
  return (
    <RoomBottomSheet title={title} theme={sector} sector={sector} level={level} progress={level / max} upgrade={upgrade} metrics={metrics} items={items} mainTab="Sala" onClose={onClose}
      info={(
        <>
          <p className="m-0 mb-2 text-left text-xs leading-4 text-slate-600">{description} Nível {level} de {max}.</p>
          <LevelRows rows={rows} next={nextRows} />
        </>
      )} />
  );
}
