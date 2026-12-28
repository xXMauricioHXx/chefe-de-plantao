// PROTOTYPE - NOT FOR PRODUCTION
import { useState, type ReactNode } from 'react';
import { SECTORS, type SectorId } from '../../config/sectorBuffs.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { leadOf, useStaffStore } from '../../store/staffStore.ts';
import { ActionButton } from './ActionButton.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { staffIcon } from './StaffPhoto.tsx';
import { compactDollars, dollars } from './labels.ts';
import { LeadChoices, LeadSlot } from './LeadSlot.tsx';
import { SECTOR_STEP } from '../../config/tutorialSteps.ts';
import { useTutorialStep } from './useTutorialTriggers.ts';
import { Modal, type ModalProps } from './Modal.tsx';

export interface RoomUpgrade {
  cost: number;
  /** O que impede, além do dinheiro. */
  blockedBy?: string | null;
  /** Frase para leitor de tela: "Melhorar a sala para o nível 2". */
  label: string;
  onClick: () => void;
}

/** Um espaço da grade. */
export interface RoomItem {
  id: string;
  icon: string;
  name: string;
  level: number;
  /** De 0 a 1. */
  progress: number;
  /** Valor de hoje e do próximo nível, em poucas palavras. */
  effect: ReactNode;
  /** Texto do espaço na grade; ausente = o nível. */
  label?: string;
  /** Texto do cadeado ("LV. 4"); ausente = desbloqueado. */
  locked?: string;
  /** Ausente = no máximo. */
  upgrade?: RoomUpgrade;
  /** Primeira linha do botão. */
  action?: string;
}

/** Espaço que não segue o padrão de níveis, como uma viatura: traz o próprio texto e o próprio cartão. */
export interface CustomItem {
  id: string;
  icon: string;
  name: string;
  label: string;
  /** Contorno tracejado, de lugar vago. */
  empty?: boolean;
  /** `open` leva a uma aba. */
  card: (open: (tab: string) => void) => ReactNode;
}

export interface ExtraTab { id: string; label: string; content: ReactNode; footer?: ReactNode }

/** Ícone, nome curto e valor. */
export type RoomMetric = readonly [icon: string, label: string, value: string];

export interface RoomBottomSheetProps {
  title: string;
  theme: ModalProps['theme'];
  sector: SectorId;
  level?: number;
  /** Texto ao lado do título, para sala sem nível. */
  badge?: string;
  progress: number;
  /** Botão ↑ do cabeçalho; ausente = sala no máximo; null = a sala não tem níveis. */
  upgrade?: RoomUpgrade | null;
  metrics: readonly [RoomMetric, RoomMetric, RoomMetric, RoomMetric];
  items: readonly (RoomItem | CustomItem)[];
  /** Mostra o chefe do setor na grade, além da aba. */
  leadInGrid?: boolean;
  /** Nome da primeira aba. */
  mainTab: string;
  /** Abas próprias da sala, como a dos pacientes. */
  extraTabs?: readonly ExtraTab[];
  info?: ReactNode;
  /** Aba aberta de início. */
  startTab?: string;
  onClose: () => void;
}

const LEAD = 'lead';
/** Acima de 6 espaços, duas linhas. */
const COLUMNS: Record<number, string> = { 4: 'grid-cols-4', 5: 'grid-cols-5', 6: 'grid-cols-6', 7: 'grid-cols-4', 8: 'grid-cols-4', 9: 'grid-cols-5', 10: 'grid-cols-5' };
const SLOT = 'grid h-full min-h-14 w-full place-content-center gap-0.5 rounded-xl p-1 text-center text-[11px] leading-4 font-bold';

const Bar = ({ value, className }: { value: number; className: string }) => (
  <span aria-hidden className={`block h-1.5 overflow-hidden rounded-full ${className}`}>
    <span className="block h-full rounded-full bg-current" style={{ width: `${Math.round(value * 100)}%` }} />
  </span>
);

