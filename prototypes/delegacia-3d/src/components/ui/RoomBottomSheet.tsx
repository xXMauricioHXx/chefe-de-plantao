// PROTOTYPE - NOT FOR PRODUCTION
import { useState, type ReactNode } from 'react';
import { SECTORS, type SectorId } from '../../config/sectorBuffs.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { leadOf, useStaffStore } from '../../store/staffStore.ts';
import { ActionButton } from './ActionButton.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { staffIcon } from './StaffPhoto.tsx';
import { compactDollars, dollars } from './labels.ts';
import { gemsToFinish } from '../../config/monetization.ts';
import { useConfirm } from './useConfirm.ts';
import { countdown } from './useNow.ts';
import { MetricIcon, type Glyph } from './MetricIcon.tsx';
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
  /** Nome de uma palavra, para o espaço da grade. */
  short: string;
  level: number;
  /** De 0 a 1. */
  progress: number;
  /** Valor de hoje e do próximo nível, em poucas palavras. */
  effect: ReactNode;
  /** Texto do espaço na grade; ausente = nome curto e nível. */
  label?: string;
  /** Texto do cadeado ("LV. 4"); ausente = desbloqueado. */
  locked?: string;
  /** Ausente = no máximo. */
  upgrade?: RoomUpgrade;
  /** Primeira linha do botão. */
  action?: string;
  /** Quanto a melhoria demora; ausente = vale na hora. */
  time?: string;
  /** Melhoria em andamento: toma o lugar do botão de compra. */
  work?: ItemWork;
}

