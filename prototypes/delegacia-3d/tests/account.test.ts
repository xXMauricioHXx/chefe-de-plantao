// PROTOTYPE - NOT FOR PRODUCTION
import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { startAccount, SYNC_MS, useAccountStore } from '../src/store/accountStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { firebaseCloud, type Cloud, type CloudSave, type CloudUser } from '../src/systems/cloud.ts';
import { applySave, LINK_KEY, resetSave, SAVE_KEY, startPersistence } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const ANA: CloudUser = { uid: 'ana', name: 'Ana', email: 'ana@exemplo.test' };
const BIA: CloudUser = { uid: 'bia', name: 'Bia', email: 'bia@exemplo.test' };
const account = () => useAccountStore.getState();
const money = () => useGameStore.getState().money;
const setMoney = (n: number) => useGameStore.setState({ money: n });
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

/** Nuvem de mentira com a mesma regra de revisão do Firestore, dividida entre aparelhos por `docs`. */
function fakeCloud(docs = new Map<string, CloudSave>()) {
  let notify: (user: CloudUser | null) => void = () => {};
  let current: CloudUser | null = null;
  const fake = {
    docs, next: ANA, failWith: null as unknown, writes: 0, connects: 0,
    connect: async (onUser: typeof notify) => { fake.connects++; notify = onUser; notify(current); },
    signIn: async () => { if (fake.failWith) throw fake.failWith; current = fake.next; notify(current); },
    signOut: async () => { current = null; notify(null); },
    save: async (uid: string, data: Omit<CloudSave, 'rev'>, expectedRev: number) => {
      if (fake.failWith) throw fake.failWith;
      const remote = docs.get(uid);
      if (remote && remote.rev !== expectedRev) return { ok: false as const, remote };
      const rev = (remote?.rev ?? 0) + 1;
      docs.set(uid, { ...data, rev });
      fake.writes++;
      return { ok: true as const, rev };
    },
    erase: async () => { if (fake.failWith) throw fake.failWith; docs.delete(current!.uid); current = null; notify(null); },
  };
  return fake satisfies Cloud;
}
const device = () => {
  const items = new Map<string, string>();
  return { items, getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => { items.set(k, v); }, removeItem: (k: string) => { items.delete(k); } };
};
const inCloud = (cloud: ReturnType<typeof fakeCloud>, uid = 'ana') => parseSave(cloud.docs.get(uid)!.save)!.money;

let stop = () => {};
const open = (cloud: Cloud | null, storage = device()) => { stop(); stop = startAccount(cloud, storage); return storage; };
const login = async () => { await account().prepare(); await account().signIn(); await settle(); };

beforeEach(() => applySave(null));
afterEach(() => { stop(); stop = () => {}; });

test('sem configuração não há login, e com ela incompleta também não', () => {
  assert.equal(firebaseCloud({}), null);
  assert.equal(firebaseCloud({ VITE_FIREBASE_API_KEY: 'x', VITE_FIREBASE_PROJECT_ID: 'y' }), null);
  open(null);
  assert.equal(account().phase, 'off');
});

test('o login só é baixado quando usado: ao abrir a conta ou se este aparelho já entrou antes', async () => {
  const cloud = fakeCloud();
  const storage = open(cloud);
  await settle();
  assert.deepEqual([cloud.connects, account().phase], [0, 'idle']);
  await account().prepare();
  assert.deepEqual([cloud.connects, account().phase], [1, 'signed_out']);
  await login();
  open(cloud, storage);
  await settle();
  assert.deepEqual([cloud.connects, account().phase, account().user?.uid], [2, 'synced', 'ana']);
});

test('primeiro login envia o progresso do aparelho; depois só envia se algo mudou', async () => {
  const cloud = fakeCloud();
  setMoney(1234);
  open(cloud);
  await login();
  assert.deepEqual([account().phase, inCloud(cloud), cloud.writes], ['synced', 1234, 1]);
  await account().sync();
  assert.equal(cloud.writes, 1, 'nada mudou');
  setMoney(2000);
  await account().sync();
  assert.deepEqual([inCloud(cloud), cloud.docs.get('ana')!.rev], [2000, 2]);
  assert.ok(!cloud.docs.get('ana')!.save.includes(ANA.email), 'o save não leva dados pessoais');
});

test('envia sozinho a cada intervalo', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const cloud = fakeCloud();
  open(cloud);
  await login();
  setMoney(777);
  t.mock.timers.tick(SYNC_MS - 1);
  await settle();
  assert.equal(cloud.writes, 1);
  t.mock.timers.tick(1);
  await settle();
  assert.deepEqual([cloud.writes, inCloud(cloud)], [2, 777]);
});

