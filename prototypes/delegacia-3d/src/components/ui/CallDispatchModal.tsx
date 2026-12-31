// PROTOTYPE - NOT FOR PRODUCTION
import { BUTTON_LOOK } from './buttonLook.ts';
import { useState, type ReactNode } from 'react';
import { CALLS, type CallConfig, type CallType } from '../../config/calls.ts';
import { attendantTakes, callMinutes, callTokens, dispatchReward, useDispatchStore, type Call } from '../../store/dispatchStore.ts';
import { hasFreeCar, useFleetStore, type FleetVehicle } from '../../store/fleetStore.ts';
import { availableStaff, useStaffStore } from '../../store/staffStore.ts';
import { finishCallWithGems } from '../../systems/speedUp.ts';
import { suggestTeams } from '../../systems/suggestTeams.ts';
import { FinishNow } from './FinishNow.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { CALL_LOOK, plural } from './labels.ts';
import { Modal } from './Modal.tsx';
import { Gains, Pill, PILL_SIZE } from './Pills.tsx';
import { TeamOptions, useTeams } from './TeamOptions.tsx';
import { teamRisk } from '../../store/team.ts';
import { TeamPicker } from './TeamPicker.tsx';
import { countdown, useNow } from './useNow.ts';

const duration = (minutes: number) => `${countdown(minutes * 60_000, 0)} min`;

/** Prazo menor que isto fica vermelho (ms). */
const HURRY_MS = 120_000;

/** O que o chamado pede, por extenso. */
function Needs({ vehicles, officers }: CallConfig) {
  const need = `rounded-md bg-slate-100 text-slate-600 ${PILL_SIZE}`;
  return (
    <>
      {vehicles > 0 && <span className={need}><InlineIcon name="car_patrol" />{plural(vehicles, 'viatura', 'viaturas')}</span>}
      {officers > 0 && <span className={need}><InlineIcon name="officer" />{plural(officers, 'policial', 'policiais')}</span>}
    </>
  );
}

const CARD = 'flex w-full items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 text-left text-slate-900 shadow-sm';

/** Miolo do cartão: figura; título e `time` na mesma linha; `needs`; e `gains` com `action` à direita. */
function CallSummary({ type, time, needs, gains, action, note }: { type: CallType; time?: ReactNode; needs?: ReactNode; gains?: ReactNode; action?: ReactNode; note?: string }) {
  const { icon, color } = CALL_LOOK[type];
  const pills = 'flex min-w-0 flex-wrap items-center gap-1.5';
  return (
    <>
      <GameIcon name={icon} className={`size-12 rounded-lg p-1 text-xl ${color}`} />
      <span className="grid min-w-0 flex-1 gap-1.5">
        <span className="flex items-start justify-between gap-2">
          <strong className="min-w-0 text-sm leading-5 font-bold">{CALLS[type].title}</strong>
          {time}
        </span>
        {needs && <span className={pills}>{needs}</span>}
        {gains && <span className="flex items-center justify-between gap-1.5"><span className={pills}>{gains}</span>{action}</span>}
        {note && <span className="text-[11px] leading-4 text-slate-600">{note}</span>}
      </span>
    </>
  );
}

const TimeLeft = ({ ms, color }: { ms: number; color: string }) => (
  <span className={`shrink-0 rounded-md ${PILL_SIZE} ${color}`}><InlineIcon name="time" />{countdown(ms, 0)}</span>
);

