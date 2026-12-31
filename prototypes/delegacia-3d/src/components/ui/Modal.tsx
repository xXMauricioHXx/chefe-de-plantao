// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { GUIDE, type GuideId } from '../../config/guide.ts';
import { useDialogEntry } from './dialogStack.ts';
import { InlineIcon } from './GameIcon.tsx';
import { SectorGuide } from './GuideModal.tsx';

export interface ModalProps {
  title: string;
  /** Ícone antes do título, pelo nome em `GameIcon`. */
  icon?: string;
  detail: string;
  onClose: () => void;
  /** Mostra o `?` no cabeçalho, com a explicação deste setor. */
  help?: GuideId;
  children: ReactNode;
  /** Abas e filtros: fixos entre o cabeçalho e a parte que rola. */
  toolbar?: ReactNode;
  /** Abas acima do cabeçalho, em folha. */
  tabs?: ReactNode;
  /** Barra sob o título. */
  progress?: ReactNode;
  /** Botão do cabeçalho, antes do ✕. */
  action?: ReactNode;
  /** Ações sempre à vista, abaixo da parte que rola. */
  footer?: ReactNode;
  /** Faixa acima do título. Com ela, a janela ocupa a tela toda. */
  topBar?: ReactNode;
  /** Cores da tela cheia: azul com painel claro ou prancheta de papel. Na folha: azul, obra, oficina, telefone ou a cor de uma sala. */
  theme?: 'blue' | 'paper' | 'garage' | 'works' | 'clinic' | 'kitchen' | 'gym' | 'armory' | 'lab' | 'reception' | 'booking' | 'phone' | 'radio' | 'evidence' | 'detectives';
  /** Folha clara encostada na base, sobre a barra inferior: até 55%, 75% ou 82% da altura da tela. `room` tem altura fixa, de metade da tela. */
  sheet?: 'room' | 'half' | 'tall' | 'max';
  /** Desenha a janela dentro de um monitor; `footer` vira a barra de tarefas. */
  computer?: boolean;
  /** Quadro azul no meio da tela, com o título em uma fita e o meio em painel claro. */
  board?: boolean;
}

/** Janela no pé da tela, ou tela cheia com `topBar`: cabeçalho e rodapé fixos, e só o meio rola, se precisar. Fecha no botão, tocando fora ou com Esc. */
export function Modal({ title, icon, detail, onClose, children, tabs, progress, action, toolbar, footer, topBar, theme = 'blue', sheet, computer, board, help }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useDialogEntry(dialog);
  const [helping, setHelping] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    // Sem isto o foco vai para o ✕, que aparece contornado ao abrir com um toque no mapa.
    dialog.current?.focus();
  }, []);
  const kind = computer ? 'pc' : board ? 'board' : topBar ? `full ${theme}` : sheet ? `sheet ${theme}` : '';
  return (
    <dialog ref={dialog} tabIndex={-1} className={`modal ${kind}`} aria-labelledby={titleId}
      // O React repassa o `close` de uma janela aberta por cima; só o desta conta.
      onClose={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className={`screen flex flex-col overflow-hidden ${computer ? '' : board ? 'max-h-[94dvh]' : topBar ? 'h-full' : sheet === 'room' ? 'h-[max(50dvh,336px)]' : sheet === 'half' ? 'max-h-[55dvh]' : sheet === 'tall' ? 'max-h-[75dvh]' : 'max-h-[82dvh]'}`}>
        {topBar && <div className="top shrink-0 px-3 pt-2">{topBar}</div>}
        {tabs}
        <header className={`shrink-0 ${progress ? 'gap-2.5' : ''}`}>
          {progress ? <div className="min-w-0 flex-1"><h2 id={titleId}>{icon && <InlineIcon name={icon} />}{title} <small className="whitespace-nowrap">{detail}</small></h2>{progress}</div>
            : <h2 id={titleId}>{icon && <InlineIcon name={icon} />}{title} <small>{detail}</small></h2>}
          {action}
          {help && <button className="help" aria-label={`O que é: ${GUIDE[help].name}`} onClick={() => setHelping(true)}><span aria-hidden>?</span></button>}
          <button data-tutorial-id="close" aria-label="Fechar" onClick={() => dialog.current?.close()}>✕</button>
        </header>
        {toolbar && <div className={`tools shrink-0 pb-2 ${topBar ? 'px-3' : 'px-4'}`}>{toolbar}</div>}
        <div className="body min-h-0 flex-1">{children}</div>
        {footer && <footer className={computer ? 'taskbar' : `shrink-0 border-t border-white/10 pt-2 pb-3 ${topBar ? 'px-3' : 'px-4'}`}>{footer}</footer>}
      </div>
      {/* Fora desta janela, para não herdar as cores e a moldura dela. */}
      {help && helping && createPortal(<SectorGuide id={help} onClose={() => setHelping(false)} />, document.body)}
    </dialog>
  );
}
