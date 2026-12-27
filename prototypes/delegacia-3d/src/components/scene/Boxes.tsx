// PROTOTYPE - NOT FOR PRODUCTION
import { useLayoutEffect, useRef } from 'react';
import { Color, type InstancedMesh, Object3D } from 'three';

/** Caixa: x/z no centro, y na base. */
export interface Box { x: number; y: number; z: number; w: number; h: number; d: number; color: string }

const helper = new Object3D();
const color = new Color();

export interface BoxesProps {
  boxes: readonly Box[];
  opacity?: number;
  shadows?: boolean;
  /** 0 = brilhante, 1 = fosco. */
  roughness?: number;
  /** `cylinder` desenha um cilindro em pé dentro de cada caixa. */
  shape?: 'box' | 'cylinder';
}

/** Várias caixas ou cilindros em uma única chamada de desenho. */
export function Boxes({ boxes, opacity = 1, shadows = true, roughness = 0.9, shape = 'box' }: BoxesProps) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    boxes.forEach((b, i) => {
      helper.position.set(b.x, b.y + b.h / 2, b.z);
      helper.scale.set(b.w, b.h, b.d);
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
      mesh.setColorAt(i, color.set(b.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [boxes]);
  if (boxes.length === 0) return null;
  // raycast desligado: só os tapumes recebem clique.
  return (
    <instancedMesh key={boxes.length} ref={ref} args={[undefined, undefined, boxes.length]}
      renderOrder={opacity < 1 ? 2 : 0} castShadow={shadows} receiveShadow={shadows} frustumCulled={false} raycast={() => null}>
      {shape === 'box' ? <boxGeometry /> : <cylinderGeometry args={[0.5, 0.5, 1, 8]} />}
      <meshStandardMaterial roughness={roughness} transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} />
    </instancedMesh>
  );
}