export interface ItemWork {
  /** Nível a caminho. */
  level: number;
  readyAt: number;
  now: number;
  progress: number;
  /** Terminar agora com gemas. */
  onFinish: () => void;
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

/** Símbolo, nome curto e valor. */
export type RoomMetric = readonly [icon: Glyph, label: string, value: string];

export interface RoomBottomSheetProps {
  title: string;
  theme: ModalProps['theme'];
  sector: SectorId;
  level?: number;
  /** Texto ao lado do título, para sala sem nível. */
  badge?: string;
  progress: number;
  metrics: readonly [RoomMetric, RoomMetric, RoomMetric, RoomMetric];
  items: readonly (RoomItem | CustomItem)[];
  /** Item escolhido ao abrir; ausente = o primeiro. */
  startItem?: string;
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
const COLUMNS: Record<number, string> = { 3: 'grid-cols-3', 4: 'grid-cols-4', 5: 'grid-cols-5', 6: 'grid-cols-6', 7: 'grid-cols-4', 8: 'grid-cols-4', 9: 'grid-cols-5', 10: 'grid-cols-5' };
const SLOT = '@container grid h-full min-h-14 w-full place-content-center gap-0.5 rounded-xl p-1 text-center text-[11px] leading-4 font-bold';

const Bar = ({ value, className }: { value: number; className: string }) => (
  <span aria-hidden className={`block h-2 overflow-hidden rounded-full ${className}`}>
    <span className="block h-full rounded-full bg-current" style={{ width: `${Math.round(value * 100)}%` }} />
  </span>
);

/** Item com melhoria em andamento: quanto falta e terminar agora com gemas, que pede um segundo toque. */
function WorkCard({ item: { icon, name }, work: { level, readyAt, now, progress, onFinish } }: { item: RoomItem; work: ItemWork }) {
  const gems = useGameStore((s) => s.gems);
  const { sure, onClick } = useConfirm(onFinish);
  const price = gemsToFinish(readyAt, now);
  return (
    <div className="flex h-full items-center gap-3 rounded-xl border border-(--line) bg-white px-2.5 text-slate-900 shadow-sm">
      <GameIcon name={icon} className="size-11 rounded-lg bg-(--tint) p-0.5" />
      <div className="grid min-w-0 flex-1 gap-1">
        <strong className="truncate text-[13px] leading-5 font-bold tracking-tight">{name}</strong>
        <Bar value={progress} className="bg-slate-200 text-amber-500" />
        <span className="text-[11px] leading-3.5 font-semibold text-amber-800 tabular-nums"><InlineIcon name="works" />Nível {level} em {countdown(readyAt, now)}</span>
      </div>
      <ActionButton top={sure ? 'Confirmar?' : 'Terminar'} bottom={<><InlineIcon name="gem" />{price}</>} disabled={gems < price} onClick={onClick}
        color={sure ? 'bg-red-600 shadow-[0_2px_0_#991b1b]' : 'bg-blue-600 shadow-[0_2px_0_#1e40af]'}
        label={`${gems < price ? `Faltam ${price - gems} gemas` : sure ? 'Confirmar' : 'Terminar agora'}: ${name}, ${price} gemas`} />
    </div>
  );
}

/** Item escolhido na grade: nível, progresso, efeito e a melhoria. */
function ItemCard({ item }: { item: RoomItem }) {
  const money = useGameStore((s) => s.money);
  const { icon, name, level, progress, effect, locked, upgrade, action = 'Atualizar', time, work } = item;
  const missing = upgrade ? upgrade.cost - money : 0;
  if (work) return <WorkCard item={item} work={work} />;
  return (
    <div className="flex h-full items-center gap-3 rounded-xl border border-(--line) bg-white px-2.5 text-slate-900 shadow-sm">
      <GameIcon name={icon} className={`size-11 rounded-lg bg-(--tint) p-0.5 ${locked ? 'grayscale' : ''}`} />
      <div className="grid min-w-0 flex-1 gap-1">
        <strong className="truncate text-[13px] leading-5 font-bold tracking-tight">{locked ? <InlineIcon name="lock" /> : `LV. ${level}`} • {name}</strong>
        <Bar value={progress} className="bg-slate-200 text-(--accent)" />
        <span className={`line-clamp-2 text-[11px] leading-3.5 font-semibold ${upgrade?.blockedBy ? 'text-amber-800' : 'text-(--badge)'}`}>{upgrade?.blockedBy ?? <>{effect}{time && <span className="whitespace-nowrap"> • <InlineIcon name="time" />{time}</span>}</>}</span>
      </div>
      {upgrade ? (
        <ActionButton id="item-upgrade" top={action} bottom={compactDollars(upgrade.cost, 1_000_000)} disabled={!!upgrade.blockedBy || missing > 0} onClick={upgrade.onClick}
          label={`${upgrade.blockedBy ?? (missing > 0 ? `Faltam ${dollars(missing)}` : upgrade.label)}: ${name}, ${dollars(upgrade.cost)}`} />
      ) : <span className="w-[72px] shrink-0 rounded-full bg-(--tint) text-center text-xs leading-7 font-bold text-(--badge)">✓ Máx</span>}
    </div>
  );
}

function Slot({ icon, name, label, spoken, selected, locked, empty, onClick }: {
  icon: string; name: string; label: ReactNode; /** O `label` para o leitor de tela. */ spoken: string; selected: boolean; locked?: boolean; empty?: boolean; onClick: () => void;
}) {
  const look = selected ? 'border-2 border-(--accent) bg-white text-(--badge) shadow-md'
    : locked ? 'border border-slate-300 bg-slate-200/70 text-slate-600'
      : `border bg-white/70 text-slate-700 ${empty ? 'border-dashed border-slate-400' : 'border-(--line)'}`;
  return (
    <button aria-pressed={selected} aria-label={`${name}, ${locked ? 'bloqueado, ' : ''}${spoken}`} title={name} onClick={onClick} className={`${SLOT} ${look}`}>
      <span aria-hidden className="relative justify-self-center text-2xl leading-7 tall:leading-9">
        <GameIcon name={icon} className={`size-7 tall:size-9 ${locked ? 'opacity-40 grayscale' : ''}`} />
        {locked && <GameIcon name="lock" className="absolute -right-2.5 -bottom-1 size-4.5" />}
      </span>
      <span className="-mx-1 whitespace-nowrap @max-[58px]:text-[10px] @max-[58px]:tracking-tight">{label}</span>
    </button>
  );
}

/** Nome em cima e nível embaixo: nome comprido não cabe ao lado do nível em telas estreitas. */
const NameAndLevel = ({ name, level }: { name: string; level: string }) => (
  <span className="grid leading-3.5"><span>{name}</span><span className="font-semibold opacity-75">{level}</span></span>
);

/**
 * Painel padrão de uma sala, com altura fixa: abas, cabeçalho, quatro números, o item escolhido e a grade.
 * As cores vêm do tema. O chefe do setor vem depois dos itens e antes dos bloqueados.
 */
export function RoomBottomSheet({ title, theme, sector, level, badge, progress, metrics, items, startItem, leadInGrid = true, mainTab, extraTabs = [], info, startTab = 'main', onClose }: RoomBottomSheetProps) {
  useTutorialStep(SECTOR_STEP[sector]);
  useTutorialStep('first_lead');
  const [tab, setTab] = useState(startTab);
  const [picked, setPicked] = useState(startItem ?? items[0].id);
  const lead = useStaffStore((s) => leadOf(sector, s.members));
  // Um espaço pode sumir ao ser liberado: volta para o primeiro.
  const item = picked === LEAD ? null : items.find((i) => i.id === picked) ?? items[0];
  const extra = extraTabs.find((t) => t.id === tab);
  const tabs = [['main', mainTab], ...extraTabs.map((t) => [t.id, t.label]), ['lead', 'Chefe do Setor'], ...(info ? [['info', 'Info']] : [])];
  const locked = (i: RoomItem | CustomItem) => 'locked' in i && !!i.locked;
  const slot = (i: RoomItem | CustomItem) => (
    <li key={i.id}><Slot icon={i.icon} name={i.name} {...('card' in i ? { label: i.label, spoken: i.label } : i.locked || i.label ? { label: i.locked ?? i.label, spoken: (i.locked ?? i.label)! } : { label: <NameAndLevel name={i.short} level={`Nv.${i.level}`} />, spoken: `nível ${i.level}` })} locked={locked(i)} empty={'empty' in i && i.empty} selected={item?.id === i.id} onClick={() => setPicked(i.id)} /></li>
  );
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
      progress={<Bar value={progress} className="mt-1 bg-black/25 text-white" />}>
      {tab === 'main' ? (
        <div className="flex h-full flex-col gap-2">
          <dl className="m-0 grid grid-cols-2 gap-x-2 gap-y-1">
            {metrics.map(([icon, label, value]) => (
              <div key={label} className="items-center gap-1 rounded-lg border-0 bg-white/80 px-2 py-0 leading-7 tall:leading-9">
                <dt className="truncate text-[11px] font-semibold text-slate-600"><MetricIcon name={icon} className="mr-1 inline-block size-4 align-[-0.3em]" />{label}</dt>
                <dd className="text-[13px] font-bold whitespace-nowrap">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="grid min-h-[72px] shrink-0 tall:min-h-[84px]">
            {item ? ('card' in item ? item.card(setTab) : <ItemCard item={item} />) : <LeadSlot sector={sector} className="h-full *:h-full" onPick={() => setTab('lead')} />}
          </div>
          <ul className={`m-0 grid min-h-0 flex-1 list-none gap-1.5 p-0 ${COLUMNS[items.length + Number(leadInGrid)]}`}>
            {items.filter((i) => !locked(i)).map(slot)}
            {leadInGrid && <li><Slot icon={lead ? staffIcon(lead.id) : 'person_empty'} name={`Chefe do setor: ${SECTORS[sector].name}`} label={lead ? <NameAndLevel name="Chefe" level={`${lead.stars}★`} /> : '+ Chefe'} spoken={lead ? `${lead.stars} estrelas` : 'vazio'}
              empty={!lead} selected={item === null} onClick={() => setPicked(LEAD)} /></li>}
            {items.filter(locked).map(slot)}
          </ul>
        </div>
      ) : tab === 'lead' ? <LeadChoices sector={sector} current onChosen={() => { setPicked(LEAD); setTab('main'); }} />
        : extra ? extra.content : info}
    </Modal>
  );
}