/** Item escolhido na grade: nível, progresso, efeito e a melhoria. */
function ItemCard({ item }: { item: RoomItem }) {
  const money = useGameStore((s) => s.money);
  const { icon, name, level, progress, effect, locked, upgrade, action = 'Atualizar' } = item;
  const missing = upgrade ? upgrade.cost - money : 0;
  return (
    <div className="flex h-full items-center gap-3 rounded-xl border border-(--line) bg-white px-2.5 text-slate-900 shadow-sm">
      <GameIcon name={icon} className={`size-10 rounded-lg bg-(--tint) p-0.5 text-xl ${locked ? 'grayscale' : ''}`} />
      <div className="grid min-w-0 flex-1 gap-1">
        <strong className="truncate text-sm leading-5 font-bold">{locked ? <InlineIcon name="lock" /> : `LV. ${level}`} • {name}</strong>
        <Bar value={progress} className="bg-slate-200 text-(--accent)" />
        <span className={`line-clamp-2 text-[11px] leading-3.5 font-semibold ${upgrade?.blockedBy ? 'text-amber-800' : 'text-(--badge)'}`}>{upgrade?.blockedBy ?? effect}</span>
      </div>
      {upgrade ? (
        <ActionButton id="item-upgrade" top={action} bottom={compactDollars(upgrade.cost, 1_000_000)} disabled={!!upgrade.blockedBy || missing > 0} onClick={upgrade.onClick}
          label={`${upgrade.blockedBy ?? (missing > 0 ? `Faltam ${dollars(missing)}` : upgrade.label)}: ${name}, ${dollars(upgrade.cost)}`} />
      ) : <span className="w-[72px] shrink-0 rounded-full bg-(--tint) text-center text-xs leading-7 font-bold text-(--badge)">✓ Máx</span>}
    </div>
  );
}

