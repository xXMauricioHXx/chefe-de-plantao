// PROTOTYPE - NOT FOR PRODUCTION
import type { ReactNode } from 'react';
import { PROFESSION, RARITIES } from '../../config/staff.ts';
import { TASKS, type Fit, type TaskKind } from '../../config/taskFit.ts';
import { capacityOf, policeCars, useFleetStore } from '../../store/fleetStore.ts';
import { staffConfig, strengthOf, useStaffStore, type StaffMember } from '../../store/staffStore.ts';
import { staffFit, strengthAt } from '../../store/team.ts';
import { EnergyBar } from './EnergyBar.tsx';
import { VehicleHelp } from './VehicleHelp.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { StaffPhoto } from './StaffPhoto.tsx';
import { decimal, PROFESSION_NAME, RARITY_EDGE, RARITY_TAG, shortName, statusText, VEHICLE_ICON, VEHICLE_KIND, VEHICLE_STATUS } from './labels.ts';

export interface TeamPickerProps {
  /** Define quem é da área. */
  task: TaskKind;
  /** A tarefa pode falhar: a força que vale nela aparece no cartão. */
  usesStrength?: boolean;
  /** Falso = a tarefa não usa viatura. */
  needsVehicle: boolean;
  /** Menos lugares que isto e a viatura não serve. */
  minSeats: number;
  /** Mais que isto não pode ser marcado; 0 esconde a lista de policiais. */
  maxOfficers: number;
  /** Energia que cada policial precisa ter. */
  energy: number;
  vehicleId: string | null;
  officerIds: readonly string[];
  onChange: (vehicleId: string | null, officerIds: readonly string[]) => void;
}

const FIT_ORDER: Record<Fit, number> = { ideal: 0, ok: 1, wrong: 2 };

/** Miniatura à esquerda do cartão. O ✓ de escolhido fica no canto dela, para não tirar lugar do nome. */
const Photo = ({ size, picked, faded, children }: { size: string; picked: boolean; faded: boolean; children: ReactNode }) => (
  <span aria-hidden className={`relative grid shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-100 leading-none ${size}`}>
    <span className={faded ? 'opacity-50 grayscale' : ''}>{children}</span>
    {picked && <span className="absolute -top-1.5 -left-1.5 grid size-4 place-items-center rounded-full bg-[#2563eb] text-[10px] font-bold text-white">✓</span>}
  </span>
);

