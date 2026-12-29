// PROTOTYPE - NOT FOR PRODUCTION
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, CylinderGeometry, DoubleSide, Matrix4, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Um só material para todos os objetos de cenário: a cor vem dos vértices. */
export const propMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: true, side: DoubleSide });

/**
 * Junta peças simples em uma malha só: a sala inteira custa um desenho por quadro.
 * Toda peça é dada pelo centro da base; `at` muda a origem e o giro das peças desenhadas dentro dele.
 */
export function propKit() {
  const parts: BufferGeometry[] = [];
  let origin = new Matrix4();
  const add = (source: BufferGeometry, color: string, matrix: Matrix4) => {
    const g = source.index ? source.toNonIndexed() : source;
    g.deleteAttribute('uv');
    const rgb = new Color(color).toArray();
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i++) colors[i] = rgb[i % 3];
    g.setAttribute('color', new BufferAttribute(colors, 3));
    parts.push(g.applyMatrix4(matrix.premultiply(origin)));
  };
  const place = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
  const kit = {
    box(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
      add(new BoxGeometry(w, h, d), color, place(x, y + h / 2, z));
    },
    /** Caixa que afina: topo com outra largura e profundidade, deslocado `shift` em z. */
    taper(x: number, y: number, z: number, [w, d]: readonly [number, number], [topW, topD]: readonly [number, number], h: number, color: string, shift = 0) {
      const g = new BoxGeometry(1, h, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const top = p.getY(i) > 0;
        p.setXYZ(i, p.getX(i) * (top ? topW : w), p.getY(i), p.getZ(i) * (top ? topD : d) + (top ? shift : 0));
      }
      add(g, color, place(x, y + h / 2, z));
    },
    /** Cilindro em pé; raios de cima e de baixo. */
    tube(x: number, y: number, z: number, top: number, bottom: number, h: number, color: string, sides = 8) {
      add(new CylinderGeometry(top, bottom, h, sides), color, place(x, y + h / 2, z));
    },
    /** Disco de frente para +z. */
    disc(x: number, y: number, z: number, r: number, d: number, color: string, sides = 16) {
      add(new CylinderGeometry(r, r, d, sides), color, place(x, y, z).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
    },
    /** Placa sem espessura, de frente para +z: dois triângulos. */
    pane(x: number, y: number, z: number, w: number, h: number, color: string) {
      add(new PlaneGeometry(w, h), color, place(x, y + h / 2, z));
    },
    /** Folha que sai de (x, y, z) na direção `angle`, com `lean` rad de inclinação. */
    leaf(x: number, y: number, z: number, length: number, width: number, angle: number, lean: number, color: string) {
      const m = place(x, y, z).multiply(new Matrix4().makeRotationY(angle)).multiply(new Matrix4().makeRotationX(lean))
        .multiply(place(0, length / 2, 0)).multiply(new Matrix4().makeScale(width / 2, length / 2, 0.02));
      add(new OctahedronGeometry(1), color, m);
    },
    /** `tilt` inclina as peças para a frente (+z), em rad. */
    at(x: number, y: number, z: number, turn: number, draw: () => void, tilt = 0) {
      const before = origin;
      origin = before.clone().multiply(place(x, y, z)).multiply(new Matrix4().makeRotationY(turn)).multiply(new Matrix4().makeRotationX(tilt));
      draw();
      origin = before;
    },
    build(): BufferGeometry {
      const merged = mergeGeometries(parts);
      parts.forEach((p) => p.dispose());
      merged.computeVertexNormals();
      return merged;
    },
  };
  return kit;
}
export type PropKit = ReturnType<typeof propKit>;
