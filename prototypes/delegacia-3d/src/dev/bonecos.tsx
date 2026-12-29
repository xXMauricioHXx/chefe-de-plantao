// PROTOTYPE - NOT FOR PRODUCTION
/** Página de desenvolvimento para criar bonecos: http://localhost:5173/bonecos.html */
import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { STAFF } from '../config/staff.ts';
import { chiefPerson, staffPerson } from '../components/scene/cast.ts';
import { FigureBody } from '../components/scene/LowPolyPerson.tsx';
import { EXTRAS, generatePerson, OPTIONS, RANGES, type PersonSpec } from '../components/scene/personGenerator.ts';
import { disposeFigure, makeFigure } from '../components/scene/personMesh.ts';
import { parseSpec, randomPerson, ROLES, type PersonRole } from '../components/scene/personPresets.ts';
import './bonecos.css';

type Pose = 'parado' | 'trabalhando' | 'andando' | 'sentado';
const POSES: readonly Pose[] = ['parado', 'trabalhando', 'andando', 'sentado'];
/** Pixels por metro do mapa no zoom comum do jogo, para conferir se o boneco se lê de longe. */
const GAME_ZOOM = 26;
const ORIGIN: [number, number, number] = [0, 0, 0];
const STORE = 'bonecos-guardados';
const OPTION_LABELS: Record<keyof typeof OPTIONS, string> = { hairStyle: 'Cabelo', beard: 'Barba', top: 'Em cima', bottom: 'Embaixo', hat: 'Na cabeça' };
const EXTRA_LABELS: Record<(typeof EXTRAS)[number], string> = { glasses: 'Óculos', sunglasses: 'Óculos escuros', goggles: 'Óculos na testa', epaulets: 'Dragonas', vest: 'Colete', belt: 'Cinto', badge: 'Distintivo', tie: 'Gravata', stethoscope: 'Estetoscópio', apron: 'Avental' };
const COLOR_LABELS: Record<keyof PersonSpec['colors'], string> = { skin: 'Pele', hair: 'Cabelo', top: 'Em cima', bottom: 'Embaixo', shoes: 'Sapatos', inner: 'Camisa de dentro', hat: 'Chapéu', extra: 'Gravata e colete' };
const keysOf = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
const newSeed = () => Math.floor(Math.random() * 1e6);

function Person({ spec, pose, x = 0, z = 0 }: { spec: PersonSpec; pose: Pose; x?: number; z?: number }) {
  const figure = useMemo(() => makeFigure(generatePerson(spec), spec.colors), [spec]);
  useEffect(() => () => disposeFigure(figure), [figure]);
  return (
    <group position={[x, 0, z]}>
      <FigureBody figure={figure} position={ORIGIN} isWalking={pose === 'andando'} isWorking={pose === 'trabalhando'} isSeated={pose === 'sentado'} walkSpeed={1.3} />
      {pose === 'sentado' && <mesh position={[0, 0.17, -0.08]} castShadow receiveShadow><boxGeometry args={[0.5, 0.34, 0.42]} /><meshStandardMaterial color="#8a8f98" /></mesh>}
    </group>
  );
}

function readSaved(): { name: string; spec: PersonSpec }[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    return Array.isArray(raw) ? raw.flatMap((r) => { const spec = parseSpec(JSON.stringify(r?.spec ?? null)); return spec ? [{ name: String(r.name), spec }] : []; }) : [];
  } catch { return []; }
}

