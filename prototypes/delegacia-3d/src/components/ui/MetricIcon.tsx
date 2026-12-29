// PROTOTYPE - NOT FOR PRODUCTION
import {
  Ambulance, Armchair, Banknote, Bandage, BedDouble, BicepsFlexed, BookOpen, CarFront, CircleUserRound, Dumbbell, Files, Flame, Footprints, Grid3x3, Hourglass, MessagesSquare,
  Mic, Moon, Package, Phone, Search, Shield, Siren, SquareParking, Stamp, Star, Store, Target, Timer, TowerControl, Vault, Wrench, Zap, type LucideIcon,
} from 'lucide-react';

/** Símbolos simples dos números de cada sala. Os desenhos coloridos ficam só para os itens. */
const GLYPHS = {
  time: Timer, wait: Hourglass, night: Moon, cash: Banknote, bolt: Zap, strength: BicepsFlexed, target: Target, impact: Flame, reputation: Star, clue: Search, chat: MessagesSquare,
  seizure: Package, siren: Siren, workshop: Wrench, bandage: Bandage, ambulance: Ambulance, officer: CircleUserRound, chair: Armchair, counter: Store, desk: Files, bed: BedDouble,
  book: BookOpen, vest: Shield, dumbbell: Dumbbell, treadmill: Footprints, stamp: Stamp, vault: Vault, car: CarFront, parking: SquareParking, cell: Grid3x3, mic: Mic, antenna: TowerControl, phone: Phone,
} satisfies Record<string, LucideIcon>;
export type Glyph = keyof typeof GLYPHS;

/** Símbolo na cor da sala. */
export function MetricIcon({ name, className }: { name: Glyph; className: string }) {
  const Icon = GLYPHS[name];
  return <Icon aria-hidden className={`shrink-0 text-(--accent) ${className}`} strokeWidth={2.25} fill="currentColor" fillOpacity={0.18} />;
}
