// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { GUIDE_IDS } from '../src/config/guide.ts';
import { TUTORIAL_STEP_IDS, TUTORIAL_STEPS } from '../src/config/tutorialSteps.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { sectorSpot } from '../src/store/sectors.ts';
import { useTutorialStore } from '../src/store/tutorialStore.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const tutorial = () => useTutorialStore.getState();
const now = () => [tutorial().activeStepId, tutorial().currentMessageIndex];

beforeEach(() => applySave(null));

test('passos: ids únicos e negrito sempre fechado', () => {
  assert.equal(new Set(TUTORIAL_STEP_IDS).size, TUTORIAL_STEPS.length);
  for (const { id, messages } of TUTORIAL_STEPS) for (const m of messages) {
    assert.equal(m.text.split('**').length % 2, 1, id);
    assert.ok(!m.advance || m.advance === 'button' || m.highlightTarget, `${id}: esperar um toque exige um destaque`);
  }
});

test('avança fala a fala, conclui e nunca mais dispara', () => {
  tutorial().triggerStep('welcome');
  assert.deepEqual(now(), ['welcome', 0]);
  tutorial().nextMessage();
  assert.deepEqual(now(), ['welcome', 1]);
  tutorial().nextMessage();
  assert.deepEqual(now(), [null, 0]);
  tutorial().triggerStep('welcome');
  assert.deepEqual(now(), [null, 0]);
});

test('pular conclui o passo inteiro e chama o próximo da fila', () => {
  tutorial().triggerStep('welcome');
  tutorial().triggerStep('first_radio');
  tutorial().triggerStep('first_radio');
  tutorial().skipStep();
  assert.deepEqual(now(), ['first_radio', 0]);
  tutorial().skipStep();
  assert.deepEqual(now(), [null, 0]);
  assert.deepEqual(tutorial().completedStepIds, ['welcome', 'first_radio']);
});

test('passo que cedeu a vez volta na fala em que parou; o chefe de setor não interrompe', () => {
  tutorial().triggerStep('first_chief_office');
  tutorial().goToMessage(3);
  tutorial().triggerStep('first_lead');
  assert.deepEqual(now(), ['first_chief_office', 3]);
  tutorial().leaveScreen('first_lead');
  tutorial().triggerStep('first_staff');
  assert.deepEqual(now(), ['first_staff', 0]);
  tutorial().skipStep();
  assert.deepEqual(now(), ['first_chief_office', 3]);
});

test('tela aberta passa na frente de um evento, que volta depois', () => {
  tutorial().triggerStep('first_radio');
  tutorial().triggerStep('first_staff');
  assert.equal(now()[0], 'first_staff');
  tutorial().skipStep();
  assert.equal(now()[0], 'first_radio');
});

test('um chamado que chega na abertura espera as missões, que mostram a volta ao mapa', () => {
  tutorial().resetTutorial();
  for (const id of ['first_lead', 'first_radio', 'first_missions'] as const) tutorial().triggerStep(id);
  tutorial().completeStep();
  assert.equal(tutorial().activeStepId, 'first_missions');
  tutorial().completeStep();
  assert.equal(tutorial().activeStepId, 'first_radio');
});

test('fechar a tela conclui a fala à vista e guarda a que nem apareceu para a próxima visita', () => {
  tutorial().triggerStep('first_reception');
  tutorial().triggerStep('first_lead');
  tutorial().leaveScreen('first_lead');
  tutorial().leaveScreen('first_reception');
  assert.deepEqual([now()[0], tutorial().completedStepIds], [null, ['first_reception']]);
  tutorial().triggerStep('first_lead');
  assert.equal(now()[0], 'first_lead');
});

test('desligadas, as falas não aparecem nem contam como vistas; resetar traz tudo de volta', () => {
  tutorial().triggerStep('welcome');
  tutorial().setTutorialEnabled(false);
  tutorial().triggerStep('welcome');
  assert.deepEqual([now()[0], tutorial().completedStepIds], [null, []]);
  tutorial().setTutorialEnabled(true);
  tutorial().triggerStep('welcome');
  tutorial().skipStep();
  tutorial().resetTutorial();
  tutorial().triggerStep('welcome');
  assert.equal(now()[0], 'welcome');
});

test('o save guarda as falas vistas; parte ausente, quebrada ou com id desconhecido não estraga o resto', () => {
  tutorial().triggerStep('welcome');
  tutorial().skipStep();
  tutorial().setTutorialEnabled(false);
  const text = JSON.stringify(snapshot());
  applySave(null);
  assert.deepEqual(tutorial().completedStepIds, []);
  applySave(parseSave(text));
  assert.deepEqual([tutorial().completedStepIds, tutorial().tutorialEnabled], [['welcome'], false]);
  const read = (part: unknown) => parseSave(JSON.stringify({ ...JSON.parse(text), tutorial: part }))?.tutorial;
  assert.equal(read(undefined), undefined);
  assert.equal(read({ completedStepIds: 3 }), undefined);
  assert.deepEqual(read({ completedStepIds: ['welcome', 'nada'] }), { completedStepIds: ['welcome'], tutorialEnabled: true });
});

test('com tudo aberto, todo setor do guia tem lugar no mapa', () => {
  useMapStore.getState().unlockStage(4);
  assert.deepEqual(GUIDE_IDS.filter((id) => !sectorSpot(id, useMapStore.getState().zones)), []);
});
