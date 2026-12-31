// PROTOTYPE - NOT FOR PRODUCTION
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { chiefLevel } from '../../config/economy.ts';
import { CHAPTERS, type Chapter } from '../../config/chapters.ts';
import { APPROACHES, CASE_RULES, CASE_TIERS, lockedTiers, type Approach } from '../../config/cases.ts';
import { TASKS } from '../../config/taskFit.ts';
import {
  activeCases, asksApproach, caseOf, closedCases, computerView, newCases, openCases, stepBlock, stepMinutes, stepRisk, successChance, useCaseStore,
  type CaseRecord, type ComputerView,
} from '../../store/caseStore.ts';
import { useDispatchStore } from '../../store/dispatchStore.ts';
import { useFleetStore } from '../../store/fleetStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { hasRoom, useMapStore } from '../../store/mapStore.ts';
import { useStaffStore } from '../../store/staffStore.ts';
import { readyWanted, useWantedStore, wantedConfig } from '../../store/wantedStore.ts';
import { finishStepWithGems } from '../../systems/speedUp.ts';
import { suggestStepTeams } from '../../systems/suggestTeams.ts';
import { BUTTON_LOOK } from './buttonLook.ts';
import { CaseDecision, CaseSummary } from './CaseDecision.tsx';
import { FinishNow } from './FinishNow.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { CASE_STATUS, CLUE_KIND, dollars, RISK } from './labels.ts';
import { LeadSlot } from './LeadSlot.tsx';
import { Modal } from './Modal.tsx';
import { Pill } from './Pills.tsx';
import { StartBar } from './StartBar.tsx';
import { scrollHere, TeamOptions, useTeams } from './TeamOptions.tsx';
import { TeamPicker } from './TeamPicker.tsx';
import { VehicleHelp } from './VehicleHelp.tsx';
import { WantedList, WantedOperation } from './WantedPanel.tsx';
import { useTutorialStep } from './useTutorialTriggers.ts';
import { usePending } from './usePending.ts';
import { countdown, useNow } from './useNow.ts';

const TABS = {
  new: { label: 'Novos', filter: newCases, empty: 'Nenhum caso novo aguardando decisão.' },
  active: { label: 'Ativos', filter: activeCases, empty: 'Nenhum caso em andamento. Aceite um caso novo para começar.' },
  history: { label: 'Histórico', filter: closedCases, empty: 'Nenhum caso encerrado ainda.' },
} as const;
type CaseTab = keyof typeof TABS;
type Tab = CaseTab | 'wanted';
const TAB_IDS = Object.keys(TABS) as CaseTab[];
/** Ordem das abas na tela. */
const ORDER: readonly Tab[] = ['new', 'active', 'wanted', 'history'];

/** Situação do caso. Ativo sem equipe em campo não é "em andamento": está parado até o jogador agir. */
function Badge({ record }: { record: CaseRecord }) {
  const waiting = activeCases([record]).length > 0 && !record.running;
  return waiting ? <span className="badge stuck">Parado</span> : <span className={`badge ${record.status}`}>{CASE_STATUS[record.status]}</span>;
}

/** Cartão da lista: o que o caso espera, ou quando a equipe volta. O cartão inteiro abre o caso; o botão desenhado diz o que fazer lá. */
function CaseRow({ record, onPick }: { record: CaseRecord; onPick: () => void }) {
  const now = useNow(record.running !== null);
  const waiting = activeCases([record]).length > 0 && !record.running;
  const block = waiting ? stepBlock(record) : null;
  const ready = waiting && !block;
  const { title, type } = caseOf(record);
  return (
    <li>
      <button className="case" onClick={onPick}>
        <span className="flex items-start gap-2">
          {waiting ? <span className={`ask flex-none ${block ? 'stuck' : ''}`} aria-hidden>?</span> : <GameIcon name="folder" className="size-5" />}
          <span className="min-w-0 flex-1">
            <b className="block text-[13px] leading-4">{title}</b>
            <span className="block text-[11px] text-[#4a5768]">{type}</span>
          </span>
          {!ready && <Badge record={record} />}
        </span>
        {record.running && <small className="text-[#4a5768]">Equipe em ação. Termina em {countdown(record.running.endsAt, now)}.</small>}
        {block && <small className="font-semibold text-[#8f4a00]">{block}.</small>}
        {ready && <span className="cta">{asksApproach(record) && !record.approach ? 'Decidir como agir' : 'Escolher equipe'}</span>}
      </button>
    </li>
  );
}

