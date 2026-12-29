// PROTOTYPE - NOT FOR PRODUCTION
import { useState, type ReactNode } from 'react';
import { WANTED, WANTED_RULES, WANTED_TIERS, type WantedConfig } from '../../config/wanted.ts';
import { capacityOf, hasFreeCar, useFleetStore } from '../../store/fleetStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { useStaffStore } from '../../store/staffStore.ts';
import { teamRisk } from '../../store/team.ts';
import { currentOdds, isRevealed, operationMinutes, trackedWanted, useWantedStore, wantedConfig, wantedReward, wantedStatus, type WantedStatus } from '../../store/wantedStore.ts';
import { suggestWantedTeams } from '../../systems/suggestTeams.ts';
import { BUTTON_LOOK } from './buttonLook.ts';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { decimal, plural } from './labels.ts';
import { Gains, Pill } from './Pills.tsx';
import { StartBar } from './StartBar.tsx';
import { scrollHere, TeamOptions, useTeams } from './TeamOptions.tsx';
import { TeamPicker } from './TeamPicker.tsx';
import { countdown, useNow } from './useNow.ts';

/** Ordem na lista: primeiro o que pede atenção. */
const ORDER: readonly WantedStatus[] = ['ready', 'in_operation', 'tracking', 'locked', 'captured'];
const LOOK: Record<WantedStatus, { label: string; badge: string }> = {
  ready: { label: 'Localizado', badge: 'bg-[#a1382c]' }, in_operation: { label: 'Em operação', badge: 'bg-[#2f6fb5]' },
  tracking: { label: 'Na fila', badge: 'bg-[#46505f]' }, locked: { label: 'Trancado', badge: 'bg-[#46505f]' }, captured: { label: 'Capturado', badge: 'bg-[#3d7a2a]' },
};
const percent = (n: number) => `${Math.round(n * 100)}%`;

