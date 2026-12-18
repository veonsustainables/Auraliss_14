/** The light the robots reflect: a dark room with soft boxes, long strips that draw highlights along their shells, and turquoise behind. */
import { BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, type WebGLRenderer } from 'three';

export const TURQUOISE = new Color().setRGB(0.0252, 0.7231, 0.5972); // #2CDDCB in linear light
const WHITE = new Color(1, 1, 1);

export function makeStudio(renderer: WebGLRenderer) {
  const room = new Scene(), shape = new BoxGeometry(1, 1, 1);
  const lamp = (color: Color, power: number, [x, y, z]: number[], [w, h, d]: number[]) => {
    const mesh = new Mesh(shape, new MeshBasicMaterial({ color: color.clone().multiplyScalar(power) }));
    mesh.position.set(x!, y!, z!);
    mesh.scale.set(w!, h!, d!);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  const cool = new Color().lerpColors(WHITE, TURQUOISE, 0.22);
  lamp(WHITE, 7, [0.6, 6, 1.6], [4.4, 3, 0.1]);
  lamp(WHITE, 13, [-5, 1.6, 2.2], [0.8, 6.5, 0.1]);
  lamp(cool, 10, [5.4, 1.2, 1.0], [0.4, 7, 0.1]);
  lamp(WHITE, 0.75, [0, 0.8, 7], [7, 4, 0.1]);
  lamp(TURQUOISE, 5, [-3.6, 1.6, -5], [1.2, 6, 0.1]);
  lamp(TURQUOISE, 6, [4, 2, -4.4], [0.9, 6, 0.1]);
  lamp(TURQUOISE, 0.35, [0, -5, 0], [9, 9, 0.1]);
  const generator = new PMREMGenerator(renderer), target = generator.fromScene(room, 0.018);
  generator.dispose();
  shape.dispose();
  return target.texture;
}
