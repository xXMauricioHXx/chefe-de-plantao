// PROTOTYPE - NOT FOR PRODUCTION
import { Canvas } from '@react-three/fiber';
import { useCallback, useRef, useState } from 'react';
import { clamp, clampToBounds } from './cameraMath.ts';
import { CONFIG } from './config.ts';
import { Scene, type Rig, type Stats } from './Scene.tsx';

const { camera: CAM, tuning: T } = CONFIG;
const query = new URLSearchParams(location.search);
/** Número vindo da URL, para abrir direto em um estado (capturas, comparações). */
const param = (name: string, fallback: number) => {
  const raw = query.get(name);
  const n = Number(raw);
  return raw !== null && raw !== '' && Number.isFinite(n) ? n : fallback;
};
const startRig = (): Rig => ({
  target: clampToBounds({ x: param('x', CAM.start.x), z: param('z', CAM.start.z) }, CAM.bounds),
  viewWidth: clamp(param('largura', CAM.viewWidth.start), CAM.viewWidth.min, CAM.viewWidth.max),
  velocity: { x: 0, z: 0 },
});

/** Áreas que a interface final deve ocupar, em % da tela (medidas na imagem de referência). */
const HUD_ZONES = [
  { label: 'Nível · dinheiro · gemas', left: 2, top: 1.5, width: 96, height: 7 },
  { label: 'Missão', left: 2, top: 10, width: 29, height: 5 },
  { label: 'Ofertas', left: 2, top: 16, width: 11, height: 12 },
  { label: 'Menus', left: 87, top: 10, width: 11, height: 18 },
  { label: 'Loja · Boost', left: 2, top: 91.5, width: 26, height: 7 },
  { label: 'Mapa · Construir', left: 72, top: 91.5, width: 26, height: 7 },
];

const decimal = (n: number, digits = 1) => n.toFixed(digits).replace('.', ',');

function Slider(p: { label: string; value: number; range: { min: number; max: number; step: number }; unit: string; onChange: (n: number) => void }) {
  return (
    <label className="row">
      <span>{p.label}</span><output>{decimal(p.value, 2)} {p.unit}</output>
      <input type="range" min={p.range.min} max={p.range.max} step={p.range.step} value={p.value}
        onChange={(e) => p.onChange(Number(e.target.value))} />
    </label>
  );
}

export function App() {
  const [rig] = useState(startRig);
  const [open, setOpen] = useState(query.get('painel') === '1');
  const [hud, setHud] = useState(query.get('hud') !== '0');
  const [elevationDeg, setElevationDeg] = useState(() => clamp(param('angulo', CAM.elevationDeg), 15, 80));
  const [personScale, setPersonScale] = useState(() => clamp(param('personagem', T.personScale.start), T.personScale.min, T.personScale.max));
  const [wallHeight, setWallHeight] = useState(() => clamp(param('parede', T.wallHeight.start), T.wallHeight.min, T.wallHeight.max));
  const [stats, setStats] = useState<Stats | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const onStats = useCallback((s: Stats) => { if (openRef.current) setStats(s); }, []);

  const elevation = (elevationDeg * Math.PI) / 180;
  const personPx = stats ? CONFIG.person.height * personScale * Math.cos(elevation) * stats.pxPerMeter : 0;

  return (
    <main className="frame">
      <Canvas orthographic shadows="percentage" dpr={[1, 2]} camera={{ near: CAM.near, far: CAM.far }}>
        <Scene rig={rig} elevation={elevation} wallHeight={wallHeight} personScale={personScale} onStats={onStats} />
      </Canvas>
      {hud && HUD_ZONES.map(({ label, ...z }) => (
        <div key={label} className="zone" style={{ left: `${z.left}%`, top: `${z.top}%`, width: `${z.width}%`, height: `${z.height}%` }}>{label}</div>
      ))}
      <button className="toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Fechar' : 'Ajustes'}</button>
      {open && (
        <section className="panel" aria-label="Ajustes do teste">
          <p className="stats">
            {stats
              ? `${Math.round(stats.fps)} FPS · ${stats.drawCalls} desenhos · ${decimal(rig.viewWidth)} m na largura · centro ${decimal(rig.target.x)} ; ${decimal(rig.target.z)} · personagem com ${Math.round(personPx)} px`
              : 'Medindo…'}
          </p>
          <Slider label="Tamanho do personagem" unit="×" value={personScale} range={T.personScale} onChange={setPersonScale} />
          <Slider label="Altura das paredes" unit="m" value={wallHeight} range={T.wallHeight} onChange={setWallHeight} />
          <div className="buttons">
            {[CAM.elevationDeg, CAM.altElevationDeg].map((deg) => (
              <button key={deg} aria-pressed={elevationDeg === deg} onClick={() => setElevationDeg(deg)}>{decimal(deg)}°</button>
            ))}
            <button aria-pressed={hud} onClick={() => setHud(!hud)}>Interface</button>
            <button onClick={() => {
              rig.target = { ...CAM.start };
              rig.viewWidth = CAM.viewWidth.start;
              rig.velocity = { x: 0, z: 0 };
            }}>Recentrar</button>
          </div>
        </section>
      )}
    </main>
  );
}
