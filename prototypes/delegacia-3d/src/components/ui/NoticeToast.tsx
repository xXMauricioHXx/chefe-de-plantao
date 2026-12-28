// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect } from 'react';
import { useNoticeStore } from '../../store/noticeStore.ts';
import { useTutorialStore } from '../../store/tutorialStore.ts';
import { GameIcon } from './GameIcon.tsx';
import { rewardText } from './labels.ts';

const VISIBLE_SECONDS = 5;

/** Mini-relatório de chamados e patrulhas. Um por vez; tocar fecha. Com um painel aberto, o tempo não corre; durante uma fala da secretária, espera a vez. */
export function NoticeToast() {
  const notice = useNoticeStore((s) => s.notices[0]);
  const dismiss = useNoticeStore((s) => s.dismissNotice);
  const waiting = useTutorialStore((s) => s.activeStepId !== null);
  const id = waiting ? undefined : notice?.id;
  useEffect(() => {
    if (id === undefined) return;
    let seconds = 0;
    const timer = setInterval(() => {
      if (!document.querySelector('dialog[open]') && ++seconds >= VISIBLE_SECONDS) dismiss(id);
    }, 1000);
    return () => clearInterval(timer);
  }, [id, dismiss]);
  return (
    <div className="mt-auto" role="status">
      {/* O lugar do aviso fica: é ele que empurra a barra inferior para o pé da tela. */}
      {notice && !waiting && (
        <button key={notice.id} className="notice" onClick={() => dismiss(notice.id)}>
          <GameIcon name={notice.icon} className="size-9 text-2xl" />
          <span>
            <b>{notice.title}</b>
            <small>{notice.text}</small>
            {notice.reward && <small className="gain">{rewardText(notice.reward)}</small>}
          </span>
        </button>
      )}
    </div>
  );
}
