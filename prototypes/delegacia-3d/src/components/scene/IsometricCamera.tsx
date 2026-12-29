// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MathUtils } from 'three';
import { cameraOffset, clamp, clampToBounds, screenToGround, zoomTarget, type Ground } from '../../cameraMath.ts';
import { CONFIG } from '../../config/game.ts';
import { cameraBounds } from '../../store/grid.ts';
import { view } from '../../systems/view.ts';
import { useMapStore } from '../../store/mapStore.ts';

const CAM = CONFIG.camera;
const ELEVATION = (CAM.elevationDeg * Math.PI) / 180;
const OFFSET = cameraOffset(CAM.distance, ELEVATION);
const STILL: Ground = { x: 0, z: 0 };

export interface IsometricCameraProps {
  /** Ponto do chão no centro da tela ao abrir. */
  start?: Ground;
  /** Metros na largura da tela ao abrir. */
  startWidth?: number;
  /** Cada objeto novo leva a câmera até o ponto; tocar na tela interrompe. */
  focus?: Ground;
}

/** Câmera ortográfica isométrica: arrastar, pinça e roda, com limites rígidos e inércia. */
export function IsometricCamera({ start = CAM.start, startWidth = CAM.viewWidth.start, focus }: IsometricCameraProps) {
  const canvas = useThree((s) => s.gl.domElement);
  const zones = useMapStore((s) => s.zones);
  const goal = useMemo(() => {
    const b = cameraBounds(zones);
    return { minX: b.xStart, maxX: b.xEnd, minZ: b.zStart, maxZ: b.zEnd };
  }, [zones]);
  const pointers = useRef(new Map<number, { x: number; y: number }>()).current;
  const rig = useRef({
    target: clampToBounds(start, goal),
    viewWidth: clamp(startWidth, CAM.viewWidth.min, CAM.viewWidth.max),
    velocity: STILL,
    bounds: goal,
    focus: undefined as Ground | undefined,
  }).current;

  useEffect(() => { if (focus) rig.focus = focus; }, [focus, rig]);

  useEffect(() => {
    let lastMove = 0;
    const zoom = () => canvas.clientWidth / rig.viewWidth;
    const pan = (dx: number, dy: number) => {
      const g = screenToGround(dx, dy, zoom(), ELEVATION);
      rig.target = clampToBounds({ x: rig.target.x - g.x, z: rig.target.z - g.z }, rig.bounds);
      return g;
    };
    const zoomAt = (clientX: number, clientY: number, factor: number) => {
      const r = canvas.getBoundingClientRect();
      const old = zoom();
      rig.viewWidth = clamp(rig.viewWidth * factor, CAM.viewWidth.min, CAM.viewWidth.max);
      rig.target = clampToBounds(zoomTarget(rig.target,
        clientX - r.left - r.width / 2, clientY - r.top - r.height / 2, old, zoom(), ELEVATION), rig.bounds);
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
      rig.velocity = STILL;
      rig.focus = undefined;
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
        rig.velocity = STILL;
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
      if (e.timeStamp - lastMove > CAM.flickWindowMs) rig.velocity = STILL;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      rig.velocity = STILL;
      rig.focus = undefined;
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
  }, [canvas, rig, pointers]);

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.05);
    const ease = (from: number, to: number) => MathUtils.damp(from, to, CAM.boundsEase, dt);
    rig.bounds = {
      minX: ease(rig.bounds.minX, goal.minX), maxX: ease(rig.bounds.maxX, goal.maxX),
      minZ: ease(rig.bounds.minZ, goal.minZ), maxZ: ease(rig.bounds.maxZ, goal.maxZ),
    };
    if (rig.focus) {
      const to = clampToBounds(rig.focus, rig.bounds);
      rig.velocity = STILL;
      rig.target = { x: MathUtils.damp(rig.target.x, to.x, CAM.focusEase, dt), z: MathUtils.damp(rig.target.z, to.z, CAM.focusEase, dt) };
      if (Math.hypot(rig.target.x - to.x, rig.target.z - to.z) < 0.05) rig.focus = undefined;
    } else if (pointers.size === 0) {
      const v = rig.velocity;
      rig.target = clampToBounds({ x: rig.target.x + v.x * dt, z: rig.target.z + v.z * dt }, rig.bounds);
      const keep = Math.exp(-CAM.inertiaDecay * dt);
      rig.velocity = { x: v.x * keep, z: v.z * keep };
    }
    camera.position.set(rig.target.x + OFFSET[0], OFFSET[1], rig.target.z + OFFSET[2]);
    camera.lookAt(rig.target.x, 0, rig.target.z);
    camera.zoom = size.width / rig.viewWidth;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    Object.assign(view, { known: true, ...rig.target, halfWidth: rig.viewWidth / 2, halfHeight: size.height / camera.zoom / 2 });
  });
  useEffect(() => () => { view.known = false; }, []);
  return null;
}
