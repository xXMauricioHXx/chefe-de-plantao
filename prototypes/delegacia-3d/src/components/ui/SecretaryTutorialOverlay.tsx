// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { tutorialStep, type TutorialMessage, type TutorialStep } from '../../config/tutorialSteps.ts';
import { useTutorialStore } from '../../store/tutorialStore.ts';
import { useTopDialog } from './dialogStack.ts';
import { GameIcon } from './GameIcon.tsx';
import { SecretaryPortrait } from './SecretaryPortrait.tsx';
import { useTutorialEvents } from './useTutorialTriggers.ts';

const MARGIN = 8;
/** Espaço entre o balão e o destaque, e o espaço que a mão ocupa. */
const GAP = 14;
const HAND = 44;
/** Altura da barra inferior, que o balão sem destaque não cobre. */
const NAV = 80;
/** Tempo que um destaque pode faltar, enquanto uma tela abre, antes de a secretária procurar onde o jogador está (ms). */
const PATIENCE = 500;

/** `**assim**` vira negrito. */
const rich = (text: string) => text.split('**').map((part, i) => (i % 2 ? <strong key={i} className="font-extrabold text-[#ffd24a]">{part}</strong> : part));

interface Target { element: HTMLElement; rect: DOMRect; enabled: boolean }

/**
 * O elemento destacado, se estiver à vista. Entre vários iguais, o primeiro que aceita toque. Um que ficou fora da parte que rola é trazido para ela,
 * mas só com `reveal`: se cada consulta rolasse, a do próximo destaque brigaria com a do atual.
 */
function findTarget(root: ParentNode, id: string | undefined, reveal: boolean): Target | null {
  if (!id) return null;
  let found: Target | null = null;
  for (const element of root.querySelectorAll<HTMLElement>(`[data-tutorial-id="${id}"]`)) {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0) continue;
    const enabled = !(element as HTMLButtonElement).disabled;
    if (found && !(enabled && !found.enabled)) continue;
    found = { element, rect, enabled };
    if (enabled) break;
  }
  if (!found) return null;
  const { element, rect } = found;
  const scroll = element.closest('.body');
  if (scroll && !reveal) return found;
  if (scroll) {
    const view = scroll.getBoundingClientRect();
    if (rect.top < view.top - 1 || rect.bottom > view.bottom + 1) {
      scroll.scrollTop += rect.top - view.top - Math.max(8, (view.height - rect.height) / 2);
      found.rect = element.getBoundingClientRect();
    }
  }
  const r = found.rect;
  return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth ? found : null;
}

/** Topo do balão e lado da mão: `up` aponta para cima, por baixo do destaque. */
function layout(position: TutorialMessage['position'], target: DOMRect | null, height: number, inDialog: boolean, tap: boolean) {
  const lowest = innerHeight - height - MARGIN;
  if (target) {
    const roomBelow = innerHeight - target.bottom >= HAND;
    // A mão fica do lado oposto ao balão; se ali não couber, entre os dois.
    const above = { top: target.top - (tap && !roomBelow ? HAND + 6 : GAP) - height, hand: roomBelow ? 'up' : 'down' } as const;
    const below = { top: target.bottom + (tap ? HAND + 6 : GAP), hand: 'up' } as const;
    const order = position === 'bottom' ? [below, above] : [above, below];
    const fit = order.find(({ top }) => top >= MARGIN && top <= lowest);
    if (fit) return fit;
  }
  const top = position === 'center' ? (innerHeight - height) / 2 : position === 'top' ? MARGIN : lowest - (inDialog ? 0 : NAV);
  return { top, hand: 'up' } as const;
}

