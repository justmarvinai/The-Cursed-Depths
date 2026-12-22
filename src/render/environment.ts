import * as THREE from 'three';

/** A tiny scene of glowing panels. Metal reflects it, so armour never looks flat and grey. */
export function createReflections(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.055, 0.06, 0.08);
  const panel = (color: THREE.Color, w: number, h: number, at: [number, number, number]): void => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(new THREE.Color(0.9, 1.05, 1.4), 12, 8, [0, 8, 2]);
  panel(new THREE.Color(5, 2.3, 0.8), 1.6, 1.2, [-4, 2.4, -6]);
  panel(new THREE.Color(5, 2.3, 0.8), 1.6, 1.2, [4, 2.4, -6]);
  panel(new THREE.Color(3.4, 1.5, 0.5), 1.2, 1.2, [-8, 2.4, 1]);
  panel(new THREE.Color(3.4, 1.5, 0.5), 1.2, 1.2, [8, 2.4, 1]);
  panel(new THREE.Color(0.5, 0.16, 0.9), 2.4, 1.6, [6, 0.6, 5]);
  panel(new THREE.Color(0.3, 0.22, 0.17), 30, 30, [0, -5, 0]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const map = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  return map;
}
