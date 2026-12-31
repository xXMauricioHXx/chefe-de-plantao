// PROTOTYPE - NOT FOR PRODUCTION
/** Regras de equipe comuns a patrulhas, chamados, casos e procurados. */
import { CASE_RULES, type CaseTier } from '../config/cases.ts';
import { chiefLevel } from '../config/economy.ts';
import { PROFESSION } from '../config/staff.ts';
import { FIT_RULES, fitOf, TASKS, type Fit, type TaskKind } from '../config/taskFit.ts';
import type { VehicleTask } from '../config/vehicles.ts';
import { fail, type Result } from '../systems/result.ts';
import { capacityOf, useFleetStore } from './fleetStore.ts';
import { useGameStore } from './gameStore.ts';
import { equipmentValue } from './mapStore.ts';
import { passiveValue, staffConfig, strengthOf, useStaffStore, type StaffMember } from './staffStore.ts';

/** Reserva policiais e viatura juntos: se um falhar, nenhum sai. */
export function reserveTeam(officerIds: readonly string[], vehicleId: string | null, energy: number,
  task: { staff: 'patrolling' | 'on_call' | 'in_operation'; vehicle: VehicleTask }): Result {
  const fleet = useFleetStore.getState();
  if (vehicleId !== null) {
    const vehicle = fleet.vehicles.find((v) => v.id === vehicleId);
    if (vehicle && officerIds.length > capacityOf(vehicle)) return fail(`Esta viatura leva até ${capacityOf(vehicle)} policiais.`);
  }
  const staff = useStaffStore.getState().assign(officerIds, task.staff, energy);
  if (!staff.ok || vehicleId === null) return staff;
  const sent = fleet.dispatchVehicle(vehicleId, task.vehicle);
  if (!sent.ok) useStaffStore.getState().release(officerIds, 0);
  return sent;
}

/** Quanto o funcionário serve para a tarefa, pela profissão. */
export const staffFit = (id: string, task: TaskKind): Fit => fitOf(PROFESSION[staffConfig(id).role], task);

/** Força que vale na tarefa: maior na própria área, menor fora dela. */
export const strengthAt = (m: StaffMember, task: TaskKind) => strengthOf(m) * FIT_RULES.strength[staffFit(m.id, task)];

/** Média de um valor por profissão entre os escolhidos; 1 sem ninguém. */
const teamFactor = (officerIds: readonly string[], task: TaskKind, table: Record<Fit, number>) =>
  officerIds.length === 0 ? 1 : officerIds.reduce((sum, id) => sum + table[staffFit(id, task)], 0) / officerIds.length;

/** Quanto a equipe multiplica a recompensa de uma patrulha ou chamado. */
export const rewardFactor = (officerIds: readonly string[], task: TaskKind) =>
  teamFactor(officerIds, task, task === 'community' ? FIT_RULES.communityReward : FIT_RULES.reward);

/** Força somada na tarefa, com o bônus que cada líder dá aos outros. */
export const strengthOfTeam = (officers: readonly StaffMember[], task: TaskKind) => officers.reduce((sum, m) => {
  const fromOthers = officers.reduce((b, other) => b + (other === m ? 0 : passiveValue(other.id, 'team_strength')), 0);
  return sum + strengthAt(m, task) * (1 + fromOthers);
}, 0);

/** Quanto a equipe multiplica o tempo de um trabalho que pede `needed` de força. 1 sem ninguém: chamado só de viatura, ou equipe ainda não escolhida. */
export function teamTime(officerIds: readonly string[], task: TaskKind, needed: number) {
  const { members } = useStaffStore.getState();
  if (officerIds.length === 0) return 1;
  const { min, max } = FIT_RULES.teamTime;
  return Math.min(max, Math.max(min, needed / strengthOfTeam(officerIds.map((id) => members[id]), task)));
}

const capped = (risk: number) => Math.min(FIT_RULES.maxRisk, risk) * equipmentValue('vests', 1);

/** Chance de o policial se ferir em uma tarefa que deu certo, com os coletes do Arsenal. */
export function injuryRisk(m: StaffMember, task: TaskKind, tier: CaseTier = 1) {
  const { injury } = TASKS[task];
  const street = task === 'patrol' || task === 'danger_call';
  if (!injury || (street && chiefLevel(useGameStore.getState().reputation) < FIT_RULES.safeUntilChief)) return 0;
  const toughness = Math.max(FIT_RULES.minToughness, Math.min(1, FIT_RULES.toughFrom / strengthOf(m)));
  const base = staffFit(m.id, task) === 'wrong' ? injury.wrong : injury.ideal;
  return capped(base * toughness * (task === 'operation' ? FIT_RULES.tierRisk[tier] : 1));
}

/** A mesma chance quando a operação falha. `chance` é a do caso ou do procurado. */
export const failureRisk = (m: StaffMember, chance: number) => capped(chance + (staffFit(m.id, 'operation') === 'wrong' ? FIT_RULES.wrongOnFailure : 0));

/** O maior risco da equipe, para mostrar antes de enviar. Com `fail`, junta a chance de dar errado. */
export function teamRisk(officerIds: readonly string[], task: TaskKind, tier: CaseTier = 1, fail?: { success: number; injury: number }) {
  const { members } = useStaffStore.getState();
  return Math.max(0, ...officerIds.map((id) => {
    const risk = injuryRisk(members[id], task, tier);
    return fail ? fail.success * risk + (1 - fail.success) * failureRisk(members[id], fail.injury) : risk;
  }));
}

/** Sorteia os feridos e os manda para a Enfermaria. Só com `canBeSevere` o ferimento pode ser grave. */
export function injureTeam(officerIds: readonly string[], risk: (m: StaffMember) => number, at: number, random: () => number, canBeSevere = false) {
  const { members, injure } = useStaffStore.getState();
  const critical = canBeSevere && random() < equipmentValue('ammo_safe', CASE_RULES.criticalChance);
  const hurt = officerIds.filter((id) => {
    const chance = risk(members[id]);
    return chance > 0 && random() < chance && random() >= passiveValue(id, 'injury_immunity');
  });
  hurt.forEach((id) => injure(id, at, critical ? 'severe' : 'light'));
  return { hurt, critical, names: hurt.map((id) => staffConfig(id).name).join(', ') };
}

/** A etapa falhou depois de o jogador pagar para vê-la: as gemas voltam. Devolve a frase para o aviso. */
export function refundGems(gems: number) {
  if (gems === 0) return '';
  useGameStore.getState().credit({ gems });
  return gems === 1 ? ' A gema gasta voltou.' : ` As ${gems} gemas gastas voltaram.`;
}

/** Frase para o aviso; vazia se ninguém se feriu. */
export const hurtText = (names: string) => (names ? ` ${names.includes(',') ? 'Feridos' : 'Ferido'}: ${names}.` : '');
