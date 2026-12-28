// PROTOTYPE - NOT FOR PRODUCTION
import { useState, type ReactNode } from 'react';
import { PATROL_RULES } from '../../config/calls.ts';
import { gemsToFinish } from '../../config/monetization.ts';
import { FLEET_RULES, VEHICLES, type VehicleCategory, type VehicleStatus, type VehicleTask } from '../../config/vehicles.ts';
import { WANTED_TIERS } from '../../config/wanted.ts';
import { useDispatchStore, withBonus } from '../../store/dispatchStore.ts';
import { bayCount, capacityOf, hasFreeCar, nextBayCost, policeCars, resaleOf, useFleetStore, vehicleName, type FleetVehicle } from '../../store/fleetStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { leadBuff, staffConfig, useStaffStore } from '../../store/staffStore.ts';
import { trackedWanted, useWantedStore } from '../../store/wantedStore.ts';
import { ActionButton } from './ActionButton.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { compactDollars, dollars, plural, TASK_NAME, VEHICLE_ICON, VEHICLE_STATUS, VEHICLE_STATUS_STYLE } from './labels.ts';
import { Gains, Pill } from './Pills.tsx';
import { RoomBottomSheet, type CustomItem } from './RoomBottomSheet.tsx';
import { rewardFactor, teamRisk } from '../../store/team.ts';
import { TeamPicker } from './TeamPicker.tsx';
import { useConfirm } from './useConfirm.ts';
import { countdown, useNow } from './useNow.ts';

const FOR_SALE: readonly VehicleCategory[] = ['patrol', 'rapid_response', 'tactical'];
const PLAIN = 'bg-slate-200 text-slate-800';
const LIST = 'm-0 grid list-none grid-cols-1 gap-2 p-0';

/** Atributos da viatura em etiquetas. */
function Stats({ category, seats }: { category: VehicleCategory; seats: number }) {
  const { speed, durability, equipmentBonus } = VEHICLES[category];
  const bus = category === 'transport_bus';
  return (
    <>
      <Pill color={PLAIN} label={`Velocidade ${speed.toLocaleString('pt-BR')} vezes`}><InlineIcon name="bolt" />{speed.toLocaleString('pt-BR')}×</Pill>
      <Pill color={PLAIN} label={bus ? plural(seats, 'detento', 'detentos') : plural(seats, 'policial', 'policiais')}><InlineIcon name={bus ? 'detainee' : 'officer'} />{seats}</Pill>
      <Pill color={PLAIN} label={`Resistência ${Math.round(durability * 100)}%`}><InlineIcon name="shield" />{Math.round(durability * 100)}%</Pill>
      {Object.entries(equipmentBonus).map(([task, bonus]) => (
        <Pill key={task} color="bg-green-100 text-green-800">+{Math.round(bonus * 100)}% {TASK_NAME[task as VehicleTask]}</Pill>
      ))}
    </>
  );
}

/** Ordem de serviço: ícone, nome com etiqueta, detalhes e, à direita, a ação. */
function Card({ category, name, badge, children, action }: { category: VehicleCategory; name: string; badge?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-slate-300 bg-white p-2.5 text-slate-900 shadow-sm">
      <GameIcon name={VEHICLE_ICON[category]} className="size-12 rounded-lg bg-slate-100 p-1 shadow-[inset_0_0_0_1px_#e2e8f0]" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <strong className="max-w-full truncate text-sm leading-5 font-bold">{name}</strong>
          {badge}
        </div>
        <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-semibold">{children}</div>
      </div>
      {action}
    </li>
  );
}

/** Termina o reparo com gemas, que são dinheiro real: por isso pede um segundo toque. */
function RepairButton({ name, price, short, onConfirm }: { name: string; price: number; short: boolean; onConfirm: () => void }) {
  const { sure, onClick } = useConfirm(onConfirm);
  return (
    <ActionButton top={sure ? 'Confirmar?' : <><InlineIcon name="workshop" />Terminar</>} bottom={<><InlineIcon name="gem" />{price}</>} disabled={short}
      color={sure ? 'bg-red-700 shadow-[0_2px_0_#7f1d1d]' : 'bg-blue-600 shadow-[0_2px_0_#1e3a8a]'} onClick={onClick}
      label={`${short ? 'Faltam gemas para terminar' : sure ? 'Confirmar: gastar gemas e terminar' : 'Terminar'} agora o reparo: ${name}, ${plural(price, 'gema', 'gemas')}`} />
  );
}

