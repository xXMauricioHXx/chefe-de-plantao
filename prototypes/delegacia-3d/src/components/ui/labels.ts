// PROTOTYPE - NOT FOR PRODUCTION
/** Textos compartilhados pelos painéis de frota e chamados. */
import type { DailyKind } from '../../config/daily.ts';
import type { CallType, Reward } from '../../config/calls.ts';
import type { ClueKind } from '../../config/cases.ts';
import type { EquipmentId } from '../../config/equipment.ts';
import type { MissionConfig, RoomPartId } from '../../config/missions.ts';
import type { SupportRoomId } from '../../config/rooms.ts';
import { fitOf, TASK_KINDS, TASKS } from '../../config/taskFit.ts';
import { PASSIVES, PROFESSION, type PassiveEffect, type PassiveId, type Profession, type Rarity, type StaffRole, type StaffStatus, type Stars } from '../../config/staff.ts';
import type { VehicleCategory, VehicleStatus, VehicleTask } from '../../config/vehicles.ts';
import { SECTORS } from '../../config/sectorBuffs.ts';
import type { CaseStatus, Risk } from '../../store/caseStore.ts';
import type { StaffMember } from '../../store/staffStore.ts';

export const dollars = (n: number) => `$${n.toLocaleString('pt-BR')}`;
/** $950, $1,5K, $10K, $1,2M. Arredonda para baixo, para não prometer dinheiro que não existe. Abaixo de `from`, mostra o valor inteiro. */
export function compactDollars(n: number, from = 1000) {
  if (n < from || n < 1000) return dollars(n);
  const [unit, suffix] = n >= 1_000_000_000 ? [1_000_000_000, 'B'] : n >= 1_000_000 ? [1_000_000, 'M'] : [1000, 'K'];
  return `$${(Math.floor((n / unit) * 10) / 10).toLocaleString('pt-BR')}${suffix}`;
}
/** 45 min, 3 h, 3 h 20 min. */
export function duration(ms: number) {
  const minutes = Math.floor(ms / 60_000);
  const [h, min] = [Math.floor(minutes / 60), minutes % 60];
  return [h > 0 && `${h} h`, (min > 0 || h === 0) && `${min} min`].filter(Boolean).join(' ');
}
const percent = (v: number) => `${Math.round(v * 100)}%`;
/** 0,218 vira 21,8%. */
export const finePercent = (v: number) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const ROOM_ICON: Record<SupportRoomId, string> = { kitchen: 'room_kitchen', armory: 'room_armory', gym: 'room_gym', infirmary: 'room_infirmary', forensic_lab: 'room_lab', radio_center: 'room_radio', evidence: 'room_evidence', detectives: 'room_detectives', helipad: 'room_helipad' };

export const VEHICLE_STATUS: Record<VehicleStatus, string> = {
  parked: 'No pátio', on_patrol: 'Em patrulha', on_call: 'Em chamado', in_operation: 'Em operação', maintenance: 'Manutenção',
};
export const VEHICLE_STATUS_STYLE: Record<VehicleStatus, string> = {
  parked: 'bg-green-100 text-green-800', on_call: 'bg-blue-100 text-blue-800', in_operation: 'bg-blue-100 text-blue-800',
  on_patrol: 'bg-amber-100 text-amber-900', maintenance: 'bg-red-100 text-red-700',
};
export const VEHICLE_ICON: Record<VehicleCategory, string> = { patrol: 'car_patrol', rapid_response: 'car_rapid', tactical: 'car_tactical', transport_bus: 'car_bus' };
/** Tipo da viatura em uma ou duas palavras. */
export const VEHICLE_KIND: Record<VehicleCategory, string> = { patrol: 'Patrulha', rapid_response: 'Resposta rápida', tactical: 'Tática', transport_bus: 'Ônibus' };
/** Onde o bônus da viatura vale. */
export const TASK_NAME: Record<VehicleTask, string> = { on_patrol: 'Patrulha', on_call: 'Chamados', in_operation: 'Operações' };
export const STAFF_STATUS: Record<StaffStatus, string> = {
  idle: 'Livre', patrolling: 'Em patrulha', on_call: 'Em chamado', in_operation: 'Em operação', resting: 'Descansando', training: 'Treinando', injured: 'Ferido', assigned_lead: 'Chefe de setor',
};

/** Situação por extenso; de quem comanda um setor, diz qual. */
export const statusText = (m: StaffMember) => (m.assignedSectorId ? `Chefe: ${SECTORS[m.assignedSectorId].name}` : STAFF_STATUS[m.status]);

