// PROTOTYPE - NOT FOR PRODUCTION
import type { ModalProps } from './Modal.tsx';
import { maxStep, nextStepCost, ROOM_ITEMS, type RoomItemId, type RoomItemSteps } from '../../config/roomItems.ts';
import type { SectorId } from '../../config/sectorBuffs.ts';
import { useGameStore } from '../../store/gameStore.ts';
import type { PanelItem } from '../../systems/missionDestination.ts';
import { InlineIcon } from './GameIcon.tsx';
import { plural } from './labels.ts';
import { LevelRows, type LevelRow } from './LevelRows.tsx';
import { RoomBottomSheet, type RoomItem, type RoomMetric } from './RoomBottomSheet.tsx';

/** Item comprado à parte: balcões, cadeiras, mesas, policiais. */
export interface RoomPart {
  id: RoomItemId;
  icon: string;
  name: string;
  one: string;
  many: string;
  /** Outro efeito do passo, depois da quantidade. */
  extra?: (step: number) => string;
  /** Por que ainda não vale comprar; null = vale. O painel não abre nele, mas o botão continua liberado. */
  notYet?: (steps: RoomItemSteps) => string | null;
}

export interface LevelPanelProps {
  /** Item em que o painel abre, como o que a missão pede; sem ele, o de melhoria mais barata. */
  startItem?: PanelItem;
  title: string;
  sector: SectorId & ModalProps['theme'];
  /** Nível dos Equipamentos, que é o da sala. */
  level: number;
  max: number;
  /** Preço do próximo nível dos Equipamentos. */
  cost: number;
  metrics: readonly [RoomMetric, RoomMetric, RoomMetric, RoomMetric];
  parts: readonly RoomPart[];
  /** Efeito dos Equipamentos. */
  effect: string;
  description: string;
  /** Todos os valores, para a aba Info: hoje e com a próxima melhoria de cada item. */
  rows: readonly LevelRow[];
  nextRows: readonly LevelRow[];
  onUpgrade: () => void;
  onClose: () => void;
}

/** Recepção e Fichamento: cada item tem preço e nível próprios. O nível da sala é o dos Equipamentos, e o painel abre no item de melhoria mais barata. */
export function LevelPanel({ startItem, title, sector, level, max, cost, metrics, parts, effect, description, rows, nextRows, onUpgrade, onClose }: LevelPanelProps) {
  const steps = useGameStore((s) => s.roomItems);
  const buy = useGameStore((s) => s.upgradeRoomItem);
  const later = new Set<string>();
  const items: RoomItem[] = parts.map(({ id, icon, name, one, many, extra, notYet }) => {
    const step = steps[id];
    const { count } = ROOM_ITEMS[id];
    const price = nextStepCost(id, step);
    const more = extra ? ` · ${extra(step)}${price === null ? '' : ` → ${extra(step + 1)}`}` : '';
    const warning = notYet?.(steps);
    if (warning) later.add(id);
    return {
      id, icon, name, short: name, level: step, progress: step / maxStep(id), action: 'Comprar',
      effect: warning ? <><InlineIcon name="warning" />{warning}</> : `${price === null ? plural(count(step), one, many) : `${count(step)} → ${plural(count(step + 1), one, many)}`}${more}`,
      upgrade: price === null ? undefined : { cost: price, label: `Passar para ${plural(count(step + 1), one, many)}`, onClick: () => buy(id) },
    };
  });
  items.push({
    id: 'equipment', icon: 'item_computer', name: 'Equipamentos', short: 'Equip.', level, progress: level / max, effect,
    upgrade: level < max ? { cost, label: `Melhorar para o nível ${level + 1}`, onClick: onUpgrade } : undefined,
  });
  const cheapest = items.filter((i) => i.upgrade && !later.has(i.id)).sort((a, b) => a.upgrade!.cost - b.upgrade!.cost)[0];
  return (
    <RoomBottomSheet title={title} theme={sector} sector={sector} level={level} progress={level / max} metrics={metrics} items={items} mainTab="Itens" onClose={onClose}
      startItem={startItem ?? cheapest?.id}
      info={(
        <>
          <p className="m-0 mb-2 text-left text-xs leading-4 text-slate-600">{description} O nível da sala é o dos Equipamentos: {level} de {max}.</p>
          <LevelRows rows={rows} next={nextRows} />
        </>
      )} />
  );
}
