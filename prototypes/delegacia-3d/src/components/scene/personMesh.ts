// PROTOTYPE - NOT FOR PRODUCTION
/** Do boneco gerado para o desenho: uma malha com ossos por pessoa, e as cores numa linha de textura. */
import { Bone, BufferAttribute, BufferGeometry, CylinderGeometry, DataTexture, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Skeleton, SkinnedMesh, Sphere, SRGBColorSpace, Vector3 } from 'three';
import { CONFIG } from '../../config/game.ts';

/** Partes que mudam de cor de uma pessoa para outra. */
export type PersonPart = 'skin' | 'hair' | 'top' | 'bottom' | 'shoes';
export type PersonColors = Record<PersonPart, string>;
export interface PersonModel {
  /** Centro de cada articulação (m): corpo, cabeça, coxas, canelas, braços e antebraços; esquerda antes da direita. */
  pivots: [number, number, number][];
  /** Cor fixa, ou a parte do corpo e o quanto ela é mais clara (> 1) ou escura. */
  palette: (['keep', string] | [PersonPart, number])[];
  /** Milímetros. */
  position: number[];
  /** Por ponto: articulação, segunda articulação e quanto (%) vale a primeira. */
  joint: number[];
  /** Por ponto: lugar na paleta. */
  color: number[];
  index: number[];
}
/** O que todos os bonecos com a mesma ficha dividem. */
export interface Figure { pivots: PersonModel['pivots']; geometry: BufferGeometry; material: MeshStandardMaterial }

const PARENT = [-1, 0, 0, 0, 2, 3, 0, 0, 6, 7];
const [HEAD, THIGH, CALF, ARM, FOREARM] = [1, 2, 4, 6, 8];
/** Braços um pouco afastados do corpo (rad). */
const ARMS_OUT = 0.09;
/** Altura do quadril de quem senta, antes de descer `seatedDrop`. */
const SEAT_HIP = 0.58;
const SEAT = { thigh: -1.5, knee: 1.5, arm: -0.25, elbow: -0.75 };
/** Mãos à frente, na altura da mesa; `inward` aproxima uma da outra. */
const WORK = { arm: -0.35, elbow: -1.1, inward: 0.28, nod: 0.2 };
/** Mãos algemadas à frente da cintura; `inward` junta os pulsos. */
const CUFFED = { arm: -0.32, elbow: -0.62, armIn: 0.2, inward: 0.62 };
const STEP = { thigh: 0.5, knee: 0.75, arm: 0.45, elbow: -0.4 };
/** Do tornozelo à ponta e ao calcanhar (m). */
const FOOT = { toe: 0.13, heel: 0.07 };

const cuffRing = new CylinderGeometry(0.043, 0.043, 0.042, 9);
const cuffChain = new CylinderGeometry(0.012, 0.012, 0.1, 5).rotateZ(Math.PI / 2);
const cuffMetal = new MeshStandardMaterial({ color: '#d5dce2', roughness: 0.35, metalness: 0.2, flatShading: true });
/** Do cotovelo ao pulso (m). */
const WRIST = 0.235;

export function makeFigure(model: PersonModel, colors: PersonColors): Figure {
  const geometry = new BufferGeometry();
  geometry.setIndex(model.index);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(model.position.map((v) => v / 1000)), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(model.color.flatMap((c) => [(c + 0.5) / model.palette.length, 0.5])), 2));
  const joints = model.color.map((_, i) => model.joint.slice(i * 3, i * 3 + 3));
  geometry.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(joints.flatMap(([a, b]) => [a, b, 0, 0])), 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(new Float32Array(joints.flatMap(([, , share]) => [share / 100, 1 - share / 100, 0, 0])), 4));
  const pixels = model.palette.flatMap(([part, tone]) => {
    const hex = parseInt((part === 'keep' ? tone as string : colors[part]).slice(1), 16);
    const shade = part === 'keep' ? 1 : tone as number;
    return [...[hex >> 16, (hex >> 8) & 255, hex & 255].map((c) => Math.min(255, Math.round(c * shade))), 255];
  });
  const map = new DataTexture(new Uint8Array(pixels), pixels.length / 4, 1);
  map.colorSpace = SRGBColorSpace;
  map.needsUpdate = true;
  return { pivots: model.pivots, geometry, material: new MeshStandardMaterial({ map, roughness: 0.9, metalness: 0, flatShading: true }) };
}

export function disposeFigure({ geometry, material }: Figure) {
  geometry.dispose();
  material.map?.dispose();
  material.dispose();
}