export const STAFF_ROLE: Record<StaffRole, string> = {
  patrol: 'Patrulha', administrative: 'Administrativo', investigator: 'Investigação', field_specialist: 'Especialista de campo',
  commander: 'Comando', forensic_expert: 'Perícia', hero: 'Herói da força',
};
export const PROFESSION_NAME: Record<Profession, string> = {
  patrol: 'Patrulha', investigation: 'Investigação', tactical: 'Tático', support: 'Suporte',
};
export const RARITY_TAG: Record<Rarity, string> = {
  common: 'bg-slate-600 text-white', rare: 'bg-blue-600 text-white', epic: 'bg-purple-600 text-white', legendary: 'bg-amber-500 text-slate-950',
};
/** Faixa esquerda do cartão de escolha. */
export const RARITY_EDGE: Record<Rarity, string> = {
  common: 'border-l-slate-400', rare: 'border-l-blue-500', epic: 'border-l-purple-500', legendary: 'border-l-amber-500',
};
/** Tarefas em que o funcionário é bom, pela profissão. */
export const idealTasks = (role: StaffRole) =>
  TASK_KINDS.filter((t) => t !== 'danger_call' && fitOf(PROFESSION[role], t) === 'ideal').map((t) => TASKS[t].name.toLowerCase()).join(', ');
