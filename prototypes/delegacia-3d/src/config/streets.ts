// PROTOTYPE - NOT FOR PRODUCTION
/** Ruas em volta da delegacia, em metros. Só visual: nenhum NPC e nenhuma regra usa isto. */
export interface Road { from: number; to: number }

/** Ruas que correm de norte a sul (faixa em x). */
export const WEST_ROAD: Road = { from: -18, to: -10 };
/** Longe do ponto em que as viaturas entram em cena (x 50 e 60). */
export const EAST_ROAD: Road = { from: 62, to: 70 };
/** Ruas que correm de oeste a leste (faixa em z). */
export const NORTH_ROAD: Road = { from: -23, to: -15 };
/** A faixa ao lado da delegacia, até `POLICE_LANE_END`, é só das viaturas e do ônibus. */
export const SOUTH_ROAD: Road = { from: 48.5, to: 60 };
export const POLICE_LANE_END = 53;

/** Até onde a cidade vai: além do que a câmera alcança com o maior afastamento. */
export const CITY = { xStart: -66, xEnd: 104, zStart: -70, zEnd: 110 } as const;
/** Da borda do cruzamento até onde a frente do carro para, depois da faixa de pedestres. */
export const STOP_GAP = 3;

export interface Lane { axis: 'x' | 'z'; at: number; dir: 1 | -1; cars: number }
/** Mão da direita. */
export const LANES: readonly Lane[] = [
  { axis: 'x', at: 54.8, dir: -1, cars: 5 }, { axis: 'x', at: 58.2, dir: 1, cars: 5 },
  { axis: 'x', at: -21, dir: -1, cars: 3 }, { axis: 'x', at: -17, dir: 1, cars: 3 },
  { axis: 'z', at: -16, dir: 1, cars: 3 }, { axis: 'z', at: -12, dir: -1, cars: 3 },
  { axis: 'z', at: 64, dir: 1, cars: 2 }, { axis: 'z', at: 68, dir: -1, cars: 2 },
];

export const TRAFFIC = {
  speed: 9, accel: 6, brake: 7,
  /** Espaço entre carros parados (m). */
  gap: 1.6,
  /** Segundos de verde para as ruas leste-oeste e norte-sul, e de vermelho para todos entre um e outro. */
  green: { x: 10, z: 7 }, allRed: 2,
  /** Viatura ou ônibus a esta distância do cruzamento oeste faz esperar quem quer atravessar a faixa deles. */
  yieldDistance: 42,
} as const;
