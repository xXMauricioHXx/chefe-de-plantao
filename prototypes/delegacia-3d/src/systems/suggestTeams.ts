// PROTOTYPE - NOT FOR PRODUCTION
/** Equipes prontas para um chamado, etapa de caso ou captura, da melhor para a pior: o jogador só escolhe uma e despacha. */
import { CALLS, type CallType } from '../config/calls.ts';
import { CASE_RULES, type CaseStep, type CaseTier } from '../config/cases.ts';
import type { Fit, TaskKind } from '../config/taskFit.ts';
import { TEAM_SUGGESTIONS } from '../config/taskFit.ts';
import { VEHICLES } from '../config/vehicles.ts';
import { WANTED_RULES, WANTED_TIERS, type WantedConfig } from '../config/wanted.ts';
import { stepMinutes, successChance } from '../store/caseStore.ts';
import { currentOdds, stageOf, useWantedStore } from '../store/wantedStore.ts';
import { capacityOf, policeCars, useFleetStore, type FleetVehicle } from '../store/fleetStore.ts';
import { availableStaff } from '../store/staffStore.ts';
import { staffFit, strengthAt } from '../store/team.ts';

/** `good` = ninguém fora da área; `mixed` = parte fora; `wrong` = todos fora. */
export type TeamLevel = 'ideal' | 'good' | 'mixed' | 'wrong';
export interface SuggestedTeam { level: TeamLevel; vehicleId: string | null; officerIds: readonly string[] }

const FITS: readonly Fit[] = ['ideal', 'ok', 'wrong'];

const levelOf = (fits: readonly Fit[]): TeamLevel => {
  const wrong = fits.filter((f) => f === 'wrong').length;
  if (wrong > 0) return wrong === fits.length ? 'wrong' : 'mixed';
  return fits.includes('ok') ? 'good' : 'ideal';
};

/** Todas as misturas de `n` pessoas por acerto, da melhor para a pior. */
const mixes = (n: number, from = 0): Fit[][] =>
  (n === 0 ? [[]] : FITS.slice(from).flatMap((fit, i) => mixes(n - 1, from + i).map((rest) => [fit, ...rest])));

/** O que a tarefa pede. `strong`: demora ou pode falhar, então a força vale mais que o descanso. */
interface Need { task: TaskKind; officers: number; needsVehicle: boolean; energy: number; strong: boolean }

const successBonus = (v: FleetVehicle) => VEHICLES[v.category].equipmentBonus.in_operation ?? 0;

/** Viaturas livres que servem: primeiro a de menos lugares, para guardar as grandes; entre iguais, a mais rápida. Se a tarefa pode falhar, a que aumenta a chance vem antes. */
const carsFor = (vehicles: readonly FleetVehicle[], seats: number, canFail: boolean) => policeCars(vehicles)
  .filter((v) => v.status === 'parked' && capacityOf(v) >= seats)
  .sort((a, b) => (canFail ? successBonus(b) - successBonus(a) : 0) || capacityOf(a) - capacityOf(b) || VEHICLES[b.category].speed - VEHICLES[a.category].speed);

/** Vazio quando falta viatura ou gente. */
function suggest({ task, officers, needsVehicle, energy, strong }: Need): SuggestedTeam[] {
  const max = TEAM_SUGGESTIONS;
  const cars = needsVehicle ? carsFor(useFleetStore.getState().vehicles, officers, strong) : [];
  if (needsVehicle && cars.length === 0) return [];
  // Só de viatura: uma opção por modelo.
  if (officers === 0) {
    return cars.filter((v, i) => cars.findIndex((c) => c.category === v.category) === i).slice(0, max)
      .map((v) => ({ level: 'ideal', vehicleId: v.id, officerIds: [] }));
  }
  // Os mais descansados primeiro, para revezar a equipe; `availableStaff` já desempata pela força.
  const staff = availableStaff(energy).sort((a, b) => (strong ? strengthAt(b, task) - strengthAt(a, task) : b.energy - a.energy))
    .map((m) => ({ id: m.id, fit: staffFit(m.id, task) }));
  /** A equipe com esta mistura, sem quem está em `skip`; null = falta gente. */
  const build = (mix: readonly Fit[], skip: readonly string[]): SuggestedTeam | null => {
    const ids = FITS.flatMap((fit) => staff.filter((s) => s.fit === fit && !skip.includes(s.id)).slice(0, mix.filter((f) => f === fit).length).map((s) => s.id));
    return ids.length === mix.length ? { level: levelOf(mix), vehicleId: cars[0]?.id ?? null, officerIds: ids } : null;
  };
  const all = mixes(officers);
  const teams = all.flatMap((mix) => build(mix, []) ?? []);
  // A melhor, a do meio e a pior.
  if (teams.length > max) return [teams[0], teams[Math.floor(teams.length / 2)], teams[teams.length - 1]];
  // Poucas misturas: completa com outras pessoas, sem repetir ninguém.
  while (teams.length < max) {
    const used = teams.flatMap((t) => t.officerIds);
    const extra = all.map((mix) => build(mix, used)).find((t) => t !== null);
    if (!extra) break;
    teams.push(extra);
  }
  const order: readonly TeamLevel[] = ['ideal', 'good', 'mixed', 'wrong'];
  return teams.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
}

export const suggestTeams = (type: CallType) => {
  const { task, officers, vehicles, energyCost } = CALLS[type];
  return suggest({ task, officers, needsVehicle: vehicles > 0, energy: energyCost, strong: false });
};

/** Para a etapa de um caso, da maior chance de sucesso para a menor; com a mesma chance, a mais rápida primeiro. */
export const suggestStepTeams = (step: CaseStep, tier: CaseTier) => {
  const chance = (t: SuggestedTeam) => successChance(step, tier, t.officerIds, t.vehicleId);
  const time = (t: SuggestedTeam) => stepMinutes(step, t.officerIds, t.vehicleId);
  return suggest({ task: step.kind, officers: step.officers, needsVehicle: !!step.needsVehicle, energy: CASE_RULES.energyCost, strong: true })
    .sort((a, b) => chance(b) - chance(a) || time(a) - time(b));
};

/** Para a parte de agora da captura, da maior chance para a menor. Vai o máximo de gente que há livre e que cabe em uma viatura, porque cada um soma força; se não há como falhar, só o mínimo. */
export const suggestWantedTeams = (config: WantedConfig) => {
  const { min, max } = WANTED_TIERS[config.tier].officers;
  const chance = (t: SuggestedTeam) => currentOdds(config, t.vehicleId, t.officerIds).odds.chance;
  const { kind, difficulty } = stageOf(config, useWantedStore.getState().records);
  const canFail = difficulty !== null;
  for (let officers = canFail ? max : min; officers >= min; officers--) {
    const teams = suggest({ task: kind, officers, needsVehicle: true, energy: WANTED_RULES.energyCost, strong: true });
    if (teams.length > 0) return teams.sort((a, b) => chance(b) - chance(a));
  }
  return [];
};
