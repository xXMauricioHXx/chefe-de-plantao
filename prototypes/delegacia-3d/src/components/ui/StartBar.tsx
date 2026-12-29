// PROTOTYPE - NOT FOR PRODUCTION
import { CircleArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

/** Barra presa no pé do computador: a previsão da equipe à esquerda e o botão de enviar à direita. `children` = linhas embaixo dos dois. */
export function StartBar({ info, label, disabled, onStart, tutorialId, children }: { info: ReactNode; label: string; disabled: boolean; onStart?: () => void; tutorialId?: string; children?: ReactNode }) {
  return (
    <div className="sticky -bottom-2.5 z-1 -mx-2 mt-2 border-t border-[#b9c4d0] bg-[#f4f6f9] px-2.5 pt-2 pb-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 text-left text-xs">{info}</div>
        <button data-tutorial-id={tutorialId} className="upgrade flex w-auto! shrink-0 items-center gap-1.5 rounded-lg! px-3 text-[13px]" disabled={disabled} onClick={onStart}><CircleArrowRight aria-hidden className="size-4" />{label}</button>
      </div>
      {children}
    </div>
  );
}
