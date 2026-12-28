// PROTOTYPE - NOT FOR PRODUCTION
import type { ReactNode } from 'react';
import { VEHICLES } from '../../config/vehicles.ts';
import { useDispatchStore } from '../../store/dispatchStore.ts';
import { hasFreeCar, useFleetStore, vehicleName } from '../../store/fleetStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { vehicleShortcuts } from '../../systems/vehicleShortcuts.ts';
import { ActionButton } from './ActionButton.tsx';
import { GameIcon } from './GameIcon.tsx';
import { compactDollars, dollars, VEHICLE_ICON } from './labels.ts';
import { countdown, useNow } from './useNow.ts';

const Row = ({ icon, title, note, children }: { icon: string; title: string; note: string; children?: ReactNode }) => (
  <li className="flex items-center gap-2.5 rounded-xl border border-slate-300 bg-white p-2 text-left text-slate-900 shadow-sm">
    <GameIcon name={icon} className="size-9 rounded-lg bg-slate-100 p-0.5 text-xl" />
    <span className="min-w-0 flex-1">
      <strong className="block text-[13px] leading-4 font-bold">{title}</strong>
      <span className="block text-[11px] leading-4 text-slate-600">{note}</span>
    </span>
    {children}
  </li>
);

/** Falta viatura: atalhos para resolver sem sair da tela. Some assim que uma que serve estiver no pátio. */
export function VehicleHelp({ minSeats }: { minSeats: number }) {
  const { vehicles, extraBays, buyVehicle, buyBay } = useFleetStore();
  const { patrols, stopPatrol } = useDispatchStore();
  const money = useGameStore((s) => s.money);
  const free = hasFreeCar(vehicles, minSeats);
  const now = useNow(!free);
  if (free) return null;
  const { patrols: recall, buy, bayCost, repairedAt } = vehicleShortcuts({ vehicles, extraBays }, patrols, minSeats);
  const seats = minSeats > 2 ? ` com ${minSeats} lugares` : '';
  const price = (cost: number) => (money < cost ? 'Falta dinheiro' : 'Comprar');
  return (
    <section className="mb-2" aria-label="Como conseguir uma viatura">
      <p className="m-0 mb-1.5 text-left text-xs font-bold text-amber-800">Nenhuma viatura{seats} no pátio. O que fazer:</p>
      <ul className="m-0 grid list-none grid-cols-1 gap-1.5 p-0">
        {recall.map((p) => {
          const name = vehicleName(vehicles.find((v) => v.id === p.vehicleId)!);
          return (
            <Row key={p.id} icon="megaphone" title={name} note={`Em patrulha, ciclo acaba em ${countdown(p.endsAt, now)}`}>
              <ActionButton top="Chamar de volta" bottom="Perde o ciclo" color="bg-blue-700 shadow-[0_2px_0_#1e3a8a]" onClick={() => stopPatrol(p.id)} label={`Chamar de volta ${name}; perde o ciclo atual`} />
            </Row>
          );
        })}
        {repairedAt !== null && <Row icon="workshop" title="Na oficina" note={`Uma viatura volta em ${countdown(repairedAt, now)}`} />}
        {buy && (
          <Row icon={VEHICLE_ICON[buy]} title={VEHICLES[buy].name} note={`${VEHICLES[buy].capacity} lugares, chega na hora`}>
            <ActionButton top={price(VEHICLES[buy].price)} bottom={dollars(VEHICLES[buy].price)} disabled={money < VEHICLES[buy].price} onClick={() => buyVehicle(buy)} label={`Comprar ${VEHICLES[buy].name}, ${dollars(VEHICLES[buy].price)}`} />
          </Row>
        )}
        {bayCost !== null && (
          <Row icon="call_accident" title="Ampliar o pátio" note="As vagas estão ocupadas: abra mais uma para comprar">
            <ActionButton top={money < bayCost ? 'Falta dinheiro' : '+1 vaga'} bottom={compactDollars(bayCost, 10_000)} disabled={money < bayCost} onClick={() => buyBay()} label={`Comprar mais uma vaga, ${dollars(bayCost)}`} />
          </Row>
        )}
      </ul>
    </section>
  );
}
