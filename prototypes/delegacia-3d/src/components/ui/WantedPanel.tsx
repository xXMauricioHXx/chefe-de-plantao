// PROTOTYPE - NOT FOR PRODUCTION
import { useState, type ReactNode } from 'react';
import { CHAPTERS, CHAPTER_IDS, type Chapter } from '../../config/chapters.ts';
import { WANTED, WANTED_RULES, WANTED_TIERS, type WantedConfig, type WantedRole } from '../../config/wanted.ts';
import { capacityOf, hasFreeCar, useFleetStore } from '../../store/fleetStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { equipmentValue, useMapStore } from '../../store/mapStore.ts';
import { useStaffStore } from '../../store/staffStore.ts';
import { teamRisk } from '../../store/team.ts';
import { currentOdds, currentWanted, isRevealed, needsClues, operationMinutes, stageOf, useWantedStore, wantedConfig, wantedReward, wantedStatus, type WantedStatus } from '../../store/wantedStore.ts';
import { finishOperationWithGems } from '../../systems/speedUp.ts';
import { suggestWantedTeams } from '../../systems/suggestTeams.ts';
import { BUTTON_LOOK } from './buttonLook.ts';
import { FinishNow } from './FinishNow.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { decimal, plural } from './labels.ts';
import { Gains, Pill } from './Pills.tsx';
import { StartBar } from './StartBar.tsx';
import { scrollHere, TeamOptions, useTeams } from './TeamOptions.tsx';
import { TeamPicker } from './TeamPicker.tsx';
import { countdown, useNow } from './useNow.ts';

const LOOK: Record<WantedStatus, { label: string; badge: string }> = {
  ready: { label: 'Localizado', badge: 'bg-[#a1382c]' }, in_operation: { label: 'Em operação', badge: 'bg-[#2f6fb5]' },
  tracking: { label: 'Investigando', badge: 'bg-[#2f6fb5]' }, locked: { label: 'Trancado', badge: 'bg-[#46505f]' }, captured: { label: 'Capturado', badge: 'bg-[#3d7a2a]' },
};
const ROLE: Record<WantedRole, string> = { runner: 'Comparsa', lieutenant: 'Braço direito', boss: 'Chefão' };
const percent = (n: number) => `${Math.round(n * 100)}%`;

