// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, type InstancedMesh, Object3D } from 'three';
import { cameraOffset, clamp, clampToBounds, screenToGround, walkPath, zoomTarget, type Ground } from './cameraMath.ts';
import { CONFIG } from './config.ts';
import { buildStation, PEOPLE } from './layout.ts';

/** Estado vivo da câmera; mutável para não redesenhar o React a cada quadro. */
export interface Rig { target: Ground; viewWidth: number; velocity: Ground }
export interface Stats { fps: number; pxPerMeter: number; drawCalls: number }

const helper = new Object3D();
const color = new Color();
const CAM = CONFIG.camera;

/** Todas as caixas paradas em uma única chamada de desenho. */
function Station({ wallHeight }: { wallHeight: number }) {
  const ref = useRef<InstancedMesh>(null!);
  const boxes = useMemo(() => buildStation(wallHeight), [wallHeight]);
  useLayoutEffect(() => {
    boxes.forEach((b, i) => {
      helper.rotation.set(0, 0, 0);
      helper.position.set(b.x, b.y + b.h / 2, b.z);
      helper.scale.set(b.w, b.h, b.d);
      helper.updateMatrix();
      ref.current.setMatrixAt(i, helper.matrix);
      ref.current.setColorAt(i, color.set(b.color));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor!.needsUpdate = true;
  }, [boxes]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, boxes.length]} castShadow receiveShadow frustumCulled={false}>
      <boxGeometry />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

/** Personagens: corpo e cabeça em cubos. */
function People({ scale }: { scale: number }) {
  const ref = useRef<InstancedMesh>(null!);
  useLayoutEffect(() => {
    PEOPLE.forEach((p, i) => {
      ref.current.setColorAt(i * 2, color.set(p.color));
      ref.current.setColorAt(i * 2 + 1, color.set(CONFIG.colors.skin));
    });
    ref.current.instanceColor!.needsUpdate = true;
  }, []);
  useFrame(({ clock }) => {
    const { height, width, depth, headSize, seatedDrop } = CONFIG.person;
    PEOPLE.forEach((p, i) => {
      const at = walkPath(p.path, (clock.elapsedTime + p.delay) * p.speed);
      const total = height - (p.seated ? seatedDrop : 0);
      const body = total - headSize;
      helper.rotation.set(0, p.speed ? at.angle : p.angle, 0);
      helper.position.set(at.x, CONFIG.floorHeight + (body / 2) * scale, at.z);
      helper.scale.set(width * scale, body * scale, depth * scale);
      helper.updateMatrix();
      ref.current.setMatrixAt(i * 2, helper.matrix);
      helper.position.y = CONFIG.floorHeight + (body + headSize / 2) * scale;
      helper.scale.setScalar(headSize * scale);
      helper.updateMatrix();
      ref.current.setMatrixAt(i * 2 + 1, helper.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, PEOPLE.length * 2]} castShadow frustumCulled={false}>
      <boxGeometry />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

/** Arrastar, pinça e roda, com limites rígidos e inércia. */
function CameraRig({ rig, elevation }: { rig: Rig; elevation: number }) {
  const canvas = useThree((s) => s.gl.domElement);
  const pointers = useRef(new Map<number, { x: number; y: number }>()).current;

  useEffect(() => {
    let lastMove = 0;
    const zoom = () => canvas.clientWidth / rig.viewWidth;
    const pan = (dx: number, dy: number) => {
      const g = screenToGround(dx, dy, zoom(), elevation);
      rig.target = clampToBounds({ x: rig.target.x - g.x, z: rig.target.z - g.z }, CAM.bounds);
      return g;
    };
    const zoomAt = (clientX: number, clientY: number, factor: number) => {
      const r = canvas.getBoundingClientRect();
      const old = zoom();
      rig.viewWidth = clamp(rig.viewWidth * factor, CAM.viewWidth.min, CAM.viewWidth.max);
      rig.target = clampToBounds(zoomTarget(rig.target,
        clientX - r.left - r.width / 2, clientY - r.top - r.height / 2, old, zoom(), elevation), CAM.bounds);
    };
    /** Centro e abertura dos dedos na tela. */
    const grip = () => {
      const p = [...pointers.values()];
      const x = p.reduce((s, q) => s + q.x, 0) / p.length;
      const y = p.reduce((s, q) => s + q.y, 0) / p.length;
      return { x, y, spread: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 };
    };

    const down = (e: PointerEvent) => {
      if (pointers.size >= 2) return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      rig.velocity = { x: 0, z: 0 };
      lastMove = e.timeStamp;
    };
    const move = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      const before = grip();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = grip();
      const g = pan(after.x - before.x, after.y - before.y);
      if (before.spread && after.spread) {
        zoomAt(after.x, after.y, before.spread / after.spread);
        rig.velocity = { x: 0, z: 0 };
      } else {
        const dt = Math.max(1, e.timeStamp - lastMove) / 1000;
        rig.velocity = {
          x: rig.velocity.x * 0.6 - (g.x / dt) * 0.4,
          z: rig.velocity.z * 0.6 - (g.z / dt) * 0.4,
        };
      }
      lastMove = e.timeStamp;
    };
    const up = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      if (e.timeStamp - lastMove > CAM.flickWindowMs) rig.velocity = { x: 0, z: 0 };
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      rig.velocity = { x: 0, z: 0 };
      zoomAt(e.clientX, e.clientY, Math.exp(e.deltaY * CAM.wheelStep));
    };

    const events = new AbortController();
    const on = { signal: events.signal };
    canvas.addEventListener('pointerdown', down, on);
    canvas.addEventListener('pointermove', move, on);
    canvas.addEventListener('pointerup', up, on);
    canvas.addEventListener('pointercancel', up, on);
    canvas.addEventListener('wheel', wheel, { ...on, passive: false });
    return () => events.abort();
  }, [canvas, rig, elevation, pointers]);

  useFrame(({ camera, size }, delta) => {
    if (pointers.size === 0) {
      const dt = Math.min(delta, 0.05);
      const v = rig.velocity;
      rig.target = clampToBounds({ x: rig.target.x + v.x * dt, z: rig.target.z + v.z * dt }, CAM.bounds);
      const keep = Math.exp(-CAM.inertiaDecay * dt);
      rig.velocity = { x: v.x * keep, z: v.z * keep };
    }
    const [ox, oy, oz] = cameraOffset(CAM.distance, elevation);
    camera.position.set(rig.target.x + ox, oy, rig.target.z + oz);
    camera.lookAt(rig.target.x, 0, rig.target.z);
    camera.zoom = size.width / rig.viewWidth;
    camera.updateProjectionMatrix();
  });
  return null;
}

function StatsProbe({ onStats }: { onStats: (s: Stats) => void }) {
  const acc = useRef({ time: 0, frames: 0 });
  useFrame(({ gl, camera }, delta) => {
    const a = acc.current;
    a.time += delta;
    a.frames += 1;
    if (a.time < 0.5) return;
    onStats({ fps: a.frames / a.time, pxPerMeter: camera.zoom, drawCalls: gl.info.render.calls });
    acc.current = { time: 0, frames: 0 };
  });
  return null;
}

export interface SceneProps {
  rig: Rig; elevation: number; wallHeight: number; personScale: number; onStats: (s: Stats) => void;
}

export function Scene({ rig, elevation, wallHeight, personScale, onStats }: SceneProps) {
  return (
    <>
      <color attach="background" args={[CONFIG.colors.background]} />
      <hemisphereLight args={['#ffffff', '#9a9da3', 2]} />
      <directionalLight
        position={[18, 45, 14]} intensity={2} castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.04}
        shadow-camera-left={-42} shadow-camera-right={42} shadow-camera-top={42} shadow-camera-bottom={-42}
        shadow-camera-near={1} shadow-camera-far={120}
      />
      <CameraRig rig={rig} elevation={elevation} />
      <Station wallHeight={wallHeight} />
      <People scale={personScale} />
      <StatsProbe onStats={onStats} />
    </>
  );
}
