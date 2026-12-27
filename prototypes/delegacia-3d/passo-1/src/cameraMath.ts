// PROTOTYPE - NOT FOR PRODUCTION
/** Contas da câmera isométrica, sem Three.js, para poderem ser testadas. */

export interface Ground { x: number; z: number }
export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

const DIAGONAL = Math.SQRT1_2;

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Limite rígido do ponto que a câmera olha. */
export function clampToBounds(p: Ground, b: Bounds): Ground {
  return { x: clamp(p.x, b.minX, b.maxX), z: clamp(p.z, b.minZ, b.maxZ) };
}

/**
 * Converte um deslocamento na tela (px, y para baixo) em deslocamento no chão.
 * @param pxPerMeter zoom da câmera ortográfica
 * @param elevation inclinação da câmera em radianos
 */
export function screenToGround(dx: number, dy: number, pxPerMeter: number, elevation: number): Ground {
  const right = dx / pxPerMeter;
  const down = dy / pxPerMeter / Math.sin(elevation);
  return { x: (right + down) * DIAGONAL, z: (down - right) * DIAGONAL };
}

/** Posição da câmera em relação ao ponto que ela olha (giro de 45°). */
export function cameraOffset(distance: number, elevation: number): [number, number, number] {
  const flat = distance * Math.cos(elevation) * DIAGONAL;
  return [flat, distance * Math.sin(elevation), flat];
}

/**
 * Novo alvo para que o ponto do chão sob o dedo fique parado durante o zoom.
 * `px`/`py` são medidos a partir do centro da tela.
 */
export function zoomTarget(
  target: Ground, px: number, py: number, oldZoom: number, newZoom: number, elevation: number,
): Ground {
  const before = screenToGround(px, py, oldZoom, elevation);
  const after = screenToGround(px, py, newZoom, elevation);
  return { x: target.x + before.x - after.x, z: target.z + before.z - after.z };
}

/** Posição e direção de quem vai e volta por um caminho, após `distance` metros. */
export function walkPath(path: readonly Ground[], distance: number): Ground & { angle: number } {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.z - path[i].z));
  const total = lengths.reduce((a, b) => a + b, 0);
  if (total === 0) return { ...path[0], angle: 0 };
  const lap = distance % (2 * total);
  const returning = lap > total;
  let left = returning ? 2 * total - lap : lap;
  let i = 0;
  while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
  const a = path[i];
  const b = path[i + 1];
  const t = lengths[i] === 0 ? 0 : left / lengths[i];
  const dir = returning ? -1 : 1;
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    angle: Math.atan2((b.x - a.x) * dir, (b.z - a.z) * dir),
  };
}