function Slot({ icon, name, label, selected, locked, empty, onClick }: {
  icon: string; name: string; label: string; selected: boolean; locked?: boolean; empty?: boolean; onClick: () => void;
}) {
  const look = selected ? 'border-2 border-(--accent) bg-white text-(--badge) shadow-md'
    : locked ? 'border border-slate-300 bg-slate-200/70 text-slate-600'
      : `border bg-white/70 text-slate-700 ${empty ? 'border-dashed border-slate-400' : 'border-(--line)'}`;
  return (
    <button aria-pressed={selected} aria-label={`${name}, ${locked ? `bloqueado, ${label}` : label}`} title={name} onClick={onClick} className={`${SLOT} ${look}`}>
      <span aria-hidden className="relative justify-self-center text-2xl leading-7 tall:text-[34px] tall:leading-11">
        <GameIcon name={icon} className={`size-7 tall:size-11 ${locked ? 'opacity-40 grayscale' : ''}`} />
        {locked && <GameIcon name="lock" className="absolute -right-2.5 -bottom-1 size-4.5" />}
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}

/**
 * Painel padrão de uma sala, com altura fixa: abas, cabeçalho com a melhoria da sala, quatro números, o item escolhido e a grade.
 * As cores vêm do tema. O chefe do setor vem depois dos itens e antes dos bloqueados.
 */
export function RoomBottomSheet({ title, theme, sector, level, badge, progress, upgrade, metrics, items, leadInGrid = true, mainTab, extraTabs = [], info, startTab = 'main', onClose }: RoomBottomSheetProps) {
  useTutorialStep(SECTOR_STEP[sector]);
  useTutorialStep('first_lead');
  const [tab, setTab] = useState(startTab);
  const [picked, setPicked] = useState(items[0].id);
  const money = useGameStore((s) => s.money);
  const lead = useStaffStore((s) => leadOf(sector, s.members));
  // Um espaço pode sumir ao ser liberado: volta para o primeiro.
  const item = picked === LEAD ? null : items.find((i) => i.id === picked) ?? items[0];
  const extra = extraTabs.find((t) => t.id === tab);
  const tabs = [['main', mainTab], ...extraTabs.map((t) => [t.id, t.label]), ['lead', 'Chefe do Setor'], ...(info ? [['info', 'Info']] : [])];
  const locked = (i: RoomItem | CustomItem) => 'locked' in i && !!i.locked;
  const slot = (i: RoomItem | CustomItem) => (
    <li key={i.id}><Slot icon={i.icon} name={i.name} label={'card' in i ? i.label : i.locked ?? i.label ?? `Nível ${i.level}`} locked={locked(i)} empty={'empty' in i && i.empty} selected={item?.id === i.id} onClick={() => setPicked(i.id)} /></li>
  );
  const poor = !!upgrade && upgrade.cost > money;
  return (
    <Modal sheet="room" help={sector} theme={theme} title={title} detail={badge ?? `LV. ${level}`} onClose={onClose} footer={extra?.footer}
      tabs={(
        <div className="flex shrink-0 gap-1 bg-(--badge) px-2 pt-1.5">
          {tabs.map(([id, label]) => (
            <button key={id} data-tutorial-id={id === 'lead' ? id : `tab-${id}`} aria-pressed={id === tab} onClick={() => setTab(id)}
              className={`h-10 min-h-0 flex-auto rounded-t-lg rounded-b-none px-1.5 text-xs font-bold whitespace-nowrap ${id === tab ? 'bg-(--accent) text-white' : 'bg-black/20 text-white'}`}>{label}</button>
          ))}
        </div>
      )}
      progress={<Bar value={progress} className="mt-1 bg-black/25 text-white" />}
      action={upgrade ? (
        <button data-tutorial-id="room-upgrade" disabled={!!upgrade.blockedBy || poor} onClick={upgrade.onClick} aria-label={`${poor ? `Faltam ${dollars(upgrade.cost - money)}: ` : ''}${upgrade.label}, ${dollars(upgrade.cost)}`}
          className="h-9 w-auto rounded-lg bg-white px-2.5 text-[13px] font-extrabold whitespace-nowrap text-(--badge) tabular-nums disabled:cursor-default disabled:bg-black/25 disabled:text-white">
          ↑ {compactDollars(upgrade.cost, 10_000)}
        </button>
      ) : upgrade === undefined && <span className="shrink-0 rounded-lg bg-black/25 px-2.5 text-[13px] leading-9 font-extrabold text-white">✓ Máx</span>}>
      {tab === 'main' ? (
        <div className="flex h-full flex-col gap-2">
          <dl className="m-0 grid grid-cols-2 gap-x-2 gap-y-1">
            {metrics.map(([icon, label, value]) => (
              <div key={label} className="items-center gap-1 rounded-lg border-0 bg-white/80 px-2 py-0 leading-7 tall:leading-9">
                <dt className="truncate text-[11px] font-semibold text-slate-600"><GameIcon name={icon} className="mr-1 inline-grid size-4.5 align-[-0.35em] text-sm" />{label}</dt>
                <dd className="text-[13px] font-bold whitespace-nowrap">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="h-[72px] shrink-0 tall:h-[84px]">
            {item ? ('card' in item ? item.card(setTab) : <ItemCard item={item} />) : <LeadSlot sector={sector} className="h-full *:h-full" onPick={() => setTab('lead')} />}
          </div>
          <ul className={`m-0 grid min-h-0 flex-1 list-none gap-1.5 p-0 ${COLUMNS[items.length + Number(leadInGrid)]}`}>
            {items.filter((i) => !locked(i)).map(slot)}
            {leadInGrid && <li><Slot icon={lead ? staffIcon(lead.id) : 'person_empty'} name={`Chefe do setor: ${SECTORS[sector].name}`} label={lead ? `Chefe ${lead.stars}★` : 'Vazio'}
              empty={!lead} selected={item === null} onClick={() => setPicked(LEAD)} /></li>}
            {items.filter(locked).map(slot)}
          </ul>
        </div>
      ) : tab === 'lead' ? <LeadChoices sector={sector} current onChosen={() => { setPicked(LEAD); setTab('main'); }} />
        : extra ? extra.content : info}
    </Modal>
  );
}
