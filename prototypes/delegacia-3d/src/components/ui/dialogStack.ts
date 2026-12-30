// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect, type RefObject } from 'react';
import { create } from 'zustand';

/** Janelas abertas, da mais antiga à mais nova. */
export const useDialogs = create<{ open: readonly HTMLElement[] }>()(() => ({ open: [] }));

/** Registra a janela enquanto ela existir. */
export function useDialogEntry(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const dialog = ref.current!;
    useDialogs.setState((s) => ({ open: [...s.open, dialog] }));
    return () => useDialogs.setState((s) => ({ open: s.open.filter((d) => d !== dialog) }));
  }, [ref]);
}

/** A janela por cima de todas, ou null se só o mapa está à vista. */
export const useTopDialog = () => useDialogs((s) => s.open.at(-1) ?? null);