/** Topo da ficha: retrato, vulgo, crime e recompensa. Trancado, só a silhueta. */
function Poster({ config, status, badge, children }: { config: WantedConfig; status: WantedStatus; badge: string; children?: ReactNode }) {
  const receptionLevel = useGameStore((s) => s.receptionLevel);
  const { id, tier, name, alias, crime, tokens } = config;
  const reward = wantedReward(config, receptionLevel);
  return (
    <div className="flex gap-2.5 text-left">
      <span aria-hidden className={`grid h-18 w-14 shrink-0 grid-rows-[1fr_auto] overflow-hidden rounded border-2 text-center ${status === 'ready' ? 'border-[#a1382c]' : 'border-[#8d99a8]'} bg-[#e4e9ef]`}>
        <GameIcon name={status === 'locked' ? 'person_empty' : `wanted_${id}`} className={`size-13 self-end justify-self-center ${status === 'captured' ? 'grayscale' : ''}`} />
        <span className={`text-[8px] leading-3 font-extrabold text-white ${LOOK[status].badge}`}>{status === 'captured' ? 'PRESO' : 'PROCURADO'}</span>
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-1.5">
          <strong className="min-w-0 text-sm leading-4.5">{alias}</strong>
          <span className={`shrink-0 rounded-[3px] px-1.5 text-[11px] leading-4.5 font-bold text-white ${LOOK[status].badge}`}>{badge}</span>
        </div>
        <span className="block text-[11px] leading-4 text-[#4a5768]">{name} · Tier {tier} · {WANTED_TIERS[tier].risk}</span>
        <span className="block text-xs leading-4">{crime}</span>
        {status !== 'captured' && (
          <span className="mt-1 flex flex-wrap gap-1 text-[10px] font-semibold">
            <Gains reward={{ money: reward.money, reputation: reward.reputation }} tokens={tokens} each="/policial" />
            {!!reward.wildcards && <Pill color="bg-amber-100 text-amber-900" label={plural(reward.wildcards, 'ficha coringa', 'fichas coringa')}><InlineIcon name="wildcard" />{reward.wildcards}</Pill>}
            {!!reward.gems && <Pill color="bg-cyan-100 text-cyan-800" label={plural(reward.gems, 'gema', 'gemas')}><InlineIcon name="gem" />{reward.gems}</Pill>}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}

const TIERS = [1, 2, 3] as const;

/** Quem ainda não tem pista: só interrogações, por tier. Em destaque, a que recebe a próxima pista. */
function Unknown({ list, target, reputation }: { list: readonly WantedConfig[]; target: WantedConfig | undefined; reputation: number }) {
  return TIERS.map((tier) => {
    const hidden = list.filter((w) => w.tier === tier);
    const { minReputation } = WANTED_TIERS[tier];
    const locked = reputation < minReputation;
    if (hidden.length === 0) return null;
    return (
      <section key={tier} className="mt-2 rounded border border-[#b9c4d0] bg-white p-2 text-left">
        <div className="flex items-baseline justify-between gap-2 text-xs leading-4">
          <strong>Tier {tier} · {plural(hidden.length, 'desconhecido', 'desconhecidos')}</strong>
          {locked && <span className="font-bold text-[#a1382c]"><InlineIcon name="lock" />Requer {minReputation} Rep ({reputation}/{minReputation})</span>}
        </div>
        <ul className="m-0 mt-1.5 grid list-none grid-cols-4 gap-2 p-0">
          {hidden.map((w) => {
            const hunting = w === target;
            return (
              <li key={w.id} data-tutorial-id={hunting ? 'wanted' : undefined} aria-label={hunting ? 'Procurado desconhecido, recebe a próxima pista' : 'Procurado desconhecido'}
                className={`grid h-16 grid-rows-[1fr_auto] overflow-hidden rounded border-2 text-center ${hunting ? 'border-[#2f6fb5] bg-[#e3eefa] text-[#1f4f86]' : 'border-[#8d99a8] bg-[#e4e9ef] text-[#4a5768]'}`}>
                <span aria-hidden className="self-center text-3xl leading-none font-extrabold">?</span>
                <span aria-hidden className={`text-[9px] leading-3.5 font-bold text-white ${hunting ? 'bg-[#2f6fb5]' : 'bg-[#46505f]'}`}>{hunting ? 'Próximo' : 'Sem pistas'}</span>
              </li>
            );
          })}
        </ul>
      </section>
    );
  });
}

/** Aba Procurados: uma ficha para cada criminoso com pista; os outros ficam em segredo. */
export function WantedList({ onStart }: { onStart: (id: string) => void }) {
  const records = useWantedStore((s) => s.records);
  const reputation = useGameStore((s) => s.reputation);
  const target = trackedWanted(records, reputation);
  const list = WANTED.filter((w) => isRevealed(records[w.id])).map((config) => ({ config, record: records[config.id], status: wantedStatus(config, records[config.id], reputation) }))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const now = useNow(list.some((w) => w.status === 'in_operation'));
  return (
    <>
      <p className="note">Patrulhas e casos resolvidos podem dar pistas. A primeira pista revela quem é o procurado.</p>
      <ul className="m-0 grid list-none gap-2 p-0">
        {list.map(({ config, record, status }) => {
          const { clues, minReputation } = WANTED_TIERS[config.tier];
          const hunting = config === target;
          return (
            <li key={config.id} data-tutorial-id={hunting || status === 'ready' ? 'wanted' : undefined} className={`rounded border bg-white p-2 ${status === 'ready' ? 'border-[#a1382c]' : 'border-[#b9c4d0]'}`}>
              <Poster config={config} status={status} badge={hunting ? 'Investigando' : LOOK[status].label}>
                {status === 'locked' && <span className="mt-1.5 block text-xs font-bold text-[#a1382c]">Requer {minReputation} Rep ({reputation}/{minReputation})</span>}
                {(status === 'tracking' || status === 'ready') && (
                  <span className="mt-1.5 flex items-center gap-2 text-[11px] font-bold whitespace-nowrap tabular-nums">
                    <progress className="min-w-0 flex-1" max={clues} value={record.clues} aria-label={`Pistas de ${config.alias}`} />{record.clues}/{clues} pistas
                  </span>
                )}
                {status === 'in_operation' && <span className="mt-1.5 block text-xs font-bold text-[#1f4f86]">Equipe em campo. Termina em {countdown(record.running!.endsAt, now)}.</span>}
                {status !== 'in_operation' && record.report && <span className="mt-1 block text-[11px] leading-4 text-[#4a5768]">{record.report}</span>}
              </Poster>
              {status === 'ready' && <button className="upgrade mt-2" onClick={() => onStart(config.id)} aria-label={`Iniciar Operação: ${config.alias}`}>Iniciar Operação</button>}
            </li>
          );
        })}
      </ul>
      <Unknown list={WANTED.filter((w) => !isRevealed(records[w.id]))} target={target} reputation={reputation} />
    </>
  );
}

/** Montagem da captura. A chance fica presa no pé da janela e muda a cada escolha. */
export function WantedOperation({ id, onSent }: { id: string; onSent: () => void }) {
  // Salas, equipe e frota mudam a chance.
  useMapStore((s) => s.zones);
  useStaffStore((s) => s.members);
  const vehicles = useFleetStore((s) => s.vehicles);
  const startOperation = useWantedStore((s) => s.startOperation);
  const [vehicleId, setVehicle] = useState<string | null>(null);
  const [officerIds, setOfficers] = useState<readonly string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const config = wantedConfig(id);
  const teams = useTeams(id, WANTED_RULES.energyCost, () => suggestWantedTeams(config));
  // Sem equipe pronta, a escolha manual mostra o que falta e como resolver.
  const picking = manual || teams.length === 0;
  const swap = (toManual: boolean) => { setManual(toManual); setError(null); };
  const { officers: { min, max }, advice, injuryChance } = WANTED_TIERS[config.tier];
  const { vehicle, odds } = currentOdds(config, vehicleId, officerIds);
  const chance = Math.round(odds.chance * 100);
  const usable = hasFreeCar(vehicles, min);
  const missing = !vehicle ? (usable ? 'Escolha uma viatura.' : `Nenhuma viatura com ${plural(min, 'lugar', 'lugares')} no pátio.`)
    : officerIds.length < min ? `Escolha pelo menos ${plural(min, 'policial', 'policiais')}.` : null;
  const parts = [
    `Força ${decimal(Math.round(odds.strength * 10) / 10)} de ${config.difficulty}`, odds.vehicle > 0 && `Viatura +${percent(odds.vehicle)}`,
    odds.armory > 0 && `Arsenal +${percent(odds.armory)}`, odds.passives > 0 && `Habilidades +${percent(odds.passives)}`,
  ].filter(Boolean).join(' · ');
  const riskOf = (team: readonly string[], success: number) => teamRisk(team, 'operation', config.tier, { success, injury: injuryChance });
  const send = (car: string | null, team: readonly string[]) => {
    const result = startOperation(id, car!, team);
    if (result.ok) onSent();
    else setError(result.reason);
  };
  const warning = error ?? missing;
  return (
    <>
      <section className="pane pt-2.5"><Poster config={config} status="ready" badge={LOOK.ready.label} /></section>
      <section className="pane">
        <h3>Equipe de captura <span>{min} a {max} policiais</span></h3>
        {advice && <p className="note">{advice}</p>}
        {!picking && <TeamOptions teams={teams} task="operation" action="INICIAR" onSend={send}
          riskOf={(t) => riskOf(t.officerIds, currentOdds(config, t.vehicleId, t.officerIds).odds.chance)}
          facts={(t) => {
            const { vehicle: car, odds: { chance: success } } = currentOdds(config, t.vehicleId, t.officerIds);
            return <>
              <Pill color="bg-green-100 text-green-800">Chance {percent(success)}</Pill>
              <Pill color="bg-slate-200 text-slate-800"><InlineIcon name="time" />{countdown(operationMinutes(config, car, t.officerIds) * 60_000, 0)} min</Pill>
            </>;
          }} />}
        {!picking && error && <p className="m-0 mt-2 text-center text-xs font-semibold text-[#8f4a00]" role="status">{error}</p>}
        {picking && teams.length > 0 && <button ref={scrollHere} className={`mb-2 h-11 w-full text-sm font-bold ${BUTTON_LOOK.gray}`} onClick={() => swap(false)}>Ver equipes prontas</button>}
        {picking && <TeamPicker task="operation" usesStrength needsVehicle minSeats={Math.max(min, officerIds.length)} maxOfficers={vehicle ? Math.min(max, capacityOf(vehicle)) : max} energy={WANTED_RULES.energyCost}
          vehicleId={vehicleId} officerIds={officerIds} onChange={(v, o) => { setVehicle(v); setOfficers(o); setError(null); }} />}
      </section>
      {!picking && <button className={`mt-3 mb-1 h-11 w-full text-sm font-bold ${BUTTON_LOOK.gray}`} onClick={() => swap(true)}>Montar equipe</button>}
      {picking && <StartBar label="Iniciar Operação" disabled={missing !== null} onStart={() => send(vehicleId, officerIds)} info={<>
            <span className="flex items-baseline justify-between gap-1"><span>Chance <b className="text-base tabular-nums" role="status">{chance}%</b></span>
              <span><InlineIcon name="time" /><b className="tabular-nums">{countdown(operationMinutes(config, vehicle, officerIds) * 60_000, 0)}</b></span></span>
            <progress max={100} value={chance} aria-label="Chance de sucesso" />
        </>}>
        <p className="m-0! mt-1! text-left! text-[11px] leading-4 text-[#4a5768]">{parts}</p>
        <p className={`m-0! text-left! text-[11px] leading-4 ${warning ? 'font-bold text-[#8f4a00]' : 'text-[#4a5768]'}`} role="status">
          {warning ?? <><InlineIcon name="bandage" />Ferimento: até {percent(riskOf(officerIds, odds.chance))} por policial.</>}
        </p>
      </StartBar>}
    </>
  );
}