function App() {
  const [role, setRole] = useState<PersonRole>('patrulha');
  const [spec, setSpec] = useState(() => randomPerson('patrulha', 7));
  const [pose, setPose] = useState<Pose>('parado');
  const [group, setGroup] = useState<number | 'equipe' | null>(null);
  const [far, setFar] = useState(false);
  const [saved, setSaved] = useState(readSaved);
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const change = (part: Partial<PersonSpec>) => setSpec((s) => ({ ...s, ...part }));
  const store = (list: typeof saved) => { setSaved(list); localStorage.setItem(STORE, JSON.stringify(list)); };
  const crowd = useMemo(() => (group === null ? null : group === 'equipe'
    ? [chiefPerson, ...STAFF.map((m) => staffPerson(m.id))].map((p, i) => ({ r: `equipe ${i}`, n: 0, i, spec: p }))
    : ROLES.flatMap((r, i) => [0, 1].map((n) => ({ r, n, i, spec: randomPerson(r, group + i * 31 + n * 977) })))), [group]);
  const triangles = useMemo(() => generatePerson(spec).index.length / 3, [spec]);
  const target: [number, number, number] = [0, crowd ? 0.7 : 0.85, 0];
  return (
    <div className="app">
      <main className="stage">
        <Canvas key={`${crowd !== null} ${far}`} orthographic shadows camera={{ position: [6, crowd ? 7 : 4.2, 9], zoom: far ? GAME_ZOOM : Math.min(innerWidth / (crowd ? 15 : 1.6), innerHeight * (innerWidth <= 760 ? 0.5 : 1) / (crowd ? 8 : 2.5)), near: 0.1, far: 200 }}>
          <hemisphereLight args={['#ffffff', '#a59a84', 1.7]} />
          <directionalLight position={[4, 8, 6]} intensity={2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={6} shadow-camera-bottom={-6} />
          <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[200, 200]} /><meshStandardMaterial color="#d8c9a8" /></mesh>
          {crowd ? crowd.map((c) => <Person key={`${c.r} ${c.n}`} spec={c.spec} pose={pose} x={((c.i % 7) - 3) * 1.25} z={Math.floor(c.i / 7) * (group === 'equipe' ? 1.5 : 3) + c.n * 1.4 - 2.2} />) : <Person spec={spec} pose={pose} />}
          <OrbitControls target={target} enablePan={crowd !== null} maxPolarAngle={1.5} minZoom={15} maxZoom={700} />
        </Canvas>
        <div className="bar">
          {POSES.map((p) => <button key={p} aria-pressed={p === pose} onClick={() => setPose(p)}>{p[0].toUpperCase() + p.slice(1)}</button>)}
          <button aria-pressed={far} onClick={() => setFar(!far)}>Tamanho do jogo</button>
          <button aria-pressed={typeof group === 'number'} onClick={() => setGroup(typeof group === 'number' ? null : newSeed())}>Ver a turma toda</button>
          <button aria-pressed={group === 'equipe'} onClick={() => setGroup(group === 'equipe' ? null : 'equipe')}>Ver a equipe</button>
          {typeof group === 'number' && <button onClick={() => setGroup(newSeed())}>Sortear a turma</button>}
        </div>
        <div className="info">{group === 'equipe' ? `Chefe · ${STAFF.map((m) => m.name.split(' ')[0]).join(' · ')}` : crowd ? ROLES.join(' · ') : `${triangles} triângulos`} · arraste para girar</div>
      </main>
      <aside>
        <h1>Gerador de bonecos</h1>
        <label>Funcionário
          <select value="" onChange={(e) => { setGroup(null); setSpec(e.target.value === 'chefe' ? chiefPerson : staffPerson(e.target.value)); }}>
            <option value="" disabled>Abrir a ficha de…</option>
            <option value="chefe">Chefe</option>
            {STAFF.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label style={{ marginTop: 8 }}>Função
          <select value={role} onChange={(e) => { const r = e.target.value as PersonRole; setRole(r); setGroup(null); setSpec(randomPerson(r, spec.seed)); }}>
            {ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="main" onClick={() => { setGroup(null); setSpec(randomPerson(role, newSeed())); }}>Sortear pessoa</button>
          <button onClick={() => { const { skin, hair, top, bottom } = randomPerson(role, newSeed()).colors; change({ colors: { ...spec.colors, skin, hair, top, bottom } }); }}>Só as cores</button>
        </div>
        <h2>Roupa e cabelo</h2>
        <div className="grid">
          {keysOf(OPTIONS).map((k) => (
            <label key={k}>{OPTION_LABELS[k]}
              <select value={spec[k]} onChange={(e) => change({ [k]: e.target.value } as Partial<PersonSpec>)}>{OPTIONS[k].map((o) => <option key={o}>{o}</option>)}</select>
            </label>
          ))}
        </div>
        <div className="grid" style={{ marginTop: 8, gap: 0 }}>
          {EXTRAS.map((k) => <label key={k} className="line"><input type="checkbox" checked={spec[k]} onChange={(e) => change({ [k]: e.target.checked })} />{EXTRA_LABELS[k]}</label>)}
        </div>
        <h2>Cores</h2>
        <div className="grid">
          {keysOf(COLOR_LABELS).map((k) => <label key={k}>{COLOR_LABELS[k]}<input type="color" value={spec.colors[k].toLowerCase()} onChange={(e) => change({ colors: { ...spec.colors, [k]: e.target.value } })} /></label>)}
        </div>
        <h2>Corpo</h2>
        {keysOf(RANGES).map((k) => (
          <label key={k} className="slider">{RANGES[k].label}<output>{spec[k].toFixed(2)}</output>
            <input type="range" min={RANGES[k].min} max={RANGES[k].max} step={0.01} value={spec[k]} onChange={(e) => change({ [k]: +e.target.value })} />
          </label>
        ))}
        <h2>Guardados neste navegador</h2>
        <div className="row" style={{ marginBottom: 8 }}>
          <button onClick={() => store([...saved, { name: `${role} ${saved.length + 1}`, spec }])}>Guardar este</button>
          <button onClick={() => { setCode(JSON.stringify(spec)); setNotice('Copie a ficha abaixo.'); }}>Ver a ficha</button>
        </div>
        <ul className="saved">
          {saved.map((s, i) => (
            <li key={i}><button onClick={() => { setGroup(null); setSpec(s.spec); }}>{s.name}</button><button aria-label={`Apagar ${s.name}`} onClick={() => store(saved.filter((_, j) => j !== i))}>✕</button></li>
          ))}
        </ul>
        <h2>Ficha em texto</h2>
        <textarea aria-label="Ficha em texto" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Cole aqui uma ficha" />
        <div className="row">
          <button onClick={() => { const read = parseSpec(code); if (read) { setGroup(null); setSpec(read); } setNotice(read ? 'Ficha aberta.' : 'Esta ficha não é válida.'); }}>Abrir ficha</button>
          <span role="status">{notice}</span>
        </div>
      </aside>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
