// PROTOTYPE - NOT FOR PRODUCTION
/** Quem aparece na cena. A equipe segue o retrato e a profissão de cada um; os demais saem de um elenco fixo por função. */
import type { PersonSpec } from './personGenerator.ts';
import { dress, randomPerson, ROLES, type Build, type PersonRole } from './personPresets.ts';

/** Pessoas diferentes por função. Limita quantas figuras o celular guarda. */
const CAST: Partial<Record<PersonRole, number>> = { civil: 24, detento: 10, patrulha: 8 };
const OTHERS = 6;

type Look = Partial<Omit<PersonSpec, 'colors'>> & { build: Build; role: PersonRole; colors: Partial<PersonSpec['colors']> };
const SKIN = { fair: '#F6CDB0', light: '#F0C08C', tan: '#C98A5A', brown: '#A8683F', dark: '#7D4A2D' };
const HAIR = { black: '#23232B', dark: '#3A241B', brown: '#6E4128', auburn: '#85472D', red: '#C2521F', blond: '#E2B65A', gray: '#A9A9A9', steel: '#7C7F83' };
const COAT = { top: '#B4753B', inner: '#EFE6D2' };
const detective = { role: 'detetive', hat: 'nenhum', tie: false } as const;
const tactical = { role: 'tático', hat: 'nenhum' } as const;
const clerk = { role: 'atendente', top: 'colete social' } as const;
const lab = { role: 'perícia', hat: 'nenhum', glasses: false } as const;

/** Traços tirados de cada retrato. O que falta aqui é sorteado pelo nome. */
const LOOKS: Record<string, Look> = {
  chief: { role: 'chefe', build: 'broad', hairStyle: 'curto', beard: 'nenhuma', top: 'manga longa', hat: 'quepe', colors: { skin: SKIN.fair, hair: HAIR.brown, top: '#234C86' } },

  ana_prado: { role: 'patrulha', build: 'curvy', hairStyle: 'rabo', colors: { skin: SKIN.tan, hair: HAIR.brown } },
  beto_lima: { role: 'patrulha', build: 'broad', hairStyle: 'curto', beard: 'nenhuma', weight: 0.92, colors: { skin: SKIN.fair, hair: HAIR.red } },
  carla_nunes: { role: 'patrulha', build: 'curvy', hairStyle: 'cachos', colors: { skin: SKIN.dark, hair: HAIR.dark } },
  davi_rocha: { role: 'patrulha', build: 'broad', hairStyle: 'raspado', beard: 'bigode', weight: 1.12, colors: { skin: SKIN.dark, hair: HAIR.black } },
  elisa_moura: { role: 'patrulha', build: 'curvy', hairStyle: 'chanel', colors: { skin: SKIN.fair, hair: HAIR.blond } },
  fabio_teles: { role: 'patrulha', build: 'broad', hairStyle: 'raspado', beard: 'cheia', weight: 1.08, colors: { skin: SKIN.brown, hair: HAIR.dark } },
  gina_porto: { role: 'patrulha', build: 'curvy', hairStyle: 'coque', weight: 0.9, colors: { skin: SKIN.light, hair: HAIR.black } },

  hugo_sales: { role: 'atendente', build: 'broad', hairStyle: 'calvo', beard: 'nenhuma', glasses: true, height: 0.95, weight: 1.14, belly: 0.75, colors: { skin: SKIN.fair, hair: HAIR.gray, extra: '#2E74B5' } },
  iris_campos: { ...clerk, build: 'curvy', hairStyle: 'cachos', glasses: true, tie: false, colors: { skin: SKIN.tan, hair: HAIR.auburn, top: '#2E74B5', inner: '#F1EFE8' } },
  joel_viana: { ...clerk, build: 'broad', hairStyle: 'topete', beard: 'nenhuma', weight: 0.9, colors: { skin: SKIN.dark, hair: HAIR.dark, top: '#234C86', inner: '#F1EFE8', extra: '#2E74B5' } },

  karen_dutra: { ...detective, build: 'curvy', hairStyle: 'longo', colors: { skin: SKIN.light, hair: HAIR.black, ...COAT } },
  leo_barreto: { ...detective, build: 'broad', hairStyle: 'topete', beard: 'nenhuma', colors: { skin: SKIN.fair, hair: HAIR.brown, ...COAT } },
  marta_fontes: { ...detective, build: 'curvy', hairStyle: 'crespo', height: 0.94, weight: 1.1, colors: { skin: SKIN.fair, hair: HAIR.gray, ...COAT } },
  nilo_serra: { ...detective, build: 'broad', hairStyle: 'curto', beard: 'nenhuma', glasses: true, colors: { skin: SKIN.light, hair: HAIR.black, ...COAT } },

  olga_reis: { ...tactical, build: 'curvy', hairStyle: 'rabo', colors: { skin: SKIN.tan, hair: HAIR.black } },
  paulo_brandt: { ...tactical, build: 'broad', hairStyle: 'careca', beard: 'cheia', weight: 1.18, colors: { skin: SKIN.fair, hair: '#B98C45' } },
  quesia_lobo: { ...tactical, build: 'curvy', hairStyle: 'coque', colors: { skin: SKIN.dark, hair: HAIR.dark } },
  raul_amaro: { ...tactical, build: 'broad', hairStyle: 'topete', beard: 'cavanhaque', colors: { skin: SKIN.brown, hair: HAIR.dark } },

  silvia_torres: { role: 'chefe', build: 'curvy', hairStyle: 'coque', colors: { skin: SKIN.fair, hair: HAIR.auburn } },
  tomas_galvao: { role: 'chefe', build: 'broad', hairStyle: 'curto', beard: 'cheia', weight: 1.1, colors: { skin: SKIN.dark, hair: HAIR.steel } },
  ursula_vidal: { role: 'chefe', build: 'curvy', hairStyle: 'curto', colors: { skin: SKIN.brown, hair: HAIR.dark } },

  vitor_sampaio: { ...lab, build: 'broad', hairStyle: 'topete', beard: 'nenhuma', goggles: true, colors: { skin: SKIN.fair, hair: HAIR.blond, inner: '#2E74B5' } },
  wanda_freire: { ...lab, build: 'curvy', hairStyle: 'chanel', glasses: true, colors: { skin: SKIN.light, hair: HAIR.black, inner: '#4F9A58' } },

  xavier_falcao: { ...tactical, build: 'broad', hairStyle: 'topete', beard: 'cheia', vest: false, top: 'manga longa', sunglasses: true, epaulets: true, badge: true, weight: 1.08, colors: { skin: SKIN.tan, hair: HAIR.black, top: '#234C86', bottom: '#1B3358' } },
  yara_trovao: { ...tactical, build: 'curvy', hairStyle: 'cachos', vest: false, top: 'manga longa', epaulets: true, badge: true, colors: { skin: SKIN.brown, hair: HAIR.dark, top: '#2E7FCB', bottom: '#1B3358' } },
  zeca_muralha: { ...tactical, build: 'broad', hairStyle: 'raspado', beard: 'nenhuma', top: 'regata', epaulets: true, height: 1.1, weight: 1.3, shoulders: 1.25, belly: 0, colors: { skin: SKIN.fair, hair: HAIR.brown, top: '#4B5B6B' } },
  nina_coruja: { ...tactical, build: 'curvy', hairStyle: 'chanel', vest: false, top: 'manga longa', goggles: true, epaulets: true, badge: true, colors: { skin: SKIN.dark, hair: HAIR.steel, top: '#3B3F72', bottom: '#20233F' } },
};

