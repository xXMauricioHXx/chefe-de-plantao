// PROTOTYPE - NOT FOR PRODUCTION
import { useMemo } from 'react';
import { Object3D } from 'three';
import { FLEET_YARD, GRID } from '../../config/zones.ts';

/** Meia largura da área com sombra (m): cobre a grade e o pátio da frota vistos pela luz. */
const SHADOW_REACH = 36;

/**
 * Luz de miniatura: céu frio, chão quente e um sol lateral que dá volume.
 * O sol vem da esquerda da tela: vindo do lado da câmera (x positivo), as sombras cairiam atrás dos objetos.
 * Sem correção de tom (Canvas `flat`), as intensidades são altas para manter as cores da paleta.
 */
export function SceneLighting() {
  const target = useMemo(() => {
    const o = new Object3D();
    o.position.set((GRID.xStart + FLEET_YARD.bounds.xEnd) / 2, 0, (GRID.zStart + GRID.zEnd) / 2);
    o.updateMatrixWorld();
    return o;
  }, []);
  return (
    <>
      <hemisphereLight args={['#e8f1ff', '#c4b8a8', 1.9]} />
      <directionalLight
        target={target} position={[target.position.x - 18, 28, target.position.z + 16]} color="#fff6e5" intensity={2} castShadow
        shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} shadow-normalBias={0.06}
        shadow-camera-left={-SHADOW_REACH} shadow-camera-right={SHADOW_REACH}
        shadow-camera-top={SHADOW_REACH} shadow-camera-bottom={-SHADOW_REACH}
        shadow-camera-near={1} shadow-camera-far={90}
      />
    </>
  );
}
