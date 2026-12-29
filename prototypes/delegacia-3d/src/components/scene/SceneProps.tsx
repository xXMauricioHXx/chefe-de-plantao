// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect, useMemo } from 'react';
import { type BufferGeometry, CanvasTexture, SRGBColorSpace } from 'three';
import { propMaterial } from './propKit.ts';

const ignoreRay = () => null;

/** Malha pronta de cenário. Descarta a geometria quando ela muda ou some. */
export function Props({ geometry }: { geometry: BufferGeometry }) {
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow raycast={ignoreRay} />;
}

export interface Sign { x: number; y: number; z: number; w: number; h: number; rotationY?: number }

/** Placa de madeira com o nome da sala, presa à parede. */
export function WallSign({ text, x, y, z, w, h, rotationY = 0 }: Sign & { text: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [512, Math.round((512 * h) / w)];
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#c99663';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#f6f3ea';
    g.fillRect(16, 16, canvas.width - 32, canvas.height - 32);
    g.fillStyle = '#264f86';
    g.font = '800 82px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, canvas.width / 2, canvas.height / 2 + 4, canvas.width - 60);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [text, w, h]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[x, y, z]} rotation-y={rotationY} raycast={ignoreRay}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={texture} roughness={0.8} />
    </mesh>
  );
}
