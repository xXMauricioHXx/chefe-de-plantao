// PROTOTYPE - NOT FOR PRODUCTION
/** Sons do jogo. Cada um é uma sequência de arquivos de `assets/sounds`: quando entra (s) e o volume, de 0 a 1. */
export interface SoundPart { file: string; at: number; volume: number }
const part = (file: string, at: number, volume: number): SoundPart => ({ file, at, volume });

/** Do mais ao menos importante: se vários acontecem juntos, só o primeiro desta lista toca. */
export const SOUNDS = {
  // Prisão, de chefão ou não: a porta da cela bate.
  boss: [part('door-slam', 0, 0.5)],
  caught: [part('door-slam', 0, 0.5)],
  // Missão com tela de prêmio, do topo ou do dia. Caso concluído é o de baixo.
  mission: [part('mission-complete', 0, 0.4)],
  success: [part('success', 0, 0.4)],
  fail: [part('error', 0, 0.45)],
  phone: [part('old-phone', 0, 0.35)],
  built: [part('obra-pronta', 0, 0.4)],
  // Equipe que sai para chamado ou patrulha. Curta e baixa, para não passar por uma de verdade na rua.
  siren: [part('siren', 0, 0.3)],
  // Equipe que sai para uma etapa de caso ou captura.
  radio: [part('scratch_005', 0, 0.35), part('toggle_002', 0.3, 0.3)],
  coins: [part('coins', 0, 0.5)],
  buy: [part('coins', 0, 0.5)],
  denied: [part('error', 0, 0.3)],
  // Qualquer clique com o computador da Sala do Chefe aberto, no lugar do toque.
  mouse: [part('mouse-click', 0, 0.5)],
  // Abrir uma tela soa como um toque, também quando se toca no mapa. Fechar não tem som próprio: acontece demais.
  open: [part('select', 0, 0.3)],
  tap: [part('select', 0, 0.3)],
} as const satisfies Record<string, readonly SoundPart[]>;

export type SoundId = keyof typeof SOUNDS;
export const SOUND_IDS = Object.keys(SOUNDS) as SoundId[];

/** Música de fundo, em `assets/music`. `length` (s) é o trecho que toca, com o eco do final e sem o silêncio que o mp3 põe nas pontas; `gap` (s) é a pausa até ela recomeçar; `fadeIn` (s) é o tempo que ela leva, a cada volta, para subir do silêncio até `volume`. */
export const MUSIC = { file: 'background-music', volume: 0.06, length: 30, gap: 3, fadeIn: 8 } as const;

/** Espera (ms) para juntar o que um mesmo toque causou e escolher um som só. */
export const SOUND_GATHER_MS = 30;
