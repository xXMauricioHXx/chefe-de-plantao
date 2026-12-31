// PROTOTYPE - NOT FOR PRODUCTION
import type { ReactNode } from 'react';
import { EQUIPMENT, type EquipmentId } from '../../config/equipment.ts';
import { PROFESSION, RARITIES } from '../../config/staff.ts';
import { equipmentValue } from '../../store/mapStore.ts';
import { staffConfig, staffProgress, type StaffMember } from '../../store/staffStore.ts';
import { finishStaffWithGems } from '../../systems/speedUp.ts';
import { ActionButton } from './ActionButton.tsx';
import { EnergyBar } from './EnergyBar.tsx';
import { FinishNow } from './FinishNow.tsx';
import { GameIcon } from './GameIcon.tsx';
import { PROFESSION_NAME, RARITY_TAG } from './labels.ts';
import { Portrait } from './LeadSlot.tsx';
import { SHEET_HEADING } from './RoomSheet.tsx';
import { countdown } from './useNow.ts';

const SLOT = 'grid grid-cols-[minmax(0,1fr)] content-center gap-1 rounded-xl p-2 text-center text-[11px] leading-4';
const COLUMNS = { 2: 'grid-cols-2', 3: 'grid-cols-3' };

/** Quem está ocupado na sala: nome, barra, etiqueta e tempo que falta. */
export function Occupant({ member: m, now, tag }: { member: StaffMember; now: number; tag?: ReactNode }) {
  const done = Math.round(staffProgress(m, now) * 100);
  return (
    <>
      <strong className="truncate text-xs font-bold">{staffConfig(m.id).name}</strong>
      <span className="h-1.5 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`Progresso: ${done}%`}>
        <span className="block h-full rounded-full bg-(--accent)" style={{ width: `${done}%` }} />
      </span>
      <span className="flex items-center justify-center gap-1.5 font-bold tabular-nums">{tag}{countdown(m.busyUntil!, now)}</span>
      <FinishNow small endsAt={m.busyUntil!} now={now} what={staffConfig(m.id).name} label="Liberar" onFinish={() => finishStaffWithGems(m.id)} />
    </>
  );
}

/** Cartões de quem está ocupado, sem limite de lugares. */
export function Occupants({ members, now, tag, columns = 2, waiting }: {
  members: readonly StaffMember[]; now: number; tag?: (m: StaffMember) => ReactNode; columns?: 2 | 3; waiting?: boolean;
}) {
  return (
    <ul className={`m-0 grid list-none gap-2 p-0 ${COLUMNS[columns]}`}>
      {members.map((m) => (
        <li key={m.id} className={`${SLOT} min-w-0 border bg-white ${waiting ? 'border-amber-300' : 'border-(--accent) shadow-sm'}`}><Occupant member={m} now={now} tag={tag?.(m)} /></li>
      ))}
    </ul>
  );
}

/** Um espaço por lugar da sala (cadeira ou leito), ocupado, livre ou ainda trancado, e a fila de quem espera. */
export function Places({ title, equipment, icon, members, now, tag, columns, waitingTitle, waitingNote }: {
  title: string; equipment: EquipmentId; icon: string; members: readonly StaffMember[]; now: number;
  tag?: (m: StaffMember) => ReactNode; columns: 2 | 3; waitingTitle: string; waitingNote: string;
}) {
  const sorted = [...members].sort((a, b) => a.busyUntil! - b.busyUntil!);
  const seated = sorted.filter((m) => m.assisted);
  const waiting = sorted.filter((m) => !m.assisted);
  const open = equipmentValue(equipment, 0);
  const { values } = EQUIPMENT[equipment];
  return (
    <>
      <section>
        <h3 className={SHEET_HEADING}>{title} <span className="tabular-nums">{seated.length}/{open}</span></h3>
        <ul className={`m-0 grid list-none gap-2 p-0 ${COLUMNS[columns]}`}>
          {Array.from({ length: Math.max(...values) }, (_, i) => {
            const height = columns === 3 ? 'min-h-19' : 'min-h-16';
            if (seated[i]) return <li key={i} className={`${SLOT} ${height} min-w-0 border border-(--accent) bg-white shadow-sm`}><Occupant member={seated[i]} now={now} tag={tag?.(seated[i])} /></li>;
            const locked = i >= open;
            return (
              <li key={i} className={`${SLOT} ${height} border border-dashed border-slate-300 text-slate-600 ${locked ? 'bg-slate-200/60' : 'bg-white/60'}`}>
                <GameIcon name={locked ? 'lock' : icon} className="mx-auto size-7" />
                <span className="font-semibold">{locked ? `Nív. ${values.findIndex((v) => v > i) + 1}` : 'Livre'}</span>
              </li>
            );
          })}
        </ul>
      </section>
      {waiting.length > 0 && (
        <section>
          <h3 className={SHEET_HEADING}>{waitingTitle} <span className="font-semibold normal-case">{waitingNote}</span></h3>
          <Occupants members={waiting} now={now} tag={tag} columns={columns} waiting />
        </section>
      )}
    </>
  );
}

/** Lista de policiais livres, cada um com foto, raridade, profissão, energia, um texto curto e a ação da sala. `blocked` = por que ele não pode. */
export function StaffRows({ members, empty, action, time, detail, blocked, onAction }: {
  members: readonly StaffMember[]; empty: string; action: string; time: string;
  detail?: (m: StaffMember) => ReactNode; blocked?: (m: StaffMember) => string | null; onAction: (m: StaffMember) => void;
}) {
  if (members.length === 0) return <p className="m-0 rounded-xl bg-white/70 p-2.5 text-left text-xs text-slate-600">{empty}</p>;
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0">
      {members.map((m) => {
        const { name, rarity, role } = staffConfig(m.id);
        const reason = blocked?.(m) ?? null;
        return (
          <li key={m.id} className="flex items-center gap-3 rounded-xl border border-(--line) bg-white px-2.5 py-2 text-slate-900 shadow-sm">
            <Portrait member={m} />
            <div className="grid min-w-0 flex-1 gap-1">
              <strong className="truncate text-sm leading-5 font-bold">{name}</strong>
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-4 font-semibold text-slate-600">
                <span className={`rounded px-1.5 ${RARITY_TAG[rarity]}`}>{RARITIES[rarity].name}</span>
                {PROFESSION_NAME[PROFESSION[role]]}
              </span>
              {detail && <span className="text-[11px] leading-4 font-semibold text-(--badge)">{detail(m)}</span>}
              <EnergyBar energy={m.energy} />
              {reason && <span className="text-[11px] leading-4 text-amber-800">{reason}</span>}
            </div>
            <ActionButton top={action} bottom={time} color="bg-(--accent)" disabled={reason !== null} label={`${reason ?? action}: ${name}, ${time}`} onClick={() => onAction(m)} />
          </li>
        );
      })}
    </ul>
  );
}
