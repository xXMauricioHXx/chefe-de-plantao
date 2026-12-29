// PROTOTYPE - NOT FOR PRODUCTION
import { useMemo, type ReactNode } from 'react';
import { TASKS, type TaskKind } from '../../config/taskFit.ts';
import { useFleetStore } from '../../store/fleetStore.ts';
import { availableStaff, staffConfig, useStaffStore } from '../../store/staffStore.ts';
import { staffFit } from '../../store/team.ts';
import type { SuggestedTeam, TeamLevel } from '../../systems/suggestTeams.ts';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { shortName, VEHICLE_ICON, VEHICLE_KIND } from './labels.ts';
import { Pill } from './Pills.tsx';
import { StaffPhoto } from './StaffPhoto.tsx';

const LEVEL_LOOK: Record<TeamLevel, { name: string; edge: string; text: string }> = {
  ideal: { name: '★ Equipe ideal', edge: 'border-l-green-600', text: 'text-green-700' },
  good: { name: 'Equipe boa', edge: 'border-l-blue-600', text: 'text-blue-700' },
  mixed: { name: 'Equipe mista', edge: 'border-l-amber-400', text: 'text-amber-800' },
  wrong: { name: 'Fora da área', edge: 'border-l-red-500', text: 'text-red-700' },
};

/** Guarda as equipes de `key` até alguém ficar livre ou ocupado: a energia que sobe não troca a equipe sob o dedo. */
export function useTeams(key: string, energy: number, suggest: () => SuggestedTeam[]) {
  const vehicles = useFleetStore((s) => s.vehicles);
  useStaffStore((s) => s.members);
  const free = [...availableStaff(energy).map((m) => m.id), ...vehicles.filter((v) => v.status === 'parked').map((v) => v.id)].sort().join();
  return useMemo(suggest, [key, free]);
}

/** O botão que abre a escolha a dedo fica no fim da ficha: ao trocar, a tela sobe até o começo dela. Fora do componente, para rodar só quando aparece. */
export const scrollHere = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'center' });

interface Props {
  teams: readonly SuggestedTeam[];
  task: TaskKind;
  /** Texto do botão. */
  action: string;
  /** Destaque do tutorial, na primeira equipe. */
  tutorialId?: string;
  /** Maior chance de alguém se ferir. */
  riskOf: (team: SuggestedTeam) => number;
  /** Etiquetas ao lado do botão. */
  facts: (team: SuggestedTeam) => ReactNode;
  onSend: (vehicleId: string | null, officerIds: readonly string[]) => void;
}

/** Equipes prontas, uma por cartão. O cartão inteiro é o botão: um toque envia. */
export function TeamOptions({ teams, task, action, tutorialId, riskOf, facts, onSend }: Props) {
  const vehicles = useFleetStore((s) => s.vehicles);
  const about = 'grid min-w-0 gap-0.5';
  const photo = 'grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-100';
  return (
    <div className="grid gap-2.5">
      {teams.map((team, i) => {
        const { level, vehicleId, officerIds } = team;
        const { name, edge, text } = LEVEL_LOOK[level];
        const vehicle = vehicles.find((v) => v.id === vehicleId);
        const risk = Math.round(riskOf(team) * 100);
        const size = officerIds.length + (vehicle ? 1 : 0);
        // Quatro na mesma linha não cabem no celular.
        const face = `flex min-w-0 items-center gap-1 text-[10px] leading-3 ${size > 3 ? 'w-[calc(50%-3px)]' : 'flex-1'}`;
        return (
          <button key={i} data-tutorial-id={i === 0 ? tutorialId : undefined} onClick={() => onSend(vehicleId, officerIds)}
            className={`grid w-full gap-2 rounded-xl border border-l-4 border-slate-200 bg-white p-2.5 text-left text-slate-900 shadow-sm active:translate-y-0.5 ${edge}`}>
            <span className="flex items-center justify-between gap-2">
              <strong className={`text-sm leading-5 font-extrabold ${officerIds.length > 0 ? text : ''}`}>{officerIds.length > 0 || !vehicle ? name : VEHICLE_KIND[vehicle.category]}</strong>
              {risk > 0 && <span className="text-[11px] font-semibold tabular-nums"><Pill color="bg-amber-200 text-amber-950"><InlineIcon name="warning" />Ferimento até {risk}%</Pill></span>}
            </span>
            <span className={`flex items-center gap-1.5 ${size > 3 ? 'flex-wrap' : ''}`}>
              {officerIds.map((id) => {
                const fit = staffFit(id, task);
                return (
                  <span key={id} className={face}>
                    <span className={photo}><StaffPhoto id={id} className="size-[34px] rounded-lg" /></span>
                    <span className={about}>
                      <strong>{shortName(staffConfig(id).name)}</strong>
                      {fit !== 'ok' && <span className={`font-bold ${fit === 'ideal' ? 'text-green-700' : 'text-amber-800'}`}>{fit === 'ideal' ? '★ Ideal' : <><InlineIcon name="warning" />{TASKS[task].warning}</>}</span>}
                    </span>
                  </span>
                );
              })}
              {vehicle && (
                <span className={face}>
                  <span className={photo}><GameIcon name={VEHICLE_ICON[vehicle.category]} className="size-8" /></span>
                  <span className={about}>
                    <strong>Viatura {vehicle.id.replace('vehicle_', '')}</strong>
                    {officerIds.length > 0 && <span className="text-slate-600">{VEHICLE_KIND[vehicle.category]}</span>}
                  </span>
                </span>
              )}
            </span>
            <span className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 flex-wrap gap-1 text-[11px] font-semibold tabular-nums">{facts(team)}</span>
              <span className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs leading-4 font-extrabold text-white shadow-[0_3px_0_#065f46]">{action}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
