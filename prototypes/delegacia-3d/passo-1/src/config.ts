// PROTOTYPE - NOT FOR PRODUCTION
/** Medidas e limites do whitebox. 1 unidade = 1 metro. */
export const CONFIG = {
  camera: {
    /** Isométrico verdadeiro: atan(1/√2) = 35,26°. */
    elevationDeg: (Math.atan(1 / Math.sqrt(2)) * 180) / Math.PI,
    /** Alternativa para comparar no painel. */
    altElevationDeg: 30,
    distance: 90,
    near: 0.1,
    far: 250,
    /** Zoom = quantos metros cabem na largura da tela. */
    viewWidth: { start: 24, min: 9, max: 36 },
    start: { x: 1.5, z: 1.5 },
    /** O centro da tela nunca sai deste retângulo do chão. */
    bounds: { minX: -8, maxX: 22, minZ: -25, maxZ: 14 },
    wheelStep: 0.0012,
    /** Inércia: maior = para mais rápido (1/s). */
    inertiaDecay: 6,
    /** Soltar o dedo parado por mais que isto (ms) não gera inércia. */
    flickWindowMs: 60,
  },
  person: { height: 1.7, width: 0.5, depth: 0.36, headSize: 0.4, seatedDrop: 0.45 },
  /** Ajustes do painel. */
  tuning: {
    personScale: { start: 1, min: 0.8, max: 2, step: 0.05 },
    wallHeight: { start: 1.9, min: 0.2, max: 3, step: 0.1 },
  },
  wallThickness: 0.2,
  floorHeight: 0.05,
  colors: {
    background: '#8b9097',
    asphalt: '#8b9097',
    sidewalk: '#b9bcc0',
    grass: '#9fb894',
    wall: '#e4e4e2',
    floor: '#d2d0ca',
    corridor: '#c6c8cb',
    cellFloor: '#a9adb2',
    furniture: '#8f9499',
    counter: '#6d7f99',
    chair: '#7f9dbd',
    bars: '#5a6068',
    line: '#dfe1e3',
    car: '#4a5568',
    bus: '#cfd6df',
    skin: '#e0b48f',
    police: '#2f5fb3',
    prisoner: '#f07a1f',
    staff: '#f4f4f4',
    civilA: '#3f9b61',
    civilB: '#c9a227',
    civilC: '#9a4f96',
  },
} as const;
