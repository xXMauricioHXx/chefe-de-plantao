// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect, useState } from 'react';

/** Tempo para o segundo toque; depois, o botão volta ao normal (ms). */
const CONFIRM_MS = 4000;

/** Pede um segundo toque antes de `action`. Para gastos em gemas, que são dinheiro real. `sure` = esperando a confirmação. */
export function useConfirm(action: () => void) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const timer = setTimeout(() => setSure(false), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [sure]);
  const onClick = () => {
    setSure(!sure);
    if (sure) action();
  };
  return { sure, onClick };
}
