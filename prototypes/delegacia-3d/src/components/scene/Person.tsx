// PROTOTYPE - NOT FOR PRODUCTION
import type { Ref } from 'react';
import { BoxGeometry, BufferAttribute, type BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, type Group, MeshStandardMaterial, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONFIG } from '../../config/game.ts';

const { height, headRadius: R, bodyRadius } = CONFIG.person;
const BODY_HEIGHT = height - R * 1.7;
const body = new CapsuleGeometry(bodyRadius, BODY_HEIGHT - bodyRadius * 2, 4, 12);
const head = new SphereGeometry(R, 12, 10);
const ignoreRay = () => null;
const TOP = height - R;

/** Chapéus: mostram a função e para onde a pessoa olha. `y` a partir do centro da cabeça. */
const HATS = {
  police: { color: '#16233b', y: R * 0.75, geometry: new CylinderGeometry(R * 1.2, R * 1.02, R * 0.6, 12), brim: { color: '#0d1524', geometry: new BoxGeometry(R * 1.5, R * 0.12, R * 0.8), y: R * 0.48, z: R * 1.05 } },
  cook: { color: '#ffffff', y: R * 1.25, geometry: new CylinderGeometry(R * 1.15, R * 0.9, R * 1.5, 12), brim: null },
  nurse: { color: '#ffffff', y: R * 0.9, geometry: new BoxGeometry(R * 1.5, R * 0.6, R * 0.9), brim: { color: '#d23b3b', geometry: new BoxGeometry(R * 0.5, R * 0.4, R * 0.1), y: R * 0.92, z: R * 0.5 } },
  cap: { color: '#a8572a', y: R * 0.75, geometry: new CylinderGeometry(R * 0.85, R * 1.02, R * 0.5, 12), brim: { color: '#8c4520', geometry: new BoxGeometry(R * 1.3, R * 0.12, R * 0.9), y: R * 0.55, z: R * 1.1 } },
  fedora: { color: '#4a4036', y: R * 0.95, geometry: new CylinderGeometry(R * 0.72, R * 0.95, R * 0.8, 12), brim: { color: '#3a3129', geometry: new CylinderGeometry(R * 1.55, R * 1.55, R * 0.12, 14), y: R * 0.55, z: 0 } },
  // Arco por cima da cabeça e microfone na frente da boca.
  headset: { color: '#1f2733', y: R * 0.15, geometry: new BoxGeometry(R * 2.35, R * 0.75, R * 0.55), brim: { color: '#1f2733', geometry: new BoxGeometry(R * 0.35, R * 0.22, R * 0.3), y: -R * 0.4, z: R * 1.1 } },
  goggles: { color: '#5b3a26', y: R * 0.62, geometry: new CylinderGeometry(R * 0.7, R * 1.03, R * 0.75, 12), brim: { color: '#4bb3a7', geometry: new BoxGeometry(R * 1.5, R * 0.4, R * 0.2), y: R * 0.1, z: R * 0.95 } },
} as const;
export type Hat = keyof typeof HATS;

const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
const models = new Map<string, BufferGeometry>();

/** Cópia da peça no lugar dela, com a cor gravada nos vértices. */
function piece(geometry: BufferGeometry, color: string, y: number, z = 0) {
  const copy = geometry.clone().translate(0, y, z);
  const { r, g, b } = new Color(color);
  const count = copy.attributes.position.count;
  copy.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: count }, () => [r, g, b]).flat()), 3));
  return copy;
}

/** Pessoa em uma malha só, para custar uma chamada de desenho. Uma por combinação de roupa e chapéu. */
function modelOf(color: string, hat?: Hat) {
  const key = `${color} ${hat}`;
  const known = models.get(key);
  if (known) return known;
  const pieces = [piece(body, color, BODY_HEIGHT / 2), piece(head, CONFIG.colors.skin, TOP)];
  if (hat) {
    const { brim, ...top } = HATS[hat];
    pieces.push(piece(top.geometry, top.color, TOP + top.y));
    if (brim) pieces.push(piece(brim.geometry, brim.color, TOP + brim.y, brim.z));
  }
  const model = mergeGeometries(pieces);
  models.set(key, model);
  return model;
}

/** Personagem provisório: cápsula, cabeça e, se houver, chapéu. `x`/`z` em tiles. */
export function Person({ color, x, z, hat, ref }: { color: string; x: number; z: number; hat?: Hat; ref?: Ref<Group> }) {
  return (
    <group ref={ref} position={[x + 0.5, CONFIG.floorHeight, z + 0.5]}>
      <mesh geometry={modelOf(color, hat)} material={material} castShadow raycast={ignoreRay} />
    </group>
  );
}
