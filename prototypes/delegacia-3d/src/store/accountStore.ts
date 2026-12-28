// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { cloudMessage, isCancel, type Cloud, type CloudSave, type CloudUser } from '../systems/cloud.ts';
import { browserStorage, LINK_KEY, restoreSave, snapshot, type Store } from '../systems/persistence.ts';
import { parseSave } from '../systems/saveFormat.ts';

/** Espera entre envios (ms). O save do aparelho grava a cada segundo; a nuvem tem cota diária. */
export const SYNC_MS = 120_000;

/** `off`: sem configuração. `idle`: o login ainda não foi usado neste aparelho. `choice`: há dois progressos, e nada é enviado até o jogador escolher. */
export type AccountPhase = 'off' | 'idle' | 'loading' | 'signed_out' | 'syncing' | 'synced' | 'choice' | 'error';

/** O bastante para o jogador reconhecer um progresso. */
export interface SaveSummary { money: number; reputation: number; receptionLevel: number; bookingLevel: number; savedAt: number }

export interface AccountState {
  phase: AccountPhase;
  user: CloudUser | null;
  /** O que deu errado, para mostrar. */
  message: string | null;
  lastSyncAt: number | null;
  /** O que está na nuvem, durante a escolha. Null = não deu para ler. */
  remote: SaveSummary | null;
  /** Carrega o login. Chamar ao abrir a tela da conta, antes do toque em entrar. */
  prepare: () => Promise<void>;
  signIn: () => Promise<void>;
  /** Envia o que falta e sai. O progresso continua no aparelho. */
  signOut: () => Promise<void>;
  /** Envia para a nuvem, se algo mudou. */
  sync: () => Promise<void>;
  /** Resolve os dois progressos: o escolhido passa a valer nos dois lugares. */
  choose: (side: 'device' | 'cloud') => Promise<void>;
  /** Apaga o save da nuvem e a conta. O progresso continua no aparelho. */
  erase: () => Promise<void>;
}

let cloud: Cloud | null = null;
let storage: Store | null = null;
let connecting: Promise<void> | null = null;
/** Um envio por vez. */
let sending: Promise<void> | null = null;
let conflict: CloudSave | null = null;
/** Último conteúdo que a nuvem recebeu. */
let sent = '';
/** Apagando a conta: nenhum envio pode recriar o save. */
let erasing = false;

/** Última revisão da nuvem que este aparelho conhece, de cada conta. Some com o save do aparelho: um jogo recomeçado não grava por cima da nuvem sem perguntar. */
const readLink = (): { uid: string; rev: number } | null => {
  try {
    const link = JSON.parse(storage?.getItem(LINK_KEY) ?? 'null');
    return typeof link?.uid === 'string' && Number.isInteger(link.rev) ? link : null;
  } catch {
    return null;
  }
};
const writeLink = (uid: string, rev: number) => { try { storage?.setItem(LINK_KEY, JSON.stringify({ uid, rev })); } catch { /* Sem armazenamento: só pergunta de novo. */ } };

function summarize({ save, savedAt }: CloudSave): SaveSummary | null {
  const data = parseSave(save);
  return data && { money: data.money, reputation: data.reputation, receptionLevel: data.receptionLevel, bookingLevel: data.bookingLevel, savedAt };
}

export const useAccountStore = create<AccountState>()((set, get) => {
  const fail = (error: unknown) => {
    console.warn('Conta:', error);
    set({ phase: 'error', message: cloudMessage(error) });
  };

  async function send(user: CloudUser, expectedRev: number) {
    const text = JSON.stringify(snapshot());
    const savedAt = Date.now();
    set({ phase: 'syncing', message: null });
    try {
      const result = await cloud!.save(user.uid, { save: JSON.stringify({ ...JSON.parse(text), savedAt }), savedAt }, expectedRev);
      // Saiu ou trocou de conta durante o envio.
      if (get().user?.uid !== user.uid) return;
      if (result.ok) {
        conflict = null;
        sent = text;
        writeLink(user.uid, result.rev);
        set({ phase: 'synced', lastSyncAt: Date.now(), remote: null });
      } else {
        conflict = result.remote;
        set({ phase: 'choice', remote: summarize(result.remote) });
      }
    } catch (error) {
      if (get().user?.uid === user.uid) fail(error);
    }
  }
  const queue = (user: CloudUser, rev: number) => {
    sending = send(user, rev).finally(() => { sending = null; });
    return sending;
  };

  const onUser = (user: CloudUser | null) => {
    if (user?.uid === get().user?.uid && get().phase !== 'loading') return;
    conflict = null;
    sent = '';
    set({ user, phase: user ? 'syncing' : 'signed_out', message: null, remote: null, lastSyncAt: null });
    if (user) void (sending ?? Promise.resolve()).then(() => get().sync());
  };

  return {
    phase: 'off', user: null, message: null, lastSyncAt: null, remote: null,
    prepare: async () => {
      if (!cloud) return;
      if (!connecting) {
        set({ phase: 'loading', message: null });
        connecting = cloud.connect(onUser);
      }
      try {
        await connecting;
      } catch (error) {
        connecting = null;
        fail(error);
      }
    },
    signIn: async () => {
      if (!cloud) return;
      set({ message: null });
      try {
        await cloud.signIn();
      } catch (error) {
        if (!isCancel(error)) set({ message: cloudMessage(error) });
      }
    },
    signOut: async () => {
      if (!cloud) return;
      await get().sync();
      try {
        await cloud.signOut();
      } catch (error) {
        fail(error);
      }
    },
    sync: async () => {
      if (sending) return sending;
      const { user } = get();
      if (!cloud || !user || conflict || erasing || JSON.stringify(snapshot()) === sent) return;
      const link = readLink();
      return queue(user, link?.uid === user.uid ? link.rev : 0);
    },
    choose: async (side) => {
      const { user } = get();
      if (!user || !conflict || sending) return;
      const remote = conflict;
      if (side === 'device') return queue(user, remote.rev);
      if (!restoreSave(remote.save, remote.savedAt, storage)) return;
      conflict = null;
      writeLink(user.uid, remote.rev);
      sent = '';
      set({ phase: 'synced', remote: null, lastSyncAt: remote.savedAt });
    },
    erase: async () => {
      if (!cloud) return;
      erasing = true;
      try {
        await sending;
        await cloud.erase();
        try { storage?.removeItem(LINK_KEY); } catch { /* Sem armazenamento, não há o que apagar. */ }
        onUser(null);
      } catch (error) {
        if (!isCancel(error)) set({ message: cloudMessage(error) });
      } finally {
        erasing = false;
      }
    },
  };
});

/** Liga a conta. Só baixa o login na abertura se ele já foi usado neste aparelho. Devolve a função que desliga. */
export function startAccount(service: Cloud | null, store: Store | null = browserStorage()): () => void {
  [cloud, storage, connecting, sending, conflict, sent, erasing] = [service, store, null, null, null, '', false];
  useAccountStore.setState({ phase: service ? 'idle' : 'off', user: null, message: null, lastSyncAt: null, remote: null });
  if (!service) return () => {};
  const sync = () => { void useAccountStore.getState().sync(); };
  if (readLink()) void useAccountStore.getState().prepare();
  const timer = setInterval(sync, SYNC_MS);
  const onVisibility = () => { if (document.visibilityState === 'hidden') sync(); };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
  return () => {
    clearInterval(timer);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
    cloud = null;
  };
}
