// PROTOTYPE - NOT FOR PRODUCTION
import { useState } from 'react';
import { useDailyStore } from '../../store/dailyStore.ts';
import { useDebugStore } from '../../store/debugStore.ts';
import { useDispatchStore } from '../../store/dispatchStore.ts';
import { policeCars, useFleetStore } from '../../store/fleetStore.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { dayOf } from '../../store/monetizationStore.ts';
import { useNoticeStore } from '../../store/noticeStore.ts';
import { useOfflineStore } from '../../store/offlineStore.ts';
import { availableStaff, staffConfig, useStaffStore } from '../../store/staffStore.ts';
import { useWantedStore } from '../../store/wantedStore.ts';
import { generateTestCase } from '../../systems/debugCase.ts';
import { changeTimeScale } from '../../systems/gameClock.ts';
import { fail, OK, type Result } from '../../systems/result.ts';

const SCALES = [1, 10, 60];

const parked = () => policeCars(useFleetStore.getState().vehicles).find((v) => v.status === 'parked')?.id ?? null;

/** O relógio traz o próximo chamado no segundo seguinte. */
function newCall(): Result {
  useDispatchStore.setState({ nextCallAt: 0 });
  return OK;
}

function breakVehicle(): Result {
  const id = parked();
  if (!id) return fail('Nenhuma viatura no pátio.');
  useFleetStore.getState().returnVehicle(id, Infinity);
  return OK;
}

function addClue(): Result {
  useWantedStore.getState().addClues(1);
  return OK;
}

/** Fere um policial livre: leve, grave, leve... */
let severe = true;
function injureOfficer(): Result {
  const [officer] = availableStaff();
  if (!officer) return fail('Nenhum policial livre.');
  severe = !severe;
  useStaffStore.getState().injure(officer.id, Date.now(), severe ? 'severe' : 'light');
  useNoticeStore.getState().notify({ icon: 'bandage', title: 'Policial ferido', text: `${staffConfig(officer.id).name}: ferimento ${severe ? 'grave' : 'leve'}.` });
  return OK;
}

/** Fichas para cada um da equipe, para testar a evolução. */
function giveTokens(): Result {
  const { members, addTokens } = useStaffStore.getState();
  Object.values(members).filter((m) => m.owned).forEach((m) => addTokens(m.id, 5));
  return OK;
}

/** Como se o jogo tivesse ficado 3 h fechado. As tarefas em andamento não mudam. */
function goAway(): Result {
  useOfflineStore.getState().addAway(3 * 3_600_000);
  return OK;
}

/** Como se fosse meia-noite: paga o que ficou pronto e troca as missões do dia. */
function nextDay(): Result {
  const yesterday = dayOf(Date.now() - 86_400_000);
  // As missões do dia abrem no nível 2 do chefe; o calendário vale desde o começo.
  useDailyStore.setState(({ day, welcome }) => ({ day: day && yesterday, welcome: { ...welcome, last: welcome.last && yesterday } }));
  return OK;
}

/** Provisório: velocidade do tempo e atalhos para o que demora ou é raro. */
export function RulesTester() {
  const timeScale = useDebugStore((s) => s.timeScale);
  const { orderPoints, xp } = useGameStore();
  const members = useStaffStore((s) => s.members);
  const [message, setMessage] = useState('');
  const run = (action: () => Result) => () => {
    const result = action();
    setMessage(result.ok ? '' : result.reason);
  };
  const staff = Object.values(members).filter((m) => m.owned);
  return (
    <>
      <div>
        {SCALES.map((s) => <button key={s} aria-pressed={timeScale === s} onClick={() => changeTimeScale(s)}>Tempo {s}x</button>)}
      </div>
      <div>
        <button onClick={run(newCall)}>Chamado</button>
        <button onClick={run(breakVehicle)}>Enguiçar</button>
        <button onClick={run(() => generateTestCase())}>Gerar Caso Teste</button>
      </div>
      <div>
        <button onClick={run(giveTokens)}>+5 Fichas</button>
        <button onClick={run(injureOfficer)}>Ferir Policial Teste</button>
        <button onClick={run(goAway)}>Fora 3 h</button>
      </div>
      <div>
        <button onClick={run(addClue)}>+1 Pista Procurado</button>
        <button onClick={run(nextDay)}>Virar o dia</button>
      </div>
      <p className="rules">
        Ordem {orderPoints} · XP {xp} · Policiais livres {staff.filter((m) => m.status === 'idle').length}/{staff.length}<br />
        {message && <b role="status">{message}</b>}
      </p>
    </>
  );
}