/** Escolha manual de viatura e policiais. A viatura que não pode ir aparece apagada; os policiais ficam em uma seção recolhida, com o motivo. */
export function TeamPicker({ task, usesStrength, needsVehicle, minSeats, maxOfficers, energy, vehicleId, officerIds, onChange }: TeamPickerProps) {
  const vehicles = policeCars(useFleetStore((s) => s.vehicles));
  const blocked = (m: StaffMember) => (m.status !== 'idle' ? statusText(m) : m.energy < energy ? 'Sem energia' : null);
  const officers = Object.values(useStaffStore((s) => s.members)).filter((m) => m.owned)
    .sort((a, b) => FIT_ORDER[staffFit(a.id, task)] - FIT_ORDER[staffFit(b.id, task)] || strengthOf(b) - strengthOf(a));
  // Quem já foi marcado continua à vista, mesmo que fique ocupado: é preciso poder desmarcar.
  const available = officers.filter((m) => blocked(m) === null || officerIds.includes(m.id));
  const unavailable = officers.filter((m) => !available.includes(m));
  const toggle = (id: string) =>
    onChange(vehicleId, officerIds.includes(id) ? officerIds.filter((o) => o !== id) : [...officerIds, id]);
  const complete = officerIds.length >= maxOfficers;
  const refusal = (v: (typeof vehicles)[number]) => (v.status !== 'parked' ? VEHICLE_STATUS[v.status] : capacityOf(v) < minSeats ? `Só leva ${capacityOf(v)}` : null);
  /** O próximo toque que o tutorial indica: primeiro a viatura, depois cada policial que falta. */
  const suggested = needsVehicle && !vehicleId ? vehicles.find((v) => refusal(v) === null)?.id
    : complete ? undefined : officers.find((m) => blocked(m) === null && !officerIds.includes(m.id))?.id;
  const mark = (id: string) => (id === suggested ? 'team' : undefined);
  const officerCard = (m: StaffMember) => {
    const picked = officerIds.includes(m.id);
    const reason = blocked(m);
    const { name, rarity, role } = staffConfig(m.id);
    const fit = staffFit(m.id, task);
    const base = strengthOf(m);
    // Já com o acerto da profissão: é o número que entra na chance. A seta diz se subiu ou caiu.
    const now = usesStrength ? Math.round(strengthAt(m, task) * 10) / 10 : base;
    const change = now > base ? { color: 'text-green-700', arrow: '▲', label: 'mais por ser da área' } : now < base ? { color: 'text-red-700', arrow: '▼', label: 'menos por não ser da área' } : null;
    return (
      <button key={m.id} data-tutorial-id={mark(m.id)} aria-pressed={picked} disabled={!picked && (reason !== null || complete)} data-blocked={reason ? '' : undefined} onClick={() => toggle(m.id)}
        className={`relative rounded-xl border-l-4 ${RARITY_EDGE[rarity]}`}>
        {fit !== 'ok' && (
          <span className={`absolute -top-1.5 right-1.5 rounded-full px-1.5 text-[9px] leading-[14px] font-extrabold ${fit === 'ideal' ? 'bg-green-700 text-white' : 'bg-amber-300 text-amber-950'}`}>
            {fit === 'ideal' ? '★ Ideal' : <><InlineIcon name="warning" />{TASKS[task].warning}</>}
          </span>
        )}
        <Photo size="size-10 text-2xl max-[375px]:size-7 max-[375px]:text-lg" picked={picked} faded={reason !== null}><StaffPhoto id={m.id} className="size-[38px] rounded-lg max-[375px]:size-[26px]" /></Photo>
        <span className="min-w-0 flex-1">
          <strong className="block leading-[14px]">{shortName(name)}</strong>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[9px] leading-3 font-semibold whitespace-nowrap">
            <span className={`rounded px-1 ${RARITY_TAG[rarity]}`}>{RARITIES[rarity].name}</span>
            <span>{PROFESSION_NAME[PROFESSION[role]]}</span>
            {!reason && m.boost > 0 && <span role="img" aria-label={`Café: ${Math.round(m.boost * 100)}% mais rápido`}><InlineIcon name="item_coffee" />+{Math.round(m.boost * 100)}%</span>}
          </span>
          {reason ? <span className="mt-0.5 block text-[10px] leading-3 text-slate-600">{reason}</span> : (
            <span className="mt-1 flex"><EnergyBar energy={m.energy} track="flex-1" /></span>
          )}
          <span className="mt-1 flex items-center gap-1 text-[10px] leading-3"><GameIcon name="strength" className="size-3.5" />Força <b className={`tabular-nums whitespace-nowrap ${change?.color ?? 'text-slate-900'}`}>{decimal(now)}{change && <span role="img" aria-label={change.label}> {change.arrow}</span>}</b>
          </span>
        </span>
      </button>
    );
  };
  return (
    <>
      {/* Na patrulha não: a aba já lista as que estão na rua. */}
      {needsVehicle && !vehicleId && task !== 'patrol' && <VehicleHelp minSeats={minSeats} />}
      {needsVehicle && (
        <fieldset className="picker">
          <legend>Viatura</legend>
          {vehicles.map((v) => {
            const seats = capacityOf(v);
            const picked = v.id === vehicleId;
            const reason = refusal(v);
            return (
              <button key={v.id} data-tutorial-id={mark(v.id)} aria-pressed={picked} disabled={reason !== null} data-blocked={reason ? '' : undefined} onClick={() => onChange(picked ? null : v.id, officerIds)} className="rounded-xl">
                <Photo size="size-11 text-[26px]" picked={picked} faded={reason !== null}><GameIcon name={VEHICLE_ICON[v.category]} className="size-9" /></Photo>
                <span className="min-w-0 flex-1">
                  {/* Só o número: o tipo vem logo abaixo, e o nome inteiro não caberia. */}
                  <strong className="block">Viatura {v.id.replace('vehicle_', '')}</strong>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[10px] leading-[14px]">
                    <span className="rounded bg-slate-200 px-1 font-semibold text-slate-700">{VEHICLE_KIND[v.category]}</span>
                    <span className="whitespace-nowrap">{reason ?? `${seats} lug.`}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </fieldset>
      )}
      {maxOfficers > 0 && (
        <fieldset className="picker">
          <legend>
            Policiais <span className={`ml-1 rounded-full px-2 py-0.5 text-[11px] tabular-nums ${complete ? 'bg-green-700 text-white' : 'bg-slate-500/25'}`}>{officerIds.length}/{maxOfficers}</span>
          </legend>
          {available.map(officerCard)}
          {available.length === 0 && <p className="col-span-2 m-0 py-2 text-center text-xs text-slate-600">Ninguém disponível agora.</p>}
        </fieldset>
      )}
      {maxOfficers > 0 && unavailable.length > 0 && (
        <details className="unavailable">
          <summary>Indisponíveis <span className="rounded-full bg-slate-500/25 px-2 py-0.5 text-[11px] tabular-nums">{unavailable.length}</span></summary>
          <div className="picker">{unavailable.map(officerCard)}</div>
        </details>
      )}
    </>
  );
}
