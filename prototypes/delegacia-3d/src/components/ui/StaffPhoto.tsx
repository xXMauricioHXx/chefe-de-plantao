// PROTOTYPE - NOT FOR PRODUCTION
import { GameIcon } from './GameIcon.tsx';

/** Nome do retrato do funcionário: `assets/icons/staff_<id>.webp`. */
export const staffIcon = (id: string) => `staff_${id}`;

/** Busto do funcionário, com a base reta: encoste embaixo. */
export const StaffPhoto = ({ id, className }: { id: string; className: string }) => <GameIcon name={staffIcon(id)} className={className} />;