/** Risco de ferimento, em %, que fica em destaque. */
const RISKY = 15;

/** Escolha da equipe da etapa atual. O botão de iniciar vai para `bar`, no pé da tela, sempre à vista. */
function StepStart({ record, blockedBy, bar }: { record: CaseRecord; blockedBy: string | null; bar: HTMLElement | null }) {
  const { steps, tier } = caseOf(record);
  const step = steps[record.step];
  const startStep = useCaseStore((s) => s.startStep);
  const [vehicleId, setVehicle] = useState<string | null>(null);
  const [officerIds, setOfficers] = useState<readonly string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const teams = useTeams(step.id, CASE_RULES.energyCost, () => suggestStepTeams(step, tier));

  const missing = blockedBy ? `${blockedBy}.` : step.needsVehicle && !vehicleId ? 'Escolha uma viatura' : officerIds.length < step.officers ? 'Selecione a equipe' : null;
  const chance = Math.round(successChance(step, tier, officerIds, vehicleId) * 100);
  const risk = Math.round(stepRisk(step, tier, officerIds, vehicleId) * 100);
  const start = (vehicle: string | null, team: readonly string[]) => {
    const result = startStep(record.id, team, vehicle);
    if (!result.ok) setError(result.reason);
  };
  const ready = !missing && !error;
  const swap = (toManual: boolean) => { setManual(toManual); setError(null); };
  if (!blockedBy && !manual && teams.length > 0) {
    return (
      <>
        <TeamOptions teams={teams} task={step.kind} action="INICIAR" tutorialId="step-start" onSend={start}
          riskOf={(t) => stepRisk(step, tier, t.officerIds, t.vehicleId)}
          facts={(t) => <>
            {step.difficulty !== undefined && <Pill color="bg-green-100 text-green-800">Chance {Math.round(successChance(step, tier, t.officerIds, t.vehicleId) * 100)}%</Pill>}
            <Pill color="bg-slate-200 text-slate-800"><InlineIcon name="time" />{countdown(stepMinutes(step, t.officerIds, t.vehicleId) * 60_000, 0)} min</Pill>
          </>} />
        {error && <p className="m-0 mt-2 text-center text-xs font-semibold text-[#8f4a00]" role="status">{error}</p>}
        {/* No fim da ficha e sem prender: é a saída para quem quer escolher a dedo, não o próximo passo. */}
        {bar && createPortal(<button className={`mt-3 mb-1 h-11 w-full text-sm font-bold ${BUTTON_LOOK.gray}`} onClick={() => swap(true)}>Montar equipe</button>, bar)}
      </>
    );
  }
  return (
    <>
      {manual && !blockedBy && teams.length > 0 && <button ref={scrollHere} className={`mb-2 h-11 w-full text-sm font-bold ${BUTTON_LOOK.gray}`} onClick={() => swap(false)}>Ver equipes prontas</button>}
      {!blockedBy ? (
        <TeamPicker task={step.kind} needsVehicle={!!step.needsVehicle} minSeats={step.officers} maxOfficers={step.officers} energy={CASE_RULES.energyCost}
          vehicleId={vehicleId} officerIds={officerIds} onChange={(v, o) => { setVehicle(v); setOfficers(o); setError(null); }} />
      ) : step.needsVehicle && (!step.requiredRoom || hasRoom(step.requiredRoom)) && <VehicleHelp minSeats={step.officers} />}
      {bar && createPortal(
        <StartBar label={`Iniciar Etapa ${record.step + 1}`} tutorialId="step-start" disabled={missing !== null} onStart={() => start(vehicleId, officerIds)} info={<>
          <strong className="block text-[13px] leading-[18px] tabular-nums">
            {ready ? <>Chance {chance}% <span className="whitespace-nowrap"><InlineIcon name="time" label="Tempo" />{countdown(stepMinutes(step, officerIds, vehicleId) * 60_000, 0)}</span></>
              : blockedBy ? 'Etapa parada' : `Policiais: ${officerIds.length}/${step.officers}`}
          </strong>
          <span role="status" className={`block leading-4 ${error || blockedBy ? 'font-semibold text-[#8f4a00]' : ready && risk >= RISKY ? 'font-bold text-[#a1382c]' : 'text-[#4a5768]'}`}>
            {error ?? missing ?? (risk > 0 ? `Ferimento: até ${risk}% por policial` : 'Equipe pronta')}
          </span>
        </>} />, bar)}
    </>
  );
}

