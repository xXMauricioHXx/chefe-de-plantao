// PROTOTYPE - NOT FOR PRODUCTION
import { TREES } from '../../config/waypoints.ts';

const ignoreRay = () => null;

/** Árvores facetadas do pátio: tronco e duas copas. */
export function Trees() {
  return TREES.map(({ x, z }, i) => (
    <group key={`${x},${z}`} position={[x + 0.5, 0, z + 0.5]} rotation-y={i * 1.3} scale={1 - i * 0.08}>
      <mesh position-y={0.45} castShadow raycast={ignoreRay}>
        <cylinderGeometry args={[0.1, 0.15, 0.9, 6]} />
        <meshStandardMaterial color="#7a5638" roughness={1} />
      </mesh>
      <mesh position-y={1.35} castShadow raycast={ignoreRay}>
        <icosahedronGeometry args={[0.72, 0]} />
        <meshStandardMaterial color="#6f9e45" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[0.12, 1.95, 0.05]} castShadow raycast={ignoreRay}>
        <icosahedronGeometry args={[0.46, 0]} />
        <meshStandardMaterial color="#86b657" roughness={0.95} flatShading />
      </mesh>
    </group>
  ));
}