/** Um boneco em cena, com os ossos dele. */
export function makeBody({ pivots, geometry, material }: Figure) {
  const bones = pivots.map(([x, y, z], i) => {
    const bone = new Bone();
    const [px, py, pz] = PARENT[i] < 0 ? [0, 0, 0] : pivots[PARENT[i]];
    bone.position.set(x - px, y - py, z - pz);
    return bone;
  });
  bones.forEach((bone, i) => { if (PARENT[i] >= 0) bones[PARENT[i]].add(bone); });
  const mesh = new SkinnedMesh(geometry, material);
  mesh.add(bones[0]);
  const skeleton = new Skeleton(bones, pivots.map(([x, y, z]) => new Matrix4().makeTranslation(-x, -y, -z)));
  mesh.bind(skeleton, new Matrix4());
  // Cabe em qualquer pose: assim a esfera não é refeita a cada quadro.
  mesh.boundingSphere = new Sphere(new Vector3(0, 0.85, 0), 1.3);
  mesh.castShadow = true;
  mesh.raycast = () => {};
  // Algemas presas aos antebraços: aparecem quando as mãos se juntam.
  const cuffs = [0, 1].map((side) => {
    const ring = new Mesh(cuffRing, cuffMetal);
    ring.position.set(0, -WRIST, 0.01);
    bones[FOREARM + side].add(ring);
    return ring;
  });
  const chain = new Mesh(cuffChain, cuffMetal);
  chain.position.set(-0.05, 0, 0.03);
  cuffs[0].add(chain);
  for (const part of [...cuffs, chain]) { part.raycast = () => {}; }
  const thighLength = pivots[THIGH][1] - pivots[CALF][1];
  const calfLength = pivots[CALF][1];

  /** `phase` em radianos do passo; `strength` de 0 (parado) a 1 (passo inteiro). `work` de 0 a 1: mãos ocupadas, no segundo `time`. `cuffed` de 0 a 1: mãos presas à frente. */
  const pose = (seated: boolean, phase = 0, strength = 0, work = 0, time = 0, cuffed = 0) => {
    for (const ring of cuffs) ring.visible = cuffed > 0.5;
    // Mexe as mãos por alguns segundos, faz uma pausa curta e volta. O corpo não sai do lugar.
    const busy = Math.min(1, Math.max(0, Math.sin(time * 1.3) * 3 + 2.2));
    bones[HEAD].rotation.set(WORK.nod * work, Math.sin(time * 0.7) * 0.12 * work, 0);
    let lowest = Infinity;
    for (const side of [0, 1]) {
      const p = phase + side * Math.PI;
      const thigh = seated ? SEAT.thigh : -Math.sin(p) * STEP.thigh * strength;
      // O joelho só dobra enquanto a perna vai para a frente.
      const knee = seated ? SEAT.knee : (0.08 + Math.max(0, Math.cos(p)) * STEP.knee) * strength;
      bones[THIGH + side].rotation.x = thigh;
      bones[CALF + side].rotation.x = knee;
      const arm = seated ? SEAT.arm : Math.sin(p) * STEP.arm * strength;
      const elbow = seated ? SEAT.elbow : -0.12 + STEP.elbow * strength;
      const sign = side === 0 ? 1 : -1;
      // Uma mão desce enquanto a outra sobe, com um deslize lento para os lados.
      const tap = Math.sin(time * 13 + side * Math.PI) * 0.09 * busy;
      const slide = Math.sin(time * 1.9 + side) * 0.1 * busy;
      bones[ARM + side].rotation.set(arm + (WORK.arm - arm) * work, 0, sign * ARMS_OUT);
      bones[FOREARM + side].rotation.set(elbow + (WORK.elbow + tap - elbow) * work, 0, (slide - sign * WORK.inward) * work);
      if (cuffed > 0) {
        const [upper, fore] = [bones[ARM + side].rotation, bones[FOREARM + side].rotation];
        upper.set(MathUtils.lerp(upper.x, CUFFED.arm, cuffed), 0, MathUtils.lerp(upper.z, -sign * CUFFED.armIn, cuffed));
        fore.set(MathUtils.lerp(fore.x, CUFFED.elbow, cuffed), 0, MathUtils.lerp(fore.z, -sign * CUFFED.inward, cuffed));
      }
      const foot = thigh + knee;
      const sole = pivots[THIGH][1] - thighLength * Math.cos(thigh) - calfLength * Math.cos(foot);
      lowest = Math.min(lowest, sole - Math.sin(Math.abs(foot)) * (foot > 0 ? FOOT.toe : FOOT.heel));
    }
    // O pé mais baixo fica no chão; quem senta ainda desce `seatedDrop`.
    bones[0].position.y = seated ? Math.max(SEAT_HIP - pivots[THIGH][1], CONFIG.person.seatedDrop - lowest) : -lowest;
  };
  /** Fora da vista, sem ossos: nem o desenho nem as contas de posição passam por eles. */
  const show = (on: boolean) => {
    if (mesh.visible === on) return;
    mesh.visible = on;
    if (on) mesh.add(bones[0]);
    else mesh.remove(bones[0]);
  };
  pose(false);
  return { mesh, pose, show, dispose: () => skeleton.dispose() };
}