/** Bolinha de situação no cartão. */
export const STAFF_STATUS_DOT: Record<StaffStatus, string> = {
  idle: 'bg-green-500', patrolling: 'bg-blue-500', on_call: 'bg-blue-500', in_operation: 'bg-blue-500',
  resting: 'bg-purple-500', training: 'bg-purple-500', injured: 'bg-red-500', assigned_lead: 'bg-amber-500',
};
/** Ícone e cor de cada tipo de chamado. */
export const CALL_LOOK: Record<CallType, { icon: string; color: string }> = {
  traffic_accident: { icon: 'call_accident', color: 'bg-orange-200' }, shoplifting: { icon: 'call_shoplifting', color: 'bg-rose-200' },
  disturbance: { icon: 'call_disturbance', color: 'bg-violet-200' }, community_support: { icon: 'call_community', color: 'bg-emerald-200' },
  bar_fight: { icon: 'call_bar_fight', color: 'bg-amber-200' }, burglar_alarm: { icon: 'call_alarm', color: 'bg-red-200' },
  street_race: { icon: 'call_race', color: 'bg-slate-300' }, suspicious_person: { icon: 'call_suspicious', color: 'bg-indigo-200' },
  loose_cow: { icon: 'call_cow', color: 'bg-lime-200' }, phone_scam: { icon: 'call_scam', color: 'bg-sky-200' },
  parking_dispute: { icon: 'call_parking', color: 'bg-blue-200' }, lost_child: { icon: 'call_lost_child', color: 'bg-teal-200' },
  school_talk: { icon: 'call_school', color: 'bg-yellow-200' }, roof_cat: { icon: 'call_cat', color: 'bg-pink-200' },
  traffic_lights: { icon: 'car_patrol', color: 'bg-orange-200' },
  stolen_motorcycle: { icon: 'seized_motorbike', color: 'bg-red-200' },
  bakery_robbery: { icon: 'cash', color: 'bg-amber-200' },
  fake_courier: { icon: 'seized_phones', color: 'bg-sky-200' },
  lost_elder: { icon: 'citizen', color: 'bg-teal-200' },
  stolen_cargo: { icon: 'seized_truck', color: 'bg-slate-300' },
  stadium_exit: { icon: 'megaphone', color: 'bg-violet-200' },
  cloned_cards: { icon: 'item_monitor', color: 'bg-indigo-200' },
  lost_hikers: { icon: 'item_map', color: 'bg-lime-200' },
  flooded_street: { icon: 'warning', color: 'bg-blue-200' },
  jewelry_store: { icon: 'seized_ring', color: 'bg-pink-200' },
  armored_van: { icon: 'car_tactical', color: 'bg-red-200' },
  hacked_cameras: { icon: 'item_computer', color: 'bg-indigo-200' },
  vip_escort: { icon: 'car_rapid', color: 'bg-slate-300' },
  storm_shelter: { icon: 'item_bed', color: 'bg-emerald-200' },
  bank_siege: { icon: 'item_vault', color: 'bg-red-200' },
  tunnel_chase: { icon: 'seized_car', color: 'bg-amber-200' },
  harbor_threat: { icon: 'seizure', color: 'bg-slate-300' },
  anonymous_file: { icon: 'item_files', color: 'bg-yellow-200' },
  city_festival: { icon: 'reputation', color: 'bg-emerald-200' },
};
/** Figura de cada caso no telefone. Não pode adiantar nada que só a investigação descobriria. */
export const CASE_ICON: Record<string, string> = {
  missing_bikes: 'seized_bicycle', night_graffiti: 'call_school', fake_tickets: 'item_stamp', missing_dog: 'clue',
  forged_bills: 'cash', stolen_cars: 'seized_car', ghost_guest: 'item_bed', pharmacy_raids: 'item_medicine',
  museum_heist: 'seized_painting', port_network: 'seized_truck', station_leak: 'item_files', last_train: 'seized_briefcase',
  tow_truck: 'cart', fair_parts: 'seized_tools',
  swapped_painting: 'seized_painting', empty_frame: 'seized_painting', silent_auction: 'seized_ring',
  dark_lighthouse: 'warning', frozen_fish: 'seized_truck', lost_container: 'item_map', night_divers: 'night',
  fake_bank: 'item_vault', cousin_heritage: 'item_files', atm_blast: 'item_monitor', dream_condo: 'build', miracle_cream: 'item_medicine',
  cloned_voices: 'item_phone', rigged_lottery: 'trophy', ghost_school: 'item_stamp', blackout_heist: 'bolt',
  silent_witness: 'chat', judge_letter: 'item_files', theater_box: 'item_chair', bridge_toll: 'seized_truck', pickpocket_ball: 'citizen',
  old_debt: 'item_counter', double_mayor: 'secretary', chess_messages: 'item_table', blank_newspaper: 'item_book', four_keys: 'lock',
  last_lamp: 'warning', frozen_elevator: 'build', dark_bakery: 'item_fridge', green_wave: 'car_patrol', candle_boom: 'cart',
  night_orchestra: 'megaphone', blind_cameras: 'item_monitor', meter_reader: 'item_files', stopped_clock: 'time', dark_map: 'item_map',
};
const PASSIVE_SHORT: Record<PassiveEffect, (value: number) => string> = {
  salary_discount: (v) => `-${percent(v)} salário`,
  training_bonus: (v) => `+${percent(v)} no treino`,
  recovery_discount: (v) => `-${percent(v)} tempo ferido`,
  high_tier_success: (v) => `+${percent(v)} Tier 2–3`,
  team_strength: (v) => `+${percent(v)} força da equipe`,
  interrogation_discount: (v) => `-${percent(v)} interrogatório`,
  extra_clue: (v) => `+${plural(v, 'pista', 'pistas')} em Tier 3`,
  injury_immunity: (v) => `${percent(v)} de não se ferir`,
};
/** Passiva em poucas palavras: "Economista: -15% salário". */
export const passiveLabel = (id: PassiveId) => `${PASSIVES[id].name}: ${PASSIVE_SHORT[PASSIVES[id].effect](PASSIVES[id].value)}`;
/** O apelido, para quem tem; senão, o nome. */
export const shortName = (name: string) => /"(.+)"/.exec(name)?.[1] ?? name;
/** Cores da etiqueta de situação. */
export const STAFF_STATUS_STYLE: Record<StaffStatus, string> = {
  idle: 'bg-green-700 text-white', patrolling: 'bg-blue-700 text-white', on_call: 'bg-blue-700 text-white', in_operation: 'bg-blue-700 text-white',
  resting: 'bg-purple-700 text-white', training: 'bg-purple-700 text-white', injured: 'bg-red-700 text-white', assigned_lead: 'bg-amber-800 text-white',
};
export const starText = (stars: Stars) => '★'.repeat(stars) + '☆'.repeat(5 - stars);
export const decimal = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