const SLOT_LABEL: Record<VehicleStatus, string> = { parked: 'Pátio', on_patrol: 'Patrulha', on_call: 'Chamado', in_operation: 'Operação', maintenance: 'Oficina' };
const CARD = 'flex h-full items-center gap-3 rounded-xl border px-2.5 text-slate-900';

/** Viatura escolhida na grade. */
function VehicleCard({ vehicle: v }: { vehicle: FleetVehicle }) {
  const finishRepair = useFleetStore((s) => s.finishRepairWithGems);
  const sellVehicle = useFleetStore((s) => s.sellVehicle);
  const only = useFleetStore((s) => policeCars(s.vehicles).length === 1);
  const { sure, onClick: onSell } = useConfirm(() => sellVehicle(v.id));
  const gems = useGameStore((s) => s.gems);
  const now = useNow(v.busyUntil !== null);
  const price = v.busyUntil === null ? 0 : gemsToFinish(v.busyUntil, now);
  return (
    <div className={`${CARD} border-(--line) bg-white shadow-sm`}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <strong className="truncate text-sm leading-5 font-bold">{vehicleName(v)}</strong>
          <span className={`shrink-0 rounded-full px-2 text-[10px] leading-4 font-bold whitespace-nowrap tabular-nums ${VEHICLE_STATUS_STYLE[v.status]}`}>
            {v.busyUntil !== null ? <><InlineIcon name="workshop" />{countdown(v.busyUntil, now)}</> : VEHICLE_STATUS[v.status]}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-semibold"><Stats category={v.category} seats={capacityOf(v)} /></div>
      </div>
      {v.status === 'maintenance' && <RepairButton name={vehicleName(v)} price={price} short={gems < price} onConfirm={() => finishRepair(v.id)} />}
      {v.status === 'parked' && v.category !== 'transport_bus' && (
        <ActionButton top={only ? 'Última viatura' : sure ? 'Confirmar?' : 'Vender'} bottom={`+${dollars(resaleOf(v.category))}`} disabled={only}
          color={sure ? 'bg-red-700 shadow-[0_2px_0_#7f1d1d]' : 'bg-slate-600 shadow-[0_2px_0_#1e293b]'} onClick={onSell}
          label={`${only ? 'Não dá para vender a última viatura' : sure ? 'Confirmar a venda' : 'Vender'}: ${vehicleName(v)}, recebe ${dollars(resaleOf(v.category))}`} />
      )}
    </div>
  );
}

const EmptyBay = ({ onBuy }: { onBuy: () => void }) => (
  <div className={`${CARD} border-dashed border-slate-400 bg-white/70`}>
    <div className="min-w-0 flex-1">
      <strong className="block text-sm leading-5 font-bold">Vaga livre</strong>
      <span className="block text-[11px] leading-4 text-slate-600">Cabe mais uma viatura</span>
    </div>
    <button className="h-11 min-h-0 shrink-0 rounded-lg bg-emerald-700 px-3 text-xs font-bold text-white shadow-[0_2px_0_#064e3b]" onClick={onBuy}>Ver viaturas</button>
  </div>
);

/** Compra da próxima vaga. */
function NewBay() {
  const buyBay = useFleetStore((s) => s.buyBay);
  const cost = useFleetStore(nextBayCost)!;
  const short = useGameStore((s) => s.money) < cost;
  return (
    <div className={`${CARD} border-dashed border-slate-400 bg-white/70`}>
      <div className="min-w-0 flex-1">
        <strong className="block text-sm leading-5 font-bold">Ampliar o pátio</strong>
        <span className="block text-[11px] leading-4 text-slate-600">Mais uma vaga, para sempre</span>
      </div>
      <ActionButton top="+1 vaga" bottom={compactDollars(cost, 10_000)} disabled={short} onClick={() => buyBay()} label={`${short ? 'Falta dinheiro para comprar' : 'Comprar'} mais uma vaga, ${dollars(cost)}`} />
    </div>
  );
}

