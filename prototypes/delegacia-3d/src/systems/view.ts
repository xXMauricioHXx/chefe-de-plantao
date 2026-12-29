// PROTOTYPE - NOT FOR PRODUCTION
/** O pedaço do mundo que está na tela. A câmera escreve a cada quadro; quem anima pergunta e, fora da vista, não gasta nada. */
import { CONFIG } from '../config/game.ts';

const ELEVATION = (CONFIG.camera.elevationDeg * Math.PI) / 180;
const [SIN, COS] = [Math.sin(ELEVATION), Math.cos(ELEVATION)];
/** Altura de uma pessoa (m): com os pés abaixo da tela, a cabeça ainda aparece. */
const TALL = 1.9;

/** Centro da tela no chão e metade da largura e da altura dela, em metros. Sem câmera (`known` falso), tudo conta como visível. */
export const view = { known: false, x: 0, z: 0, halfWidth: 0, halfHeight: 0 };

/** Verdadeiro se algo do tamanho de uma pessoa em (x, z) aparece, com `margin` metros de folga em volta da tela. */
export function inView(x: number, z: number, margin = 1.5): boolean {
  if (!view.known) return true;
  const dx = x - view.x, dz = z - view.z;
  const right = (dx - dz) * Math.SQRT1_2;
  const down = (dx + dz) * Math.SQRT1_2 * SIN;
  return Math.abs(right) < view.halfWidth + margin && down > -view.halfHeight - margin && down < view.halfHeight + margin + TALL * COS;
}

/** O mesmo, para um objeto da cena, pela posição do último quadro. */
export const isSeen = ({ matrixWorld: { elements: m } }: { matrixWorld: { elements: ArrayLike<number> } }, margin?: number) => inView(m[12], m[14], margin);