export const EQUIPMENT_ICON: Record<EquipmentId, string> = {
  coffee: 'item_coffee', pantry: 'item_fridge', tables: 'item_table',
  punching_bag: 'item_punching_bag', weights: 'item_weights', treadmill: 'item_treadmill',
  workbench: 'item_workbench', vests: 'item_vest', ammo_safe: 'item_safe', research: 'item_book',
  beds: 'item_bed', medicine: 'item_medicine', diagnosis: 'item_monitor',
  radio_console: 'item_radio', phone_lines: 'item_phone', city_map: 'item_map',
  shelves: 'item_shelves', seal_desk: 'item_stamp', evidence_locker: 'item_vault',
  clue_board: 'item_clue_board', profiles: 'item_profiles', detective_desks: 'item_detective_desk', helicopter: 'item_helicopter', spotlight: 'item_spotlight',
};
/** Nome curto do equipamento, para a grade da sala e o cartão de missão. */
export const EQUIPMENT_SHORT: Record<EquipmentId, string> = {
  coffee: 'Café', pantry: 'Geladeira', tables: 'Mesa', punching_bag: 'Sacos', weights: 'Musculação', treadmill: 'Esteiras',
  workbench: 'Bancada', ammo_safe: 'Munição', vests: 'Coletes', research: 'Pesquisa', beds: 'Leitos', medicine: 'Remédios', diagnosis: 'Diagnóstico',
  radio_console: 'Console', phone_lines: 'Linhas', city_map: 'Mapa', shelves: 'Prateleiras', seal_desk: 'Lacres', evidence_locker: 'Cofre',
  clue_board: 'Quadro', profiles: 'Suspeitos', detective_desks: 'Mesas', helicopter: 'Helicóptero', spotlight: 'Holofote',
};
const PART_LABEL: Record<RoomPartId, { icon: string; text: string }> = {
  reception_seats: { icon: 'item_chair', text: 'Cadeiras' }, reception_desks: { icon: 'item_counter', text: 'Balcões' }, reception_equipment: { icon: 'item_computer', text: 'Equip. Recepção' },
  booking_desks: { icon: 'item_files', text: 'Mesas Fichamento' }, booking_officers: { icon: 'officer', text: 'Policiais Fichamento' }, booking_equipment: { icon: 'item_computer', text: 'Equip. Fichamento' },
};

export const DAILY_ICON: Record<DailyKind, string> = {
  serve: 'citizen', detainees: 'detainee', calls: 'item_phone', patrols: 'car_patrol', reputation: 'reputation',
  cases: 'folder', steps: 'clue', calm: 'shield', bold: 'bolt',
};

/** Versão curta para o cartão do HUD, com o nome do ícone em `GameIcon`. O título completo fica em `config/missions.ts`. */
export function missionLabel({ type, target, title, part, equipment }: MissionConfig): { icon: string; text: string } {
  switch (type) {
    case 'serve_citizens': return { icon: 'citizen', text: 'Civis' };
    case 'process_detainees': return { icon: 'detainee', text: 'Detentos' };
    case 'earn_money': return { icon: 'cash', text: 'Arrecadar' };
    case 'complete_calls': return { icon: 'item_phone', text: 'Chamados' };
    case 'complete_patrols': return { icon: 'car_patrol', text: 'Patrulhas' };
    case 'hire_staff': return { icon: 'hire', text: 'Contratar' };
    case 'evolve_staff': return { icon: 'evolve', text: 'Evoluir' };
    case 'upgrade_equipment': return { icon: 'workshop', text: 'Melhorar' };
    case 'earn_reputation': return { icon: 'reputation', text: 'Reputação' };
    case 'add_beds': return { icon: 'item_bunk', text: 'Camas' };
    case 'build_support': return { icon: 'build', text: 'Sala de apoio' };
    case 'room_part': return PART_LABEL[part!];
    case 'equipment_level': return { icon: EQUIPMENT_ICON[equipment!], text: `${EQUIPMENT_SHORT[equipment!]} nv.\u00a0${target}` };
    case 'unlock_zone': return { icon: 'build', text: title.replace(/^Construir (as|a|o) /, '') };
  }
}

export const CASE_STATUS: Record<CaseStatus, string> = {
  new: 'Novo', accepted: 'Aceito', in_progress: 'Em andamento', completed: 'Concluído', failed: 'Falhou', rejected: 'Recusado', expired: 'Expirado',
};
export const CLUE_KIND: Record<ClueKind, string> = { evidence: 'Pista', testimony: 'Depoimento', suspect: 'Suspeito' };
export const RISK: Record<Risk, string> = {
  low: 'Baixo: esta etapa não falha', medium: 'Médio: falhar encerra o caso', high: 'Alto: falhar encerra o caso e pode ferir a equipe',
};

export function rewardText({ money, reputation, xp, orderPoints }: Reward) {
  return [
    money && `+${dollars(money)}`, reputation && `+${reputation} reputação`, xp && `+${xp} XP`, orderPoints && `+${orderPoints} ordem`,
  ].filter(Boolean).join(' · ');
}
