// PROTOTYPE - NOT FOR PRODUCTION

/** Imagens de `assets/icons`, pelo nome do arquivo: basta pôr uma nova na pasta. */
const IMAGES = Object.fromEntries(Object.entries(import.meta.glob<string>('../../assets/icons/*.webp', { eager: true, import: 'default' }))
  .map(([path, url]) => [path.split('/').at(-1)!.replace('.webp', ''), url]));

/** No lugar de uma imagem que ainda não foi feita. Some sozinho quando o arquivo entra na pasta. */
const STAND_IN: readonly (readonly [prefix: string, icon: string])[] = [['wanted_', 'detainee'], ['staff_', 'officer'], ['item_helicopter', 'room_helipad']];
const imageOf = (name: string) => IMAGES[name] ?? IMAGES[STAND_IN.find(([prefix]) => name.startsWith(prefix))?.[1] ?? ''];

/** Baixa todas junto com o jogo: um painel não abre com o lugar do ícone vazio. A lista segura as imagens na memória. */
export const preloaded = Object.values(IMAGES).map((src) => Object.assign(new Image(), { src }));

/** Ícone do jogo pelo nome: imagem ou, para o que ainda não tem, o próprio emoji. `label` = o que o leitor de tela diz. */
export function GameIcon({ name, label, className = '' }: { name: string; label?: string; className?: string }) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  const image = imageOf(name);
  if (image) return <img {...a11y} alt={label ?? ''} src={image} draggable={false} decoding="sync" className={`max-w-none shrink-0 object-contain ${className}`} />;
  return <span {...a11y} className={`grid place-items-center leading-none ${className}`}>{name}</span>;
}

/** Ícone no meio de um texto, da altura da letra. */
export const InlineIcon = ({ name, label }: { name: string; label?: string }) => <GameIcon name={name} label={label} className="mr-0.5 inline-block size-[1.35em] align-[-0.3em]" />;
