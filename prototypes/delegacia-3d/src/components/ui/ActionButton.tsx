// PROTOTYPE - NOT FOR PRODUCTION
import type { ReactNode } from 'react';

/** Botão compacto de duas linhas, à direita de um cartão: a ação e o preço. `label` é a frase completa, para leitor de tela. */
export function ActionButton({ id, top, bottom, label, disabled, color = 'bg-emerald-600 shadow-[0_2px_0_#065f46]', onClick }: {
  /** Para o tutorial destacar. */
  id?: string;
  top: ReactNode; bottom: ReactNode; label: string; disabled?: boolean; color?: string; onClick: () => void;
}) {
  return (
    <button data-tutorial-id={id} disabled={disabled} onClick={onClick} aria-label={label}
      className={`grid h-11 min-w-[72px] shrink-0 place-content-center rounded-lg px-2.5 text-center text-xs leading-tight font-bold whitespace-nowrap text-white disabled:cursor-default disabled:bg-stone-300 disabled:text-stone-600 disabled:shadow-none ${color}`}>
      <span className="text-[10px] font-semibold">{top}</span>
      <span className="text-[13px] tabular-nums">{bottom}</span>
    </button>
  );
}