const APPROACH_LOOK: Record<Approach, { icon: 'shield' | 'bolt'; edge: string }> = {
  calm: { icon: 'shield', edge: 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' },
  bold: { icon: 'bolt', edge: 'border-amber-600 bg-amber-50 ring-1 ring-amber-600' },
};
const APPROACH_IDS = Object.keys(APPROACHES) as Approach[];

/** Como agir na última etapa: mais chance ou mais dinheiro. Dá para trocar até a equipe sair. */
function ApproachChoice({ record }: { record: CaseRecord }) {
  const chooseApproach = useCaseStore((s) => s.chooseApproach);
  return (
    <div className="mb-3">
      <h4 className="m-0 mb-1.5 text-[13px] font-bold">Como agir?</h4>
      <div className="grid grid-cols-2 gap-2">
        {APPROACH_IDS.map((id) => {
          const { name, chance } = APPROACHES[id];
          const { icon, edge } = APPROACH_LOOK[id];
          return (
            <button key={id} aria-pressed={record.approach === id} onClick={() => chooseApproach(record.id, id)}
              className={`grid content-start gap-1 rounded-xl border p-2 text-left text-slate-900 shadow-sm active:translate-y-0.5 ${record.approach === id ? edge : 'border-slate-300 bg-white'}`}>
              <strong className="flex items-center gap-1.5 text-[13px] leading-5"><GameIcon name={icon} className="size-5" />{name}</strong>
              <span className="flex flex-wrap gap-1.5">
                <Pill color={chance > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>{chance > 0 ? '+' : '−'}{Math.abs(chance * 100)}% chance</Pill>
                <Pill color="bg-slate-200 text-slate-800" label={`Paga ${dollars(caseOf({ ...record, approach: id }).reward.money)}`}>{dollars(caseOf({ ...record, approach: id }).reward.money)}</Pill>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Etapas do caso em linha. Mostra só o tipo de cada uma: o objetivo das próximas adiantaria o que ainda não foi descoberto. */
function StepLine({ record }: { record: CaseRecord }) {
  const { steps } = caseOf(record);
  if (steps.length < 2) return null;
  return (
    <ol className="m-0 mb-2 flex list-none items-center gap-1.5 p-0 text-[11px] leading-4">
      {steps.map((s, i) => {
        const done = i < record.step;
        const current = i === record.step;
        return (
          <li key={s.id} aria-current={current ? 'step' : undefined} className={`flex items-center gap-1 whitespace-nowrap ${i > 0 ? 'flex-1' : ''} ${current ? 'font-bold' : 'text-[#4a5768]'}`}>
            {i > 0 && <span className={`mr-0.5 h-0.5 min-w-1.5 flex-1 rounded-full ${i <= record.step ? 'bg-[#1f3d63]' : 'bg-[#cbd4de]'}`} />}
            <span aria-hidden className={`grid size-3 shrink-0 place-items-center rounded-full border-[1.5px] text-[8px] leading-none text-white ${done || current ? 'border-[#1f3d63] bg-[#1f3d63]' : 'border-[#8d99a8]'}`}>{done && '✓'}</span>
            {TASKS[s.kind].name}{done && <span className="sr-only"> concluída</span>}
          </li>
        );
      })}
    </ol>
  );
}

function CurrentStep({ record, step, bar }: { record: CaseRecord; step: NonNullable<ComputerView['step']>; bar: HTMLElement | null }) {
  const now = useNow(step.endsAt !== null);
  const decides = !step.blockedBy && asksApproach(record);
  const { steps } = caseOf(record);
  const hook = record.step > 0 ? steps[record.step - 1].hook : undefined;
  return (
    <section className="pane">
      <h3>Etapa {step.number} de {step.count}</h3>
      <StepLine record={record} />
      {hook && <p className="m-0! mb-2! rounded border-l-4 border-[#e0a100] bg-[#fff6db] px-2 py-1.5 text-left! text-[13px]! leading-[18px] text-[#3a2c00]"><b className="block text-[11px] leading-4">Novidade na investigação</b>{hook}</p>}
      <strong className="block text-[15px] leading-5">{step.objective}</strong>
      <p className="note">Risco {RISK[step.risk]}.</p>
      {step.endsAt !== null
        ? (
          <div className="mt-2 grid gap-2 rounded bg-[#22344f] p-2.5 text-center text-white">
            <span className="text-[13px] leading-5">{step.number < step.count ? 'A etapa termina em' : 'A última etapa termina em'} <b className="text-lg tabular-nums">{countdown(step.endsAt, now)}</b></span>
            <FinishNow endsAt={step.endsAt} now={now} what={step.objective} onFinish={() => finishStepWithGems(record.id)} />
            {step.risk !== 'low' && <span className="text-[11px] leading-4">Se a equipe falhar, as gemas voltam.</span>}
          </div>
        )
        : (
          <>
            <ul className="checks">
              {step.requirements.map((q) => <li key={q.text} className={q.ok ? 'ok' : ''}><span aria-label={q.ok ? 'Cumprido' : 'Falta'}>{q.ok ? '✓' : '✕'}</span> {q.text}</li>)}
            </ul>
            {decides && <ApproachChoice record={record} />}
            {(!decides || record.approach) && <StepStart key={step.number} record={record} blockedBy={step.blockedBy} bar={bar} />}
          </>
        )}
    </section>
  );
}

/** Ficha do caso, em painéis. */
function CaseDetail({ record }: { record: CaseRecord }) {
  // Sala, equipe e viatura mudam os requisitos.
  useMapStore((s) => s.zones);
  useStaffStore((s) => s.members);
  useFleetStore((s) => s.vehicles);
  const [bar, setBar] = useState<HTMLElement | null>(null);
  const view = computerView(record);
  const closed = view.step === null && view.status !== 'new';
  return (
    <>
      <section className="pane">
        <h3>
          <span className="flex-1">Ocorrência: {view.type}</span>
          <span className={`rounded border bg-white px-1.5 text-[11px] leading-[18px] font-semibold whitespace-nowrap ${view.urgency === 'alta' ? 'border-red-300 text-red-800' : view.urgency === 'média' ? 'border-amber-400 text-amber-900' : 'border-[#b9c4d0] text-[#4a5768]'}`}>Urgência {view.urgency}</span>
          <Badge record={record} />
        </h3>
        {closed && <p className={`feedback ${view.status}`}>{view.history.at(-1)?.text}</p>}
        <CaseSummary view={view} />
        {view.description && <p className="note mt-2! mb-0!">{view.description}</p>}
        {view.status === 'new' && <CaseDecision id={view.id} />}
      </section>
      {view.step && <CurrentStep record={record} step={view.step} bar={bar} />}
      {view.description && (
        <section className="pane">
          <h3>Descobertas</h3>
          {view.clues.length === 0 && <p className="note">{closed ? 'Nada foi descoberto.' : 'Nada ainda. Conclua uma etapa para descobrir algo.'}</p>}
          <ul className="cards">{view.clues.map((c) => <li key={c.text} className="row"><small>{CLUE_KIND[c.kind]}</small>{c.text}</li>)}</ul>
        </section>
      )}
      <section className="pane">
        <h3>Histórico</h3>
        <ol className="log">
        {view.history.map((h, i) => (
          <li key={i}><time>{new Date(h.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</time> {h.text}</li>
        ))}
      </ol>
      </section>
      <div ref={setBar} className="contents" />
    </>
  );
}

/** O que a história ainda vai liberar. Some quando não falta nada. */
function NextTiers() {
  const locked = lockedTiers(useGameStore((s) => s.chapter));
  if (locked.length === 0) return null;
  return (
    <section className="pane">
      <h3>Próximos casos</h3>
      <ul className="tiers">
        {locked.map((tier) => {
          const { name, chapter } = CASE_TIERS[tier];
          return (
            <li key={tier}>
              <span><b><InlineIcon name="lock" />{name}</b> <span className="whitespace-nowrap">(Tier {tier})</span></span><span className="text-right">Derrube a {CHAPTERS[(chapter - 1) as Chapter].gang}</span>
            </li>
          );
        })}
      </ul>
      <p className="note">Prender o chefão de cada quadrilha traz casos maiores e novas áreas.</p>
    </section>
  );
}

/** Barra de tarefas: só enfeite, com a hora do aparelho. */
function Taskbar() {
  const now = useNow(true);
  return <><span><InlineIcon name="shield" />PoliciaOS</span><span className="app"><InlineIcon name="folder" />Casos</span><time>{new Date(now).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time></>;
}

/** Computador da Sala do Chefe, desenhado como a tela de um: todos os casos, por situação. `focusId` abre direto em um deles; `startTab`, em uma aba. */
export function ComputerCaseModal({ focusId, startTab, onOpenCalls, onClose }: { focusId?: string; startTab?: Tab; onOpenCalls: () => void; onClose: () => void }) {
  const calls = useDispatchStore((s) => s.calls.filter((c) => c.status === 'open').length);
  const records = useCaseStore((s) => s.records);
  const [picked, setPicked] = useState(focusId);
  useTutorialStep('first_lead', picked === undefined);
  const [chosenTab, setTab] = useState<Tab | null>(startTab ?? null);
  const [wantedId, setWanted] = useState<string | null>(null);
  const reputation = useGameStore((s) => s.reputation);
  const located = useWantedStore((s) => readyWanted(s.records).length);
  const pending = usePending();
  /** Abas que esperam o jogador. */
  const asks: Partial<Record<Tab, 'ready' | 'stuck'>> = {
    ...(pending.cases.length > 0 && { active: pending.readyCases.length > 0 ? 'ready' : 'stuck' }),
    ...(pending.wanted.length > 0 && { wanted: pending.readyTargets.length > 0 ? 'ready' : 'stuck' }),
  };
  const record = records.find((r) => r.id === picked);
  // Sem aba escolhida, abre na que espera o jogador; senão, na primeira que tem algo.
  const tab = chosenTab ?? ORDER.find((t) => asks[t] === 'ready') ?? ORDER.find((t) => asks[t]) ?? TAB_IDS.find((t) => TABS[t].filter(records).length > 0) ?? 'new';
  const list = tab === 'wanted' ? [] : TABS[tab].filter(records);
  const back = () => {
    // Volta para a aba em que o caso está agora.
    if (record) setTab(TAB_IDS.find((t) => TABS[t].filter(records).includes(record))!);
    setPicked(undefined);
    setWanted(null);
  };
  return (
    <Modal computer help="chief_office" icon="folder" title="Central de Casos" detail="" onClose={onClose} footer={<Taskbar />}>
      <div className="path">
        {(record || wantedId) && <button onClick={back} aria-label="Voltar para a lista">‹</button>}
        <span>{wantedId ? 'Procurados' : 'Casos'} › <b>{record ? caseOf(record).title : wantedId ? wantedConfig(wantedId).alias : tab === 'wanted' ? 'Procurados' : TABS[tab].label}</b></span>
      </div>
      {record ? <CaseDetail key={record.id} record={record} /> : wantedId ? <WantedOperation id={wantedId} onSent={() => setWanted(null)} /> : (
        <>
          <LeadSlot sector="chief_office" className="mt-2" />
          <button className="mt-2 flex w-full items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-left font-bold text-slate-900" onClick={onOpenCalls}>
            <GameIcon name="item_phone" className="size-6" /><span className="flex-1">Chamados da cidade ({calls})</span><span aria-hidden>›</span>
          </button>
          <div className="tabs">
            {ORDER.map((t) => (
              <button key={t} data-tutorial-id={`tab-${t}`} className="relative" aria-pressed={t === tab} onClick={() => setTab(t)}>
                {t === 'wanted' ? `Procurados (${located})` : `${TABS[t].label} (${TABS[t].filter(records).length})`}
                {asks[t] && <span className={`ask absolute -top-1.5 right-0 ${asks[t]}`} role="img" aria-label={asks[t] === 'ready' ? 'Falta escolher a equipe' : 'Parado'}>?</span>}
              </button>
            ))}
          </div>
          {tab === 'wanted' ? <WantedList onStart={setWanted} /> : <><div className="files">
            {list.length === 0 && <p className="note">{tab === 'new' && chiefLevel(reputation) < CASE_RULES.minChiefLevel ? `Os casos começam no nível ${CASE_RULES.minChiefLevel} de chefe. Até lá, atenda os chamados.` : tab === 'new' && openCases(records).length >= CASE_RULES.maxOpen ? `Limite de ${CASE_RULES.maxOpen} casos abertos. Conclua um para receber outro.` : TABS[tab].empty}</p>}
            <ul>
              {(tab === 'history' ? list.toReversed() : list).map((r) => <CaseRow key={r.id} record={r} onPick={() => setPicked(r.id)} />)}
            </ul>
          </div>
          <NextTiers /></>}
        </>
      )}
    </Modal>
  );
}