function Balloon({ step, dialog }: { step: TutorialStep; dialog: HTMLElement | null }) {
  const { currentMessageIndex: index, nextMessage, goToMessage, skipStep } = useTutorialStore();
  const all = useRef<HTMLDivElement>(null);
  const balloon = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const message = step.messages[index];
  const guided = message.advance === 'tap' || message.advance === 'ready';
  useEffect(() => {
    const root = dialog ?? document.body;
    const find = (i: number) => findTarget(root, step.messages[i]?.highlightTarget, i === index);
    let frame = 0;
    const since = performance.now();
    let seenAt = since;
    // O destaque pode rolar, crescer ou sair da tela: acompanha a cada quadro.
    const place = (now: number) => {
      frame = requestAnimationFrame(place);
      const target = find(index);
      if (message.advance === 'ready' && find(index + 1)?.enabled) return goToMessage(index + 1);
      if (target || !message.highlightTarget) seenAt = now;
      const lost = now - seenAt > PATIENCE;
      if (lost) {
        // O jogador se adiantou ou voltou: segue para a fala mais próxima que tem o que mostrar aqui.
        const others = step.messages.map((_, i) => i).filter((i) => i !== index && step.messages[i].highlightTarget && find(i));
        const to = others.find((i) => i > index) ?? others.at(-1);
        if (to !== undefined) return goToMessage(to);
      }
      // Fora da tela em que a fala faz sentido, espera calada.
      const home = (step.trigger === 'screen') === (dialog !== null);
      const visible = target !== null || (home && (!message.highlightTarget || lost));
      if (!all.current || !balloon.current || !ring.current || !hand.current || !button.current) return;
      all.current.style.visibility = visible ? 'visible' : 'hidden';
      const tap = guided && !!target?.enabled;
      // Sem nada que possa ser tocado, o botão volta: ninguém fica preso.
      button.current.hidden = tap;
      ring.current.hidden = !target;
      ring.current.classList.toggle('tap', tap);
      hand.current.hidden = !tap;
      const r = target?.rect ?? null;
      const at = layout(message.position, r, balloon.current.offsetHeight, dialog !== null, tap);
      balloon.current.style.top = `${at.top}px`;
      if (!r) return;
      Object.assign(ring.current.style, { left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px` });
      (hand.current.firstElementChild as HTMLElement).style.transform = at.hand === 'up' ? '' : 'rotate(180deg)';
      hand.current.style.setProperty('--poke', at.hand === 'up' ? '-8px' : '8px');
      Object.assign(hand.current.style, { left: `${r.left + r.width / 2 - 20}px`, top: `${at.hand === 'up' ? r.bottom + 6 : r.top - HAND - 2}px` });
    };
    frame = requestAnimationFrame(place);
    // O toque segue normalmente até o botão; aqui só se percebe que ele aconteceu.
    const onClick = (e: MouseEvent) => {
      const target = message.advance === 'ready' ? null : find(index);
      if (!target?.enabled || balloon.current?.contains(e.target as Node)) return;
      const { left, right, top, bottom } = target.rect;
      // Pela posição também: a marca de uma sala não recebe o toque, quem recebe é o mapa embaixo dela.
      const inside = e.clientX >= left && e.clientX <= right && e.clientY >= top && e.clientY <= bottom;
      if (inside || target.element.contains(e.target as Node)) nextMessage();
    };
    document.addEventListener('click', onClick, true);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('click', onClick, true); };
  }, [dialog, step, index, message, guided, nextMessage, goToMessage]);
  const last = index + 1 === step.messages.length;
  return (
    <div ref={all} style={{ visibility: 'hidden' }} className="pointer-events-none fixed inset-0 z-50">
      <div ref={ring} hidden className="tutorial-ring fixed" />
      <div ref={hand} hidden aria-hidden className="tutorial-hand fixed"><GameIcon name="point_up" className="size-10" /></div>
      <div ref={balloon} role="status" aria-label={step.speakerName}
        className="tutorial-balloon pointer-events-auto fixed left-1/2 flex w-[min(364px,calc(100vw-16px))] -translate-x-1/2 gap-2.5 rounded-2xl border-2 border-[#ffd24a] bg-[#1c2a40] p-2.5 text-left text-[#f3f5f8] shadow-[0_4px_16px_#000a]">
        <SecretaryPortrait className="size-14 shrink-0 rounded-xl border-2 border-white/80" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between">
            <span className="text-[13px] leading-5 font-extrabold text-[#9cc4e8]">{step.speakerName}</span>
            {/* after: alvo de toque maior que o desenho. */}
            <button className="relative h-5 min-h-0 bg-transparent px-1 text-xs leading-5 font-normal text-[#f3f5f8] underline opacity-80 after:absolute after:-inset-x-2 after:-inset-y-3" onClick={skipStep}>Pular</button>
          </div>
          <div className="mt-0.5 text-sm leading-5">{rich(message.text)}</div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-xs opacity-80">{step.messages.length > 1 && `${index + 1} de ${step.messages.length}`}</span>
            <button ref={button} className="relative h-9 min-h-0 rounded-lg bg-[#3d7a2a] px-4 text-sm font-extrabold text-white after:absolute after:-inset-1" onClick={nextMessage}>{last ? 'Entendi' : 'Próximo →'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A secretária fala por cima do mapa ou do painel aberto. Um `<dialog>` cobre tudo o que está fora dele, então o balão é desenhado dentro do painel de cima. */
export function SecretaryTutorialOverlay() {
  useTutorialEvents();
  const id = useTutorialStore((s) => s.activeStepId);
  const dialog = useTopDialog();
  if (!id) return null;
  return createPortal(<Balloon key={id} step={tutorialStep(id)} dialog={dialog} />, dialog ?? document.body);
}
