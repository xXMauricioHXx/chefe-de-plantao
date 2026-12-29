// PROTOTYPE - NOT FOR PRODUCTION
/** Página de desenvolvimento para criar viaturas: http://localhost:5173/viaturas.html */
import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { VEHICLES, type VehicleCategory } from '../config/vehicles.ts';
import { CAR_EXTRAS, CAR_OPTIONS, CAR_RANGES, type CarSpec } from '../components/scene/carGenerator.ts';
import { FLEET_CARS, parseCar, randomCar } from '../components/scene/carPresets.ts';
import { disposeCar, LowPolyCar, makeCar } from '../components/scene/LowPolyCar.tsx';
import './bonecos.css';

const STORE = 'viaturas-guardadas';
/** Pixels por metro do mapa no zoom comum do jogo. */
const GAME_ZOOM = 26;
const OPTION_LABELS: Record<keyof typeof CAR_OPTIONS, string> = { shape: 'Modelo', livery: 'Pintura' };
const EXTRA_LABELS: Record<(typeof CAR_EXTRAS)[number], string> = { siren: 'Giroflex', bullbar: 'Quebra-mato', spoiler: 'Aerofólio', rack: 'Bagageiro', antenna: 'Antena', spare: 'Estepe', bars: 'Grades', badge: 'Escudo na porta' };
const COLOR_LABELS: Record<keyof CarSpec['colors'], string> = { body: 'Carroceria', second: 'Segunda cor', trim: 'Detalhes', glass: 'Vidros', rim: 'Rodas' };
const keysOf = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
const newSeed = () => Math.floor(Math.random() * 1e6);

function Car({ spec, siren, moving, x = 0, z = 0 }: { spec: CarSpec; siren: boolean; moving: boolean; x?: number; z?: number }) {
  const car = useMemo(() => makeCar(spec), [spec]);
  useEffect(() => () => disposeCar(car), [car]);
  return <group position={[x, 0, z]}><LowPolyCar car={car} siren={() => siren} speed={moving ? 4 : 0} /></group>;
}

function readSaved(): { name: string; spec: CarSpec }[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    return Array.isArray(raw) ? raw.flatMap((r) => { const spec = parseCar(JSON.stringify(r?.spec ?? null)); return spec ? [{ name: String(r.name), spec }] : []; }) : [];
  } catch { return []; }
}

