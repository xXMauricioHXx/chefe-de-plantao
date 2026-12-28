// PROTOTYPE - NOT FOR PRODUCTION
import { GameIcon } from './GameIcon.tsx';

/** Retrato do chefe, do peito para cima. Quem usa recorta em círculo. */
export const ChiefPortrait = ({ className = '' }: { className?: string }) => <GameIcon name="chief" className={`bg-[#8fc1ea] ${className}`} />;
