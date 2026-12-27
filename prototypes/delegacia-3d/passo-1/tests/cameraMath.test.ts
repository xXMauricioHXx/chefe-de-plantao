// PROTOTYPE - NOT FOR PRODUCTION
import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraOffset, clampToBounds, screenToGround, walkPath, zoomTarget } from '../src/cameraMath.ts';

const ISO = Math.atan(1 / Math.SQRT2);
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('clampToBounds segura o alvo nas quatro bordas', () => {
  const b = { minX: -1, maxX: 2, minZ: -3, maxZ: 4 };
  assert.deepEqual(clampToBounds({ x: -9, z: 9 }, b), { x: -1, z: 4 });
  assert.deepEqual(clampToBounds({ x: 9, z: -9 }, b), { x: 2, z: -3 });
  assert.deepEqual(clampToBounds({ x: 0, z: 0 }, b), { x: 0, z: 0 });
});

test('no ângulo isométrico os três eixos da câmera são iguais', () => {
  const [x, y, z] = cameraOffset(10, ISO);
  near(x, y);
  near(x, z);
  near(Math.hypot(x, y, z), 10);
});

test('screenToGround inverte a projeção da câmera', () => {
  for (const elevation of [ISO, Math.PI / 6]) {
    const g = screenToGround(37, -21, 16, elevation);
    near(((g.x - g.z) * Math.SQRT1_2) * 16, 37);
    near((g.x + g.z) * Math.SQRT1_2 * Math.sin(elevation) * 16, -21);
  }
});

test('zoomTarget mantém parado o ponto sob o dedo', () => {
  const before = { x: 5, z: 3 };
  const after = zoomTarget(before, 120, -200, 16, 30, ISO);
  const p0 = screenToGround(120, -200, 16, ISO);
  const p1 = screenToGround(120, -200, 30, ISO);
  near(before.x + p0.x, after.x + p1.x);
  near(before.z + p0.z, after.z + p1.z);
});

test('walkPath percorre os trechos, volta e aguenta caminho parado', () => {
  const path = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 2 }];
  const at = (d: number) => { const { x, z } = walkPath(path, d); return [x, z]; };
  assert.deepEqual(at(0), [0, 0]);
  assert.deepEqual(at(5), [4, 1]);
  assert.deepEqual(at(7), [4, 1]);
  assert.deepEqual(at(12), [0, 0]);
  assert.deepEqual(walkPath([{ x: 1, z: 1 }], 3), { x: 1, z: 1, angle: 0 });
});