function App() {
  const [spec, setSpec] = useState<CarSpec>(FLEET_CARS.patrol);
  const [view, setView] = useState<'uma' | 'frota' | number>('uma');
  const [siren, setSiren] = useState(true);
  const [moving, setMoving] = useState(false);
  const [far, setFar] = useState(false);
  const [saved, setSaved] = useState(readSaved);
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const open = (next: CarSpec) => { setView('uma'); setSpec(next); };
  const change = (part: Partial<CarSpec>) => setSpec((s) => ({ ...s, ...part }));
  const store = (list: typeof saved) => { setSaved(list); localStorage.setItem(STORE, JSON.stringify(list)); };
  const cars = useMemo(() => (view === 'uma' ? null : view === 'frota' ? Object.values(FLEET_CARS)
    : CAR_OPTIONS.shape.map((shape, i) => ({ ...randomCar(view + i * 37), shape }))), [view]);
  const triangles = useMemo(() => { const car = makeCar(spec); disposeCar(car); return car.triangles; }, [spec]);
  const zoom = far ? GAME_ZOOM : Math.min(innerWidth / (cars ? 18 : 8), innerHeight * (innerWidth <= 760 ? 0.5 : 1) / (cars ? 12 : 5));
  return (
    <div className="app">
      <main className="stage">
        <Canvas key={`${cars !== null} ${far}`} orthographic shadows camera={{ position: [9, 8, 11], zoom, near: 0.1, far: 200 }}>
          <hemisphereLight args={['#ffffff', '#8f8878', 1.7]} />
          <directionalLight position={[5, 9, 6]} intensity={2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={10} shadow-camera-bottom={-10} />
          <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[200, 200]} /><meshStandardMaterial color="#8b8983" /></mesh>
          {cars ? cars.map((c, i) => <Car key={i} spec={c} siren={siren} moving={moving} x={((i % 4) - 1.5) * 3.1} z={cars.length > 4 ? (i < 4 ? -3.2 : 3.2) : 0} />) : <Car spec={spec} siren={siren} moving={moving} />}
          <OrbitControls target={[0, 0.7, 0]} maxPolarAngle={1.5} minZoom={12} maxZoom={500} />
        </Canvas>
        <div className="bar">
          <button aria-pressed={siren} onClick={() => setSiren(!siren)}>Sirene</button>
          <button aria-pressed={moving} onClick={() => setMoving(!moving)}>Rodas girando</button>
          <button aria-pressed={far} onClick={() => setFar(!far)}>Tamanho do jogo</button>
          <button aria-pressed={view === 'frota'} onClick={() => setView(view === 'frota' ? 'uma' : 'frota')}>Ver a frota do jogo</button>
          <button aria-pressed={typeof view === 'number'} onClick={() => setView(typeof view === 'number' ? 'uma' : newSeed())}>Ver todos os modelos</button>
          {typeof view === 'number' && <button onClick={() => setView(newSeed())}>Sortear todos</button>}
        </div>
        <div className="info">{cars ? '' : `${triangles} triângulos · `}arraste para girar</div>
      </main>
      <aside>
        <h1>Gerador de viaturas</h1>
        <label>Viatura do jogo
          <select value="" onChange={(e) => open(FLEET_CARS[e.target.value as VehicleCategory])}>
            <option value="" disabled>Abrir a ficha de…</option>
            {keysOf(FLEET_CARS).map((k) => <option key={k} value={k}>{VEHICLES[k].name}</option>)}
          </select>
        </label>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="main" onClick={() => open(randomCar(newSeed()))}>Sortear viatura</button>
          <button onClick={() => change({ colors: randomCar(newSeed()).colors })}>Só as cores</button>
        </div>
        <h2>Modelo e pintura</h2>
        <div className="grid">
          {keysOf(CAR_OPTIONS).map((k) => (
            <label key={k}>{OPTION_LABELS[k]}
              <select value={spec[k]} onChange={(e) => change({ [k]: e.target.value } as Partial<CarSpec>)}>{CAR_OPTIONS[k].map((o) => <option key={o}>{o}</option>)}</select>
            </label>
          ))}
        </div>
        <div className="grid" style={{ marginTop: 8, gap: 0 }}>
          {CAR_EXTRAS.map((k) => <label key={k} className="line"><input type="checkbox" checked={spec[k]} onChange={(e) => change({ [k]: e.target.checked })} />{EXTRA_LABELS[k]}</label>)}
        </div>
        <h2>Cores</h2>
        <div className="grid">
          {keysOf(COLOR_LABELS).map((k) => <label key={k}>{COLOR_LABELS[k]}<input type="color" value={spec.colors[k]} onChange={(e) => change({ colors: { ...spec.colors, [k]: e.target.value } })} /></label>)}
        </div>
        <h2>Tamanho</h2>
        {keysOf(CAR_RANGES).map((k) => (
          <label key={k} className="slider">{CAR_RANGES[k].label}<output>{spec[k].toFixed(2)}</output>
            <input type="range" min={CAR_RANGES[k].min} max={CAR_RANGES[k].max} step={0.01} value={spec[k]} onChange={(e) => change({ [k]: +e.target.value })} />
          </label>
        ))}
        <h2>Guardadas neste navegador</h2>
        <div className="row" style={{ marginBottom: 8 }}>
          <button onClick={() => store([...saved, { name: `${spec.shape} ${saved.length + 1}`, spec }])}>Guardar esta</button>
          <button onClick={() => { setCode(JSON.stringify(spec)); setNotice('Copie a ficha abaixo.'); }}>Ver a ficha</button>
        </div>
        <ul className="saved">
          {saved.map((s, i) => (
            <li key={i}><button onClick={() => open(s.spec)}>{s.name}</button><button aria-label={`Apagar ${s.name}`} onClick={() => store(saved.filter((_, j) => j !== i))}>✕</button></li>
          ))}
        </ul>
        <h2>Ficha em texto</h2>
        <textarea aria-label="Ficha em texto" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Cole aqui uma ficha" />
        <div className="row">
          <button onClick={() => { const read = parseCar(code); if (read) open(read); setNotice(read ? 'Ficha aberta.' : 'Esta ficha não é válida.'); }}>Abrir ficha</button>
          <span role="status">{notice}</span>
        </div>
      </aside>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