function Shop() {
  const { vehicles, buyVehicle } = useFleetStore();
  const parkedCount = policeCars(vehicles).length;
  const bays = useFleetStore(bayCount);
  const money = useGameStore((s) => s.money);
  const [message, setMessage] = useState<string | null>(null);
  const full = parkedCount >= bays;
  const buy = (category: VehicleCategory) => {
    const result = buyVehicle(category);
    setMessage(result.ok ? `${VEHICLES[category].name} já está no pátio.` : result.reason);
  };
  return (
    <>
      <p role="status" className="m-0 mb-2 text-left text-xs text-slate-700">
        {message} {full ? 'Todas as vagas estão ocupadas. Na aba Frota, amplie o pátio ou venda uma viatura.' : `Você tem ${plural(bays - parkedCount, 'vaga livre', 'vagas livres')}.`}
      </p>
      <ul className={LIST}>
        {FOR_SALE.map((category) => {
          const { name, price, capacity } = VEHICLES[category];
          const short = money < price;
          return (
            <Card key={category} category={category} name={name}
              action={<ActionButton top={full ? 'Pátio cheio' : 'Comprar'} bottom={dollars(price)} disabled={full || short} onClick={() => buy(category)}
                label={`${full ? 'Pátio cheio:' : short ? `Faltam ${dollars(price - money)} para comprar` : 'Comprar'} ${name}, ${dollars(price)}`} />}>
              <Stats category={category} seats={capacity} />
            </Card>
          );
        })}
      </ul>
    </>
  );
}

/** Equipe da próxima patrulha. Fica na janela, e não na aba, porque o botão de iniciar está no rodapé. */
function usePatrolDraft() {
  const startPatrol = useDispatchStore((s) => s.startPatrol);
  const vehicles = useFleetStore((s) => s.vehicles);
  const [vehicleId, setVehicle] = useState<string | null>(null);
  const [officerIds, setOfficers] = useState<readonly string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const anyOfficer = useStaffStore((s) => Object.values(s.members).some((m) => m.owned && m.status === 'idle' && m.energy >= PATROL_RULES.energyCost));
  const anyVehicle = hasFreeCar(vehicles, 1);
  // Sem ninguém disponível, diz isso em vez de pedir uma escolha impossível.
  const missing = !anyVehicle ? 'Nenhuma viatura disponível no pátio.'
    : !anyOfficer ? 'Nenhum policial livre com energia.'
      : !vehicle ? 'Escolha uma viatura.' : officerIds.length === 0 ? 'Escolha pelo menos um policial.' : null;
  return {
    vehicleId, officerIds, missing, error,
    seats: vehicle ? capacityOf(vehicle) : Math.max(...policeCars(vehicles).map(capacityOf)),
    change: (id: string | null, officers: readonly string[]) => {
      const next = vehicles.find((v) => v.id === id);
      setVehicle(id);
      // Trocar para uma viatura menor tira os últimos escolhidos.
      setOfficers(next ? officers.slice(0, capacityOf(next)) : officers);
      setError(null);
    },
    start: () => {
      const result = startPatrol(vehicleId!, officerIds);
      setError(result.ok ? null : result.reason);
      if (result.ok) { setVehicle(null); setOfficers([]); }
    },
  };
}

function PatrolSector({ draft }: { draft: ReturnType<typeof usePatrolDraft> }) {
  const { patrols, stopPatrol } = useDispatchStore();
  const { records, spareClues } = useWantedStore();
  const reputation = useGameStore((s) => s.reputation);
  const target = trackedWanted(records, reputation);
  const vehicles = useFleetStore((s) => s.vehicles);
  const orderPoints = useGameStore((s) => s.orderPoints);
  const now = useNow(true);
  const risk = Math.round(teamRisk(draft.officerIds, 'patrol') * 100);
  const heading = 'mt-3 mb-1.5 text-xs font-bold text-slate-600 uppercase';
  return (
    <>
      <div className="flex justify-between gap-2 text-xs font-bold"><span>Ordem {orderPoints}</span><span className="text-right"><InlineIcon name="clue" />{target ? `${target.alias}: ${records[target.id].clues}/${WANTED_TIERS[target.tier].clues} pistas` : `Pistas guardadas: ${spareClues}`}</span></div>
      {patrols.length > 0 && <h3 className={heading}>Na rua</h3>}
      <ul className={LIST}>
        {patrols.map((p) => {
          const vehicle = vehicles.find((v) => v.id === p.vehicleId)!;
          return (
            <Card key={p.id} category={vehicle.category} name={vehicleName(vehicle)}
              action={<ActionButton top="Chamar de volta" bottom="Perde o ciclo" color="bg-slate-600 shadow-[0_2px_0_#1e293b]" onClick={() => stopPatrol(p.id)}
                label={`Chamar de volta ${vehicleName(vehicle)}; perde o ciclo atual`} />}>
              <Pill color="bg-amber-100 text-amber-900">Ciclo {p.cycles + 1}</Pill>
              <Pill color={PLAIN}><InlineIcon name="time" />{countdown(p.endsAt, now)}</Pill>
              <span className="w-full text-[11px] leading-4 font-normal text-slate-600">{p.officerIds.map((id) => staffConfig(id).name).join(', ')}</span>
            </Card>
          );
        })}
      </ul>
      <h3 className={heading}>Nova patrulha</h3>
      <div className="mb-1 flex flex-wrap gap-1.5 text-[11px] font-semibold">
        <Pill color="bg-white text-slate-800"><InlineIcon name="time" />{PATROL_RULES.minMinutes} a {PATROL_RULES.maxMinutes} min por ciclo</Pill>
        <Gains reward={withBonus(PATROL_RULES.reward, draft.vehicleId, 'on_patrol', rewardFactor(draft.officerIds, 'patrol'))} tokens={PATROL_RULES.tokens} each="/policial" />
        {risk > 0 && <Pill color={risk >= 10 ? 'bg-amber-200 text-amber-950' : 'bg-white text-slate-800'}><InlineIcon name="bandage" />Até {risk}% por ciclo</Pill>}
      </div>
      <p className="m-0 mb-2 text-left text-xs text-slate-600">Repete até a equipe cansar.</p>
      <TeamPicker task="patrol" needsVehicle minSeats={1} maxOfficers={draft.seats} energy={PATROL_RULES.energyCost} vehicleId={draft.vehicleId} officerIds={draft.officerIds} onChange={draft.change} />
    </>
  );
}