test('dois progressos: nada é gravado até escolher, e ficar com a nuvem troca o do aparelho', async () => {
  const cloud = fakeCloud();
  setMoney(9000);
  open(cloud);
  await login();
  // Outro aparelho, com outro progresso.
  applySave(null);
  setMoney(50);
  const other = open(cloud);
  await login();
  assert.deepEqual([account().phase, account().remote?.money, money(), cloud.writes], ['choice', 9000, 50, 1]);
  await account().sync();
  assert.equal(cloud.writes, 1);
  await account().choose('cloud');
  assert.deepEqual([account().phase, money()], ['synced', 9000]);
  assert.equal(parseSave(other.items.get(SAVE_KEY)!)!.money, 9000, 'já gravado no aparelho');
  setMoney(9100);
  await account().sync();
  assert.deepEqual([account().phase, inCloud(cloud)], ['synced', 9100], 'segue sem perguntar de novo');
});

test('ficar com o aparelho grava por cima da nuvem', async () => {
  const cloud = fakeCloud();
  setMoney(9000);
  open(cloud);
  await login();
  setMoney(50);
  open(cloud);
  await login();
  await account().choose('device');
  assert.deepEqual([account().phase, money(), inCloud(cloud)], ['synced', 50, 50]);
});

test('o aparelho atrasado pergunta antes de gravar por cima do que outro enviou', async () => {
  const docs = new Map<string, CloudSave>();
  const [first, second] = [fakeCloud(docs), fakeCloud(docs)];
  setMoney(100);
  const home = open(first);
  await login();
  open(second);
  await login();
  await account().choose('cloud');
  setMoney(500);
  await account().sync();
  // De volta ao primeiro, que ainda conhece a revisão antiga.
  setMoney(120);
  open(first, home);
  await login();
  assert.deepEqual([account().phase, account().remote?.money, inCloud(first)], ['choice', 500, 500]);
});

test('jogo recomeçado ou save do aparelho perdido não apaga o da nuvem', async () => {
  const cloud = fakeCloud();
  setMoney(9000);
  const storage = open(cloud);
  await login();
  resetSave(storage);
  assert.equal(storage.items.has(LINK_KEY), false);
  await account().sync();
  assert.deepEqual([account().phase, inCloud(cloud)], ['choice', 9000]);
  storage.setItem(LINK_KEY, JSON.stringify({ uid: 'ana', rev: 1 }));
  storage.setItem(SAVE_KEY, '{quebrado');
  startPersistence(storage)();
  assert.equal(storage.items.has(LINK_KEY), false);
});

test('outra conta no mesmo aparelho não toca no save da primeira', async () => {
  const cloud = fakeCloud();
  setMoney(300);
  open(cloud);
  await login();
  setMoney(400);
  await account().signOut();
  await settle();
  assert.deepEqual([account().phase, inCloud(cloud), money()], ['signed_out', 400, 400], 'sair envia o que falta e mantém o progresso');
  cloud.next = BIA;
  await account().signIn();
  await settle();
  setMoney(1);
  await account().sync();
  assert.deepEqual([inCloud(cloud), inCloud(cloud, 'bia')], [400, 1]);
});

test('falha avisa e o próximo envio resolve; fechar a janela do Google não é erro', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const cloud = fakeCloud();
  open(cloud);
  await account().prepare();
  cloud.failWith = { code: 'auth/popup-closed-by-user' };
  await account().signIn();
  assert.deepEqual([account().phase, account().message], ['signed_out', null]);
  cloud.failWith = { code: 'auth/popup-blocked' };
  await account().signIn();
  assert.match(account().message!, /pop-ups/);
  cloud.failWith = null;
  await login();
  setMoney(42);
  cloud.failWith = { code: 'unavailable' };
  await account().sync();
  assert.equal(account().phase, 'error');
  cloud.failWith = null;
  await account().sync();
  assert.deepEqual([account().phase, account().message, inCloud(cloud)], ['synced', null, 42]);
});

test('save da nuvem que não dá para ler não substitui o do aparelho', async () => {
  const cloud = fakeCloud(new Map([['ana', { save: '{quebrado', savedAt: 1, rev: 3 }]]));
  setMoney(70);
  open(cloud);
  await login();
  assert.deepEqual([account().phase, account().remote], ['choice', null]);
  await account().choose('cloud');
  assert.deepEqual([account().phase, money()], ['choice', 70]);
});

test('apagar os dados tira o save da nuvem, sai da conta e mantém o do aparelho', async () => {
  const cloud = fakeCloud();
  setMoney(88);
  const storage = open(cloud);
  await login();
  cloud.failWith = { code: 'auth/popup-closed-by-user' };
  await account().erase();
  assert.deepEqual([cloud.docs.size, account().user?.uid], [1, 'ana'], 'desistiu: nada muda');
  cloud.failWith = null;
  await account().erase();
  await settle();
  await account().sync();
  assert.deepEqual([cloud.docs.size, account().phase, account().user, money(), storage.items.has(LINK_KEY)], [0, 'signed_out', null, 88, false]);
});