/** Topo da ficha: retrato, vulgo, crime e recompensa. */
function Poster({ config, status, children }: { config: WantedConfig; status: WantedStatus; children?: ReactNode }) {
  // O prêmio acompanha a renda, que muda com a Recepção e o Fichamento.
  useGameStore();
  const { id, tier, role, name, alias, crime, tokens } = config;
  const reward = wantedReward(config);
  return (
    <div className="flex gap-2.5 text-left">
      <span aria-hidden className={`grid h-18 w-14 shrink-0 grid-rows-[1fr_auto] overflow-hidden rounded border-2 text-center ${status === 'ready' ? 'border-[#a1382c]' : 'border-[#8d99a8]'} bg-[#e4e9ef]`}>
        <GameIcon name={`wanted_${id}`} className={`size-13 self-end justify-self-center ${status === 'captured' ? 'grayscale' : ''}`} />
        <span className={`text-[8px] leading-3 font-extrabold text-white ${LOOK[status].badge}`}>{status === 'captured' ? 'PRESO' : 'PROCURADO'}</span>
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-1.5">
          <strong className="min-w-0 text-sm leading-4.5">{alias}</strong>
          <span className={`shrink-0 rounded-[3px] px-1.5 text-[11px] leading-4.5 font-bold text-white ${LOOK[status].badge}`}>{LOOK[status].label}</span>
        </div>
        <span className="block text-[11px] leading-4 text-[#4a5768]">{name} · {ROLE[role]} · {WANTED_TIERS[tier].risk}</span>
        <span className="block text-xs leading-4">{crime}</span>
        {status !== 'captured' && (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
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

/** Partes da captura do chefão. As que faltam ficam em segredo, menos a próxima. */
function Stages({ config, done }: { config: WantedConfig; done: number }) {
  if (config.stages.length < 2) return null;
  return (
    <ol className="m-0 mt-1.5 grid list-none gap-0.5 p-0 text-[11px] leading-4">
      {config.stages.map((stage, i) => (
        <li key={stage.objective} className={i === done ? 'font-bold' : 'text-[#4a5768]'}>
          <span aria-hidden>{i < done ? '✓' : `${i + 1}.`}</span> {i <= done ? stage.objective : '???'}{i < done && <span className="sr-only"> concluída</span>}
        </li>
      ))}
    </ol>
  );
}

const Clues = ({ found, needed, name }: { found: number; needed: number; name: string }) => (
  <span className="mt-1.5 flex items-center gap-2 text-[11px] font-bold whitespace-nowrap tabular-nums">
    <progress className="min-w-0 flex-1" max={needed} value={found} aria-label={`Pistas de ${name}`} />{found}/{needed} pistas
  </span>
);

/** Ficha aberta de um membro da quadrilha. */
function Dossier({ config, onStart }: { config: WantedConfig; onStart: (id: string) => void }) {
  const records = useWantedStore((s) => s.records);
  const record = records[config.id];
  const status = wantedStatus(config, records);
  const now = useNow(status === 'in_operation');
  const active = status === 'tracking' || status === 'ready';
  if (!isRevealed(config, records)) {
    return (
      <div data-tutorial-id="wanted" className="mt-2 border-t border-[#cbd4de] pt-2 text-xs leading-4">
        <strong className="block text-sm">Suspeito desconhecido</strong>
        A primeira pista revela quem é.
        <Clues found={0} needed={config.clues} name="suspeito desconhecido" />
      </div>
    );
  }
  return (
    <div data-tutorial-id={active ? 'wanted' : undefined} className="mt-2 border-t border-[#cbd4de] pt-2">
      <Poster config={config} status={status}>
        {status !== 'captured' && <Stages config={config} done={record.stage} />}
        {active && <Clues found={record.clues} needed={config.clues} name={config.alias} />}
        {status === 'in_operation' && <span className="mt-1.5 block text-xs font-bold text-[#1f4f86]">Equipe em campo. Termina em {countdown(record.running!.endsAt, now)}.</span>}
        {status === 'captured' && <span className="mt-1 block text-xs leading-4 italic">“{config.testimony}”</span>}
        {status !== 'in_operation' && record.report && <span className="mt-1 block text-[11px] leading-4 text-[#4a5768]">{record.report}</span>}
      </Poster>
      {status === 'in_operation' && <>
        <FinishNow className="mt-2" endsAt={record.running!.endsAt} now={now} what={`operação contra ${config.alias}`} onFinish={() => finishOperationWithGems(config.id)} />
        {stageOf(config, records).difficulty !== null && <span className="mt-1 block text-center text-[11px] leading-4 text-[#4a5768]">Se a equipe falhar, as gemas voltam.</span>}
      </>}
      {status === 'ready' && <button className="upgrade mt-2" onClick={() => onStart(config.id)} aria-label={`Montar operação: ${config.alias}`}>Montar Operação</button>}
    </div>
  );
}

/** Uma quadrilha no mural: os três retratos em fila e a ficha de quem está em destaque. Um toque em um preso mostra a ficha dele. */
function Gang({ chapter, target, onStart }: { chapter: Chapter; target: WantedConfig | undefined; onStart: (id: string) => void }) {
  const records = useWantedStore((s) => s.records);
  const [picked, setPicked] = useState<string | null>(null);
  const { gang, intro, fallen } = CHAPTERS[chapter];
  const members = WANTED.filter((w) => w.chapter === chapter);
  const down = members.every((w) => records[w.id].capturedAt !== null);
  const active = target?.chapter === chapter;
  // Em campo, a ficha aparece sempre: em um save antigo, pode não ser a do alvo da vez.
  const open = members.find((w) => w.id === picked) ?? members.find((w) => records[w.id].running) ?? (active ? target : undefined);
  const [label, color] = down ? ['Derrubada', 'bg-[#3d7a2a]'] : active ? ['Investigando', 'bg-[#2f6fb5]'] : ['Trancada', 'bg-[#46505f]'];
  return (
    <section className={`rounded border bg-white p-2 text-left ${active ? 'border-[#2f6fb5]' : 'border-[#b9c4d0]'}`}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="m-0 text-sm leading-5 font-bold">{chapter}. {gang}</h4>
        <span className={`shrink-0 rounded-[3px] px-1.5 text-[11px] leading-4.5 font-bold text-white ${color}`}>{!down && !active && <InlineIcon name="lock" />}{label}</span>
      </div>
      {(down || active) && <p className="m-0! mt-0.5! text-left! text-xs leading-4 text-[#4a5768]">{down ? fallen : intro}</p>}
      <ul className="m-0 mt-2 grid list-none grid-cols-3 gap-2 p-0">
        {members.map((w) => {
          const status = wantedStatus(w, records);
          const known = isRevealed(w, records);
          const hunting = w === target;
          const caught = status === 'captured';
          const who = known ? w.alias : '???';
          return (
            <li key={w.id}>
              <button disabled={!caught && !hunting && status !== 'in_operation'} aria-pressed={w === open} onClick={() => setPicked(w.id === picked ? null : w.id)} aria-label={`${ROLE[w.role]}: ${known ? `${w.alias}, ${LOOK[status].label.toLowerCase()}` : 'desconhecido'}`}
                className={`grid w-full grid-rows-[auto_56px_auto] overflow-hidden rounded border-2 p-0 text-center font-bold text-[#22303f] opacity-100! ${w === open ? 'border-[#1f3d63]' : hunting ? 'border-[#2f6fb5]' : 'border-[#8d99a8]'} ${hunting ? 'bg-[#e3eefa]' : 'bg-[#e4e9ef]'}`}>
                <span className={`text-[10px] leading-4 text-white ${caught ? 'bg-[#3d7a2a]' : hunting ? 'bg-[#2f6fb5]' : 'bg-[#46505f]'}`}>{caught ? 'PRESO' : ROLE[w.role]}</span>
                {known ? <GameIcon name={`wanted_${w.id}`} className={`size-13 self-end justify-self-center ${caught ? 'grayscale' : ''}`} />
                  : <span aria-hidden className="self-center text-3xl leading-none font-extrabold text-[#4a5768]">?</span>}
                <span className="truncate border-t border-[#b9c4d0] bg-white px-0.5 text-[10px] leading-4">{who}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open && <Dossier config={open} onStart={onStart} />}
    </section>
  );
}

/** Aba Procurados: o mural das quadrilhas. A da vez vem primeiro; as derrubadas vão para o fim. */
export function WantedList({ onStart }: { onStart: (id: string) => void }) {
  const wanted = useWantedStore();
  const target = currentWanted(wanted.records);
  const down = (chapter: Chapter) => WANTED.every((w) => w.chapter !== chapter || wanted.records[w.id].capturedAt !== null);
  const order = [...CHAPTER_IDS.filter((c) => !down(c)), ...CHAPTER_IDS.filter(down)];
  return (
    <>
      <p className="note">Casos e patrulhas dão pistas. Cada preso entrega o próximo, até o chefão.</p>
      {needsClues(wanted) && wanted.spareClues > 0 && (
        <p className="m-0! mb-2! rounded bg-white px-2 py-1.5 text-xs! leading-4 font-bold text-[#22303f]">
          <InlineIcon name="clue" />Pistas guardadas: {wanted.spareClues}
        </p>
      )}
      <div className="grid gap-2">{order.map((c) => <Gang key={c} chapter={c} target={target} onStart={onStart} />)}</div>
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
  const stageIndex = useWantedStore((s) => s.records[id].stage);
  const stage = stageOf(config, useWantedStore.getState().records);
  const safe = stage.difficulty === null;
  const teams = useTeams(`${id}:${stageIndex}`, WANTED_RULES.energyCost, () => suggestWantedTeams(config));
  // Sem equipe pronta, a escolha manual mostra o que falta e como resolver.
  const picking = manual || teams.length === 0;
  const swap = (toManual: boolean) => { setManual(toManual); setError(null); };
  const { officers: { min, max }, advice, injuryChance } = WANTED_TIERS[config.tier];
  const { vehicle, odds } = currentOdds(config, vehicleId, officerIds);
  const chance = Math.round(odds.chance * 100);
  const usable = hasFreeCar(vehicles, min);
  const missing = !vehicle ? (usable ? 'Escolha uma viatura.' : `Nenhuma viatura com ${plural(min, 'lugar', 'lugares')} no pátio.`)
    : officerIds.length < min ? `Escolha pelo menos ${plural(min, 'policial', 'policiais')}.` : null;
  const parts = safe ? 'Investigação: a equipe não falha nem se fere.' : [
    `Força ${decimal(Math.round(odds.strength * 10) / 10)} de ${stage.difficulty}`, odds.vehicle > 0 && `Viatura +${percent(odds.vehicle)}`,
    odds.armory > 0 && `Arsenal +${percent(odds.armory)}`, odds.passives > 0 && `Habilidades +${percent(odds.passives)}`,
  ].filter(Boolean).join(' · ');
  const riskOf = (team: readonly string[], success: number) => (safe ? 0 : teamRisk(team, stage.kind, config.tier, { success, injury: injuryChance }));
  const send = (car: string | null, team: readonly string[]) => {
    const result = startOperation(id, car!, team);
    if (result.ok) onSent();
    else setError(result.reason);
  };
  const warning = error ?? missing;
  return (
    <>
      <section className="pane pt-2.5"><Poster config={config} status="ready"><Stages config={config} done={stageIndex} /></Poster></section>
      <section className="pane">
        <h3>{config.stages.length > 1 ? `Etapa ${stageIndex + 1} de ${config.stages.length}` : 'Equipe de captura'} <span>{min} a {max} policiais</span></h3>
        {config.stages.length > 1 && <strong className="mb-1.5 block text-[15px] leading-5">{stage.objective}</strong>}
        {safe ? <p className="note">Investigação: a equipe não falha nem se fere.</p> : <p className="note">Se falhar, {config.alias} foge e a busca pede {equipmentValue('spotlight', 0) > 0 ? 'até mais' : 'mais'} {plural(stage.failClues, 'pista', 'pistas')}. {advice}</p>}
        {!picking && <TeamOptions teams={teams} task={stage.kind} action="INICIAR" onSend={send}
          riskOf={(t) => riskOf(t.officerIds, currentOdds(config, t.vehicleId, t.officerIds).odds.chance)}
          facts={(t) => {
            const { vehicle: car, odds: { chance: success } } = currentOdds(config, t.vehicleId, t.officerIds);
            return <>
              {!safe && <Pill color="bg-green-100 text-green-800">Chance {percent(success)}</Pill>}
              <Pill color="bg-slate-200 text-slate-800"><InlineIcon name="time" />{countdown(operationMinutes(config, stage, car, t.officerIds) * 60_000, 0)} min</Pill>
            </>;
          }} />}
        {!picking && error && <p className="m-0 mt-2 text-center text-xs font-semibold text-[#8f4a00]" role="status">{error}</p>}
        {picking && teams.length > 0 && <button ref={scrollHere} className={`mb-2 h-11 w-full text-sm font-bold ${BUTTON_LOOK.gray}`} onClick={() => swap(false)}>Ver equipes prontas</button>}
        {picking && <TeamPicker task={stage.kind} needsVehicle minSeats={Math.max(min, officerIds.length)} maxOfficers={vehicle ? Math.min(max, capacityOf(vehicle)) : max} energy={WANTED_RULES.energyCost}
          vehicleId={vehicleId} officerIds={officerIds} onChange={(v, o) => { setVehicle(v); setOfficers(o); setError(null); }} />}
      </section>
      {!picking && <button className={`mt-3 mb-1 h-11 w-full text-sm font-bold ${BUTTON_LOOK.gray}`} onClick={() => swap(true)}>Montar equipe</button>}
      {picking && <StartBar label="Iniciar Operação" disabled={missing !== null} onStart={() => send(vehicleId, officerIds)} info={<>
            <span className="flex items-baseline justify-between gap-1"><span>Chance <b className="text-base tabular-nums" role="status">{chance}%</b></span>
              <span><InlineIcon name="time" /><b className="tabular-nums">{countdown(operationMinutes(config, stage, vehicle, officerIds) * 60_000, 0)}</b></span></span>
            <progress max={100} value={chance} aria-label="Chance de sucesso" />
        </>}>
        <p className="m-0! mt-1! text-left! text-[11px] leading-4 text-[#4a5768]">{parts}</p>
        <p className={`m-0! text-left! text-[11px] leading-4 ${warning ? 'font-bold text-[#8f4a00]' : 'text-[#4a5768]'}`} role="status">
          {warning ?? (safe ? null : <><InlineIcon name="bandage" />Ferimento: até {percent(riskOf(officerIds, odds.chance))} por policial.</>)}
        </p>
      </StartBar>}
    </>
  );
}
