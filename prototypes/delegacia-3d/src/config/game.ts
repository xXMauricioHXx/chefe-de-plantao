// PROTOTYPE - NOT FOR PRODUCTION
/** Câmera, medidas e cores. 1 unidade = 1 metro = 1 tile. As salas ficam em zones.ts. */
export const CONFIG = {
  camera: {
    /** Isométrico verdadeiro: atan(1/√2) = 35,26°. */
    elevationDeg: (Math.atan(1 / Math.sqrt(2)) * 180) / Math.PI,
    distance: 90,
    near: 0.1,
    far: 250,
    /** Zoom = quantos metros cabem na largura da tela. */
    viewWidth: { start: 26, min: 9, max: 36 },
    start: { x: 13, z: 30 },
    wheelStep: 0.0012,
    /** Inércia: maior = para mais rápido (1/s). */
    inertiaDecay: 6,
    /** Soltar o dedo parado por mais que isto (ms) não gera inércia. */
    flickWindowMs: 60,
    /** Velocidade com que os limites acompanham o mapa ao crescer (1/s). */
    boundsEase: 3,
    /** Velocidade para ir até uma sala mostrada no mapa (1/s). */
    focusEase: 5,
  },
  wall: {
    /** Paredes da frente da sala (sul e leste). Em teste com 2 m; com 1,2 m elas não tapam o interior. Cada parede esconde uma faixa de chão igual à própria altura. */
    height: 2,
    /** Paredes do fundo da sala (norte e oeste). */
    back: 2,
    /** Grades e divisórias das celas (antes do teste, 1,5 m). */
    inner: 2,
    thickness: 0.2,
    /** Borda clara no topo. */
    cap: 0.06,
  },
  floorHeight: 0.05,
  hoardingHeight: 1,
  /** Toque que andou mais que isto (px) é arrasto, não clique. */
  tapSlopPx: 8,
  /** `scale` deixa o boneco com 1,7 m, na medida de portas e balcões; `seatedDrop` = quanto o quadril desce ao sentar, antes da escala. */
  person: { scale: 1.08, seatedDrop: 0.18 },
  /** Cores medidas na imagem de referência. As de cada sala ficam em zones.ts. */
  colors: {
    ground: '#746e67',
    sidewalk: '#cec3b5',
    grass: '#8eb35d',
    line: '#eee5d6',
    wallCap: '#eee5d6',
    bars: '#595654',
    door: '#876446',
    locked: '#a38f79',
    hoarding: '#df884b',
    hoardingAlt: '#eee5d6',
    counter: '#39444f',
    counterTop: '#d9b98d',
    chair: '#3f5f75',
  },
  debug: { walkable: '#22c55e', wall: '#e11d48', locked: '#facc15' },
} as const;