function CallList({ onPick }: { onPick: (id: string) => void }) {
  const { calls, reports } = useDispatchStore();
  const now = useNow(true);
  const open = calls.filter((c) => c.status === 'open');
  const active = calls.filter((c) => c.status === 'active');
  const list = 'm-0 grid list-none grid-cols-1 gap-2.5 p-0';
  const heading = 'mt-3 mb-1.5 text-xs font-bold text-slate-600 uppercase';
  const each = (type: CallType) => (CALLS[type].officers > 1 ? ' cada' : '');
  return (
    <>
      {open.length === 0 && <p className="about">Nenhum chamado à espera. O telefone toca quando chegar um.</p>}
      <ul className={list}>
        {open.map(({ id, type, endsAt }) => {
          const attended = attendantTakes(type);
          const hurry = endsAt - now < HURRY_MS && !attended;
          return (
            <li key={id}>
              <button data-tutorial-id="call" className={`${CARD} ${hurry ? 'border-l-4 border-l-red-500' : ''}`} onClick={() => onPick(id)}>
                <CallSummary type={type}
                  time={<TimeLeft ms={endsAt - now} color={hurry ? 'bg-red-100 text-red-700' : 'bg-slate-200 text-slate-700'} />}
                  needs={<><Needs {...CALLS[type]} />{attended && <Pill color="bg-cyan-100 text-cyan-900"><InlineIcon name="room_radio" />Atendente assume no fim</Pill>}</>}
                  gains={<Gains reward={dispatchReward(type, null)} tokens={callTokens(type)} each={each(type)} />}
                  action={<span className="shrink-0 rounded-lg bg-[#1E4E8C] px-2 py-1.5 text-[11px] leading-4 font-bold text-white shadow-sm min-[380px]:px-2.5 min-[380px]:text-xs">Despachar</span>} />
              </button>
            </li>
          );
        })}
      </ul>
      {active.length > 0 && <h3 className={heading}>Em andamento</h3>}
      <ul className={list}>
        {active.map((c) => <li key={c.id} className={CARD}><CallSummary type={c.type} gains={<Needs {...CALLS[c.type]} />} time={<TimeLeft ms={c.endsAt - now} color="bg-blue-100 text-blue-800" />}
          action={<FinishNow small endsAt={c.endsAt} now={now} what={CALLS[c.type].title} label="Terminar" onFinish={() => finishCallWithGems(c.id)} />} /></li>)}
      </ul>
      {reports.length > 0 && <h3 className={heading}>Últimos relatórios</h3>}
      <ul className={list}>
        {reports.slice(0, 3).map((r) => (
          <li key={r.id} className={CARD}>
            <CallSummary type={r.type} note={r.text} gains={<>
              <Gains reward={r.reward} tokens={r.tokens} each={each(r.type)} />
              {r.vehicleBroken && <Pill color="bg-red-100 text-red-700"><InlineIcon name="workshop" />Viatura na oficina</Pill>}
            </>} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** O que falta para despachar; null = pronto. Sem ninguém disponível, diz isso em vez de pedir uma escolha impossível. */
function whatIsMissing(config: CallConfig, vehicleId: string | null, chosen: number, vehicles: readonly FleetVehicle[], ready: number) {
  if (config.vehicles && !vehicleId) {
    return hasFreeCar(vehicles, config.officers) ? 'Escolha uma viatura.' : 'Nenhuma viatura disponível no pátio.';
  }
  if (chosen >= config.officers) return null;
  if (ready === 0) return 'Nenhum policial livre com energia.';
  if (ready < config.officers) return `Só há ${plural(ready, 'policial livre', 'policiais livres')} com energia. O chamado pede ${config.officers}.`;
  return `Escolha ${plural(config.officers, 'policial', 'policiais')}.`;
}

function CallDetail({ call, onBack, onClose }: { call: Call; onBack: () => void; onClose: () => void }) {
  const config = CALLS[call.type];
  const dispatchCall = useDispatchStore((s) => s.dispatchCall);
  const [vehicleId, setVehicle] = useState<string | null>(null);
  const [officerIds, setOfficers] = useState<readonly string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const vehicles = useFleetStore((s) => s.vehicles);
  useStaffStore((s) => s.members);
  const ready = availableStaff(config.energyCost).length;
  const teams = useTeams(call.type, config.energyCost, () => suggestTeams(call.type));
  const [manual, setManual] = useState(false);
  // Sem equipe pronta, a escolha manual mostra o que falta e como resolver.
  const picking = manual || teams.length === 0;
  const now = useNow(true);
  const missing = whatIsMissing(config, vehicleId, officerIds.length, vehicles, ready);
  const send = (vehicle: string | null, team: readonly string[]) => {
    const result = dispatchCall(call.id, vehicle, team);
    if (result.ok) onBack();
    else setError(result.reason);
  };
  const warning = error ?? missing;
  const { vehicles: cars, officers } = config;
  const risk = Math.round(teamRisk(officerIds, config.task) * 100);
  const plain = 'bg-slate-200 text-slate-800';
  const swap = (toManual: boolean) => { setManual(toManual); setError(null); };
  const footer = !picking ? (
    <>
      {error && <p className="m-0 mb-2 text-center text-xs font-semibold text-amber-700" role="status">{error}</p>}
      <div className="flex gap-2">
        <button className={`h-11 flex-1 text-sm font-bold ${BUTTON_LOOK.gray}`} onClick={onBack}>Voltar</button>
      </div>
    </>
  ) : (
    <>
      {/* Sempre ocupa a linha: sem ela, a lista andaria sob o dedo ao completar a equipe. */}
      <p className={`m-0 mb-2 text-center text-xs font-semibold ${warning ? 'text-amber-700' : 'text-green-700'}`} role="status">{warning ?? 'Tudo pronto.'}</p>
      <div className="flex gap-2">
        <button className={`h-11 flex-1 text-sm font-bold ${BUTTON_LOOK.gray}`} onClick={() => (teams.length > 0 ? swap(false) : onBack())}>Voltar</button>
        <button data-tutorial-id="call-send" className={`h-11 flex-1 text-sm font-extrabold ${BUTTON_LOOK.green}`}
          disabled={missing !== null} onClick={() => send(vehicleId, officerIds)}>DESPACHAR</button>
      </div>
    </>
  );
  return (
    <Modal sheet="tall" title={config.title} detail="" onClose={onClose} footer={footer}>
      <p className="m-0 text-left text-xs text-slate-600">{config.description}</p>
      <div className="mt-2 mb-2.5 flex flex-wrap gap-1.5">
        {/* As fichas são iguais em todas as equipes: ficam aqui, fora dos cartões. */}
        {!picking && <Gains reward={{}} tokens={callTokens(call.type)} each={officers > 1 ? '/policial' : ''} />}
        {picking && <>
          <Gains reward={dispatchReward(call.type, vehicleId, officerIds)} tokens={callTokens(call.type)} each={officers > 1 ? '/policial' : ''} />
          <Pill color={plain}><InlineIcon name="time" />{duration(callMinutes(call.type, vehicleId, officerIds))}</Pill>
        </>}
        {attendantTakes(call.type) ? <Pill color="bg-cyan-100 text-cyan-900"><InlineIcon name="room_radio" />Atendente assume em {countdown(call.endsAt, now)}</Pill>
          : <Pill color={call.endsAt - now < HURRY_MS ? 'bg-red-100 text-red-700' : plain}>Expira {countdown(call.endsAt, now)}</Pill>}
        {config.task === 'danger_call' ? <Pill color="bg-amber-200 text-amber-950"><InlineIcon name="warning" />Perigoso{risk > 0 && `: ferimento até ${risk}%`}</Pill> : <Pill color={plain}>Sem risco</Pill>}
        {cars > 0 && <Pill color={plain}>{plural(cars, 'viatura', 'viaturas')}</Pill>}
        {officers > 0 && <Pill color={plain}>{plural(officers, 'policial', 'policiais')}</Pill>}
      </div>
      {!picking && <>
        <TeamOptions teams={teams} task={config.task} action="DESPACHAR" tutorialId="call-send" onSend={send}
          riskOf={(t) => teamRisk(t.officerIds, config.task)}
          facts={(t) => <>
            <Gains reward={dispatchReward(call.type, t.vehicleId, t.officerIds)} tokens={0} each="" />
            <Pill color={plain}><InlineIcon name="time" />{duration(callMinutes(call.type, t.vehicleId, t.officerIds))}</Pill>
          </>} />
        <button className={`mt-3 mb-1 h-11 w-full text-sm font-bold ${BUTTON_LOOK.gray}`} onClick={() => swap(true)}>Montar equipe</button>
      </>}
      {picking && <TeamPicker task={config.task} needsVehicle={config.vehicles > 0} minSeats={config.officers} maxOfficers={config.officers} energy={config.energyCost}
        vehicleId={vehicleId} officerIds={officerIds} onChange={(v, o) => { setVehicle(v); setOfficers(o); setError(null); }} />}
    </Modal>
  );
}

/** Telefone: chamados à espera, equipes na rua e relatórios. Tocar em um chamado abre o despacho. */
export function CallDispatchModal({ onClose }: { onClose: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const calls = useDispatchStore((s) => s.calls);
  // Se expirar com o despacho aberto, volta para a lista.
  const call = calls.find((c) => c.id === picked && c.status === 'open');
  const toList = () => setPicked(null);
  if (call) return <CallDetail key={call.id} call={call} onBack={toList} onClose={onClose} />;
  const waiting = calls.filter((c) => c.status === 'open').length;
  return <Modal sheet="half" icon="item_phone" title="CHAMADOS" detail={waiting > 0 ? `${waiting}` : ''} onClose={onClose}><CallList onPick={setPicked} /></Modal>;
}