/** Número fixo para um texto (FNV-1a). */
function seedOf(text: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

function memo(make: (key: string) => PersonSpec) {
  const known = new Map<string, PersonSpec>();
  return (key: string) => {
    let person = known.get(key);
    if (!person) known.set(key, person = make(key));
    return person;
  };
}

function fromLook(id: string): PersonSpec {
  const look = LOOKS[id];
  if (!look) throw new Error(`Funcionário sem aparência: ${id}`);
  const { build, role, colors, ...traits } = look;
  const base = randomPerson(role, seedOf(id), build);
  // Óculos só em quem os usa no retrato.
  return { ...base, glasses: false, ...traits, colors: { ...base.colors, ...colors } };
}

/** O funcionário, com o rosto do retrato e o uniforme da profissão. */
export const staffPerson = memo(fromLook);
/** O funcionário no leito: roupa de paciente, sem chapéu. */
export const patientPerson = memo((id) => dress(staffPerson(id), 'paciente'));
export const chiefPerson = staffPerson('chief');

const extras = memo((key) => {
  const [role, place, color] = key.split('|') as [PersonRole, string, string];
  const person = randomPerson(role, ROLES.indexOf(role) * 1000 + Number(place) + 1);
  return color ? { ...person, colors: { ...person.colors, top: color, bottom: color } } : person;
});
/** Alguém sem nome da função dada. O mesmo `id` dá sempre a mesma pessoa, e números seguidos dão pessoas diferentes. `color` troca a cor da roupa. */
export function personOf(role: PersonRole, id: string, color = ''): PersonSpec {
  const number = /\d+$/.exec(id)?.[0];
  return extras(`${role}|${(number ? Number(number) : seedOf(id)) % (CAST[role] ?? OTHERS)}|${color}`);
}