/** Pátio e oficina, no painel padrão: um espaço por vaga, patrulhas automáticas e compra de viaturas. */
export function FleetModal({ startTab, onClose }: { startTab?: string; onClose: () => void }) {
  const vehicles = useFleetStore((s) => s.vehicles);
  const patrols = useDispatchStore((s) => s.patrols.length);
  const buff = useStaffStore(() => leadBuff('patio'));
  const draft = usePatrolDraft();
  const warning = draft.error ?? draft.missing;
  const cars = policeCars(vehicles);
  const count = (test: (v: FleetVehicle) => boolean) => String(cars.filter(test).length);
  const { maintenanceMinutes } = FLEET_RULES;
  const bays = useFleetStore(bayCount);
  const canGrow = useFleetStore((s) => nextBayCost(s) !== undefined);
  const spot = (v: FleetVehicle): CustomItem => ({ id: v.id, icon: VEHICLE_ICON[v.category], name: vehicleName(v), label: SLOT_LABEL[v.status], card: () => <VehicleCard key={v.id} vehicle={v} /> });
  const items: CustomItem[] = Array.from({ length: bays }, (_, i) => {
    const v = cars[i];
    return v
      ? spot(v)
      : { id: `bay_${i}`, icon: 'room_empty', name: 'Vaga livre', label: 'Livre', empty: true, card: (open) => <EmptyBay onBuy={() => open('shop')} /> };
  });
  // Depois das vagas, porque não ocupa nenhuma.
  items.push(...vehicles.filter((v) => v.category === 'transport_bus').map((v) => ({ ...spot(v), label: 'Ônibus' })));
  if (canGrow) items.push({ id: 'new_bay', icon: 'call_accident', name: 'Ampliar o pátio', label: '+ Vaga', empty: true, card: () => <NewBay key={bays} /> });
  return (
    <RoomBottomSheet title="PÁTIO & OFICINA" theme="garage" sector="patio" badge={`Vagas ${cars.length}/${bays}`} progress={cars.length / bays} upgrade={null} startTab={startTab} onClose={onClose}
      mainTab="Frota" items={items} leadInGrid={false}
      metrics={[
        ['room_patio', 'No pátio', count((v) => v.status === 'parked')],
        ['siren', 'Em serviço', count((v) => v.status !== 'parked' && v.status !== 'maintenance')],
        ['workshop', 'Na oficina', count((v) => v.status === 'maintenance')],
        ['time', 'Reparo', countdown(maintenanceMinutes * (1 - buff) * 60_000, 0)],
      ]}
      extraTabs={[
        {
          id: 'patrol', label: patrols > 0 ? `Patrulha (${patrols})` : 'Patrulha', content: <PatrolSector draft={draft} />,
          footer: (
            <div className="flex items-center gap-2">
              <p role="status" className={`m-0 min-w-0 flex-1 text-left text-xs leading-4 font-semibold ${warning ? 'text-amber-700' : 'text-green-700'}`}>{warning ?? 'Tudo pronto.'}</p>
              <button data-tutorial-id="patrol-start" className="h-11 min-h-0 shrink-0 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white disabled:cursor-default disabled:bg-slate-300 disabled:text-slate-500"
                disabled={draft.missing !== null} onClick={draft.start}>INICIAR PATRULHA</button>
            </div>
          ),
        },
        { id: 'shop', label: 'Comprar', content: <Shop /> },
      ]} />
  );
}
