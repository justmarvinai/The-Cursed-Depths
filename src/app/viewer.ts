import * as THREE from 'three';
import { createReflections } from '../render/environment.ts';
import { createSculptMaterial } from '../render/materials/sculptMaterial.ts';
import { DETAIL_GLSL, TextureLab } from '../render/materials/textureLab.ts';
import { ModelLibrary, TREASURES, WORKS } from '../render/models/library.ts';

/**
 * Developer page for judging models: `?view=hero`. Several models: `?view=rat,miner`.
 * Pieces that belong together: `?view=hero+hood+chain-chest`.
 * Shows each from the front, side, back and from the game camera.
 */
export async function startViewer(params: URLSearchParams): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const library = new ModelLibrary();
  await library.need(1);
  await library.need(TREASURES);
  await library.need(2);
  await library.need(3);
  await library.need(4);
  await library.need(5);
  await library.need(WORKS);
  const detail = new TextureLab(renderer).plain(512, DETAIL_GLSL);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1719);
  scene.environment = createReflections(renderer);
  scene.environmentIntensity = 0.9;
  const material = createSculptMaterial(detail, 0.4);

  const names = (params.get('view') ?? '')
    .split(',')
    .map((group) => group.split(/[+ ]/).filter((n) => library.has(n)))
    .filter((group) => group.length > 0);
  const views = names.length > 1 ? [0.5] : [0, -Math.PI / 2, Math.PI, 0.6];
  const items = names.flatMap((n) => views.map((yaw) => ({ n, yaw })));
  const box = new THREE.Box3();
  let height = 0.1;
  let width = 0.1;
  const boundsOf = (group: string[]): THREE.Box3 => {
    const all = new THREE.Box3();
    for (const n of group) {
      const g = library.get(n).geometry;
      g.computeBoundingBox();
      if (g.boundingBox) all.union(g.boundingBox);
    }
    return all;
  };
  for (const n of names) {
    box.copy(boundsOf(n));
    height = Math.max(height, box.max.y - box.min.y);
    width = Math.max(width, Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) * 0.86);
  }
  const zoom = Number(params.get('zoom') ?? 1);
  const cellW = innerWidth / items.length;
  const renderAll = (): void => {
    renderer.setScissorTest(true);
    items.forEach((item, i) => {
      const b = boundsOf(item.n);
      const mesh = new THREE.Group();
      for (const n of item.n) {
        const part = new THREE.Mesh(library.get(n).geometry, material);
        part.castShadow = part.receiveShadow = true;
        mesh.add(part);
      }
      mesh.rotation.y = item.yaw;
      const world = scene.clone(false);
      world.environment = scene.environment;
      world.background = scene.background;
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x3a3230, roughness: 1 }),
      );
      floor.position.y = b.min.y - 0.002;
      floor.receiveShadow = true;
      const key = new THREE.DirectionalLight(0xfff0dd, 2.6);
      // Giants need more light than miners.
      const far = Math.max(1, Math.max(height, width) / 4);
      key.position.set(-3 * far, 6 * far, 4 * far);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      Object.assign(key.shadow.camera, {
        left: -2.5 * far,
        right: 2.5 * far,
        top: 2.5 * far,
        bottom: -2.5 * far,
        near: 1,
        far: 16 * far,
      });
      key.shadow.normalBias = 0.02;
      const rim = new THREE.DirectionalLight(0x7fa0ff, 1.3);
      rim.position.set(4, 3, -5);
      world.add(mesh, floor, key, rim, new THREE.HemisphereLight(0x8090b0, 0x2a2018, 0.7));
      const last = i === items.length - 1 && items.length > 1 && names.length === 1;
      const camera = new THREE.PerspectiveCamera(24, cellW / innerHeight, 0.05, 200);
      const cy = (b.min.y + b.max.y) / 2 + Number(params.get('lift') ?? 0);
      const need = Math.max(height, (width * innerHeight) / cellW);
      const dist = ((need / 2) * 1.14) / Math.tan((12 * Math.PI) / 180) / zoom;
      const tilt = last || params.has('top') ? 1.08 : 0.16;
      camera.position.set(0, cy + Math.sin(tilt) * dist, Math.cos(tilt) * dist);
      camera.lookAt(0, cy, 0);
      renderer.setViewport(i * cellW, 0, cellW, innerHeight);
      renderer.setScissor(i * cellW, 0, cellW, innerHeight);
      renderer.render(world, camera);
    });
  };
  renderAll();
  document.title = 'ready';
}

/**
 * `?room=mine-powder-store`: an empty room from the game camera. `?room=world`: a level.
 * Optional: x, z, zoom, quality, and seed, layer, level.
 */
export async function startRoomViewer(params: URLSearchParams): Promise<void> {
  const [{ Stage }, { QUALITY }, { RoomField }, { RAIL_HUB, ROOMS }, { openLevel }] = await Promise.all([
    import('../render/stage.ts'),
    import('../render/quality.ts'),
    import('../sim/room/field.ts'),
    import('../content/rooms.ts'),
    import('../sim/realm/layers.ts'),
  ]);
  const library = new ModelLibrary();
  await library.need(1);
  await library.need(TREASURES);
  await library.need(2);
  await library.need(3);
  await library.need(4);
  await library.need(5);
  await library.need(WORKS);
  const quality = QUALITY[(params.get('quality') ?? 'high') as keyof typeof QUALITY];
  const stage = new Stage(document.getElementById('game') as HTMLCanvasElement, library, quality);
  const room = ROOMS.get(params.get('room') ?? '') ?? RAIL_HUB;
  const { map, field } =
    params.get('room') === 'world'
      ? openLevel(
          Number(params.get('seed') ?? 7),
          Number(params.get('layer') ?? 1),
          Number(params.get('level') ?? 1),
        )
      : { map: room, field: new RoomField(room) };
  const x = Number(params.get('x') ?? 0);
  const z = Number(params.get('z') ?? 0);
  await stage.load(map, field, x, z);
  stage.aim(x, z, Number(params.get('zoom') ?? 1.1));
  const [hx, hz] = map.realm ? [x, z] : map.start;
  stage.lights.hero.position.set(hx, 3.7, hz + 1.9);
  const mood = map.realm?.places.find(
    (p) => x >= p.area[0] && x < p.area[2] && z >= p.area[1] && z < p.area[3],
  );
  if (mood) {
    stage.lights.setMood(mood.mood, true);
    stage.atmosphere.setMist(mood.mood.mist, true);
  }
  stage.time.value = Number(params.get('t') ?? 1);
  stage.render(0.02);
  const info = stage.renderer.info.render;
  document.title = `ready ${info.calls} calls ${info.triangles} triangles`;
}
