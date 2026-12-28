// PROTOTYPE - NOT FOR PRODUCTION
/** Login com Google e save no Firestore. Só este arquivo conhece o Firebase, e o SDK só é baixado quando o login é usado. */

export interface CloudUser { uid: string; name: string; email: string }
/** Save na nuvem. `rev` sobe a cada gravação: quem não conhece a última não grava por cima. */
export interface CloudSave { save: string; savedAt: number; rev: number }
export type CloudResult = { ok: true; rev: number } | { ok: false; remote: CloudSave };

export interface Cloud {
  /** Carrega o SDK e avisa quem está logado, agora e a cada mudança. */
  connect: (onUser: (user: CloudUser | null) => void) => Promise<void>;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Grava se `expectedRev` ainda for a última revisão, ou se não houver save. Senão, devolve o que está lá. */
  save: (uid: string, data: Omit<CloudSave, 'rev'>, expectedRev: number) => Promise<CloudResult>;
  /** Pede o login de novo e apaga o save e a conta. */
  erase: () => Promise<void>;
}

const MESSAGES: Record<string, string> = {
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere os pop-ups e tente de novo.',
  'auth/unauthorized-domain': 'Este endereço não está autorizado no Firebase.',
  'auth/operation-not-allowed': 'O login com Google não está ativado no Firebase.',
  'auth/user-mismatch': 'Escolha a mesma conta que está conectada.',
  'auth/network-request-failed': 'Sem conexão. Tente de novo.',
  'permission-denied': 'A nuvem recusou o acesso. Confira as regras do Firestore.',
  'not-found': 'O banco do Firestore ainda não foi criado.',
  unavailable: 'Sem conexão com a nuvem.',
};
const codeOf = (error: unknown) => String((error as { code?: unknown } | null)?.code ?? '');
/** Fechar a janela do Google não é um erro. */
export const isCancel = (error: unknown) => ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(codeOf(error));
export const cloudMessage = (error: unknown) => MESSAGES[codeOf(error)] ?? 'Não foi possível falar com a nuvem.';

/** Null sem a configuração no `.env`: o jogo segue só com o save do aparelho. */
export function firebaseCloud(env: Record<string, string | undefined>): Cloud | null {
  const { VITE_FIREBASE_API_KEY: apiKey, VITE_FIREBASE_AUTH_DOMAIN: authDomain, VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_APP_ID: appId } = env;
  if (!apiKey || !authDomain || !projectId || !appId) return null;

  const load = async () => {
    const [{ initializeApp }, auth, store] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore/lite')]);
    const app = initializeApp({ apiKey, authDomain, projectId, appId });
    return { auth, store, session: auth.getAuth(app), db: store.getFirestore(app) };
  };
  let sdk: Awaited<ReturnType<typeof load>> | null = null;
  const ready = () => {
    if (!sdk) throw new Error('Firebase ainda não carregou');
    return sdk;
  };
  return {
    connect: async (onUser) => {
      sdk ??= await load();
      sdk.auth.onAuthStateChanged(sdk.session, (user) => onUser(user && { uid: user.uid, name: user.displayName ?? '', email: user.email ?? '' }));
    },
    // Sem espera antes da janela: o navegador só a deixa abrir logo após o toque.
    signIn: async () => {
      const { auth, session } = ready();
      const google = new auth.GoogleAuthProvider();
      // Sempre mostra a lista de contas, mesmo com uma só conectada no navegador.
      google.setCustomParameters({ prompt: 'select_account' });
      await auth.signInWithPopup(session, google);
    },
    signOut: async () => {
      const { auth, session } = ready();
      await auth.signOut(session);
    },
    save: async (uid, data, expectedRev) => {
      const { store, db } = ready();
      const ref = store.doc(db, 'saves', uid);
      return store.runTransaction(db, async (tx): Promise<CloudResult> => {
        const found = await tx.get(ref);
        const remote = found.data() as CloudSave | undefined;
        if (remote && remote.rev !== expectedRev) return { ok: false, remote: { save: remote.save, savedAt: remote.savedAt, rev: remote.rev } };
        const rev = (remote?.rev ?? 0) + 1;
        tx.set(ref, { ...data, rev, updatedAt: store.serverTimestamp() });
        return { ok: true, rev };
      });
    },
    erase: async () => {
      const { auth, store, session, db } = ready();
      const user = session.currentUser;
      if (!user) return;
      await auth.reauthenticateWithPopup(user, new auth.GoogleAuthProvider());
      await store.deleteDoc(store.doc(db, 'saves', user.uid));
      try {
        await auth.deleteUser(user);
      } catch (error) {
        // Save já apagado: sai da conta, para o próximo envio não o recriar.
        await auth.signOut(session);
        throw error;
      }
    },
  };
}
