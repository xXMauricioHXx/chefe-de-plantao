// PROTOTYPE - NOT FOR PRODUCTION
import { CASES } from '../config/cases.ts';
import { closedCases, useCaseStore } from '../store/caseStore.ts';
import { hasRoom } from '../store/mapStore.ts';
import { fail, type Result } from './result.ts';

/** Teste: faz chegar o próximo caso, ignorando reputação e intervalo. Sem casos inéditos, repete o encerrado há mais tempo. */
export function generateTestCase(now = Date.now()): Result {
  if (!hasRoom('chief_office')) return fail('Requer a Sala do Chefe (Etapa 3).');
  const { records, receiveCase } = useCaseStore.getState();
  const fresh = CASES.find((c) => !records.some((r) => r.id === c.id));
  if (fresh) return receiveCase(fresh.id, now);
  const [oldest] = closedCases(records);
  if (!oldest) return fail('Todos os casos de exemplo já estão em aberto.');
  return receiveCase(oldest.id, now);
}
