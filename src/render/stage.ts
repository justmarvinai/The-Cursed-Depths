import * as THREE from 'three';
import { GROWTH, growthAt } from '../content/growth.ts';
import type { GameMap } from '../content/map.ts';
import type { RoomField } from '../sim/room/field.ts';
import { createReflections } from './environment.ts';
import { growOver } from './materials/land.ts';
import { createSculptMaterial } from './materials/sculptMaterial.ts';
import { paintStone } from './materials/stoneMap.ts';
import { DETAIL_GLSL, TextureLab } from './materials/textureLab.ts';
import type { ModelLibrary } from './models/library.ts';
import { PostStack } from './post.ts';
import type { Quality } from './quality.ts';
import { Atmosphere } from './scene/atmosphere.ts';
import { ChunkFactory } from './scene/chunkFactory.ts';
import { setBed } from './scene/ground.ts';
import { PLAIN_MOOD, WorldLights } from './scene/lights.ts';
import { createWorldLook, isFrozen, isMolten, isWild, type WorldLook, WorldMesh } from './scene/worldMesh.ts';

/** How steep the camera looks down. */
export const TILT = (62 * Math.PI) / 180;
const DISTANCE = 24.5;

/** Owns the picture: renderer, camera, world, lights and post-processing. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 1, 80);
  readonly time: THREE.IUniform<number> = { value: 0 };
  readonly library: ModelLibrary;
  readonly detail: THREE.Texture;
  readonly lights: WorldLights;
  readonly atmosphere: Atmosphere;
  post!: PostStack;
  /** The world on screen. */
  world: WorldMesh | null = null;
  private map: GameMap | null = null;
  /** Called when the background workers fail. */
  onError: (e: Error) => void = (e) => {
    throw e;
  };
  private readonly quality: Quality;
  private readonly lab: TextureLab;
  readonly look: WorldLook;
  private readonly factory = new ChunkFactory();
  private viewX = 0;
  private tilt = TILT;
  private viewZ = 0;
  private zoom = 1;
  private jumped = true;

  constructor(canvas: HTMLCanvasElement, library: ModelLibrary, quality: Quality) {
    this.library = library;
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.scene.background = new THREE.Color(0x020203);
    this.lab = new TextureLab(this.renderer);
    this.detail = this.lab.plain(quality.textures, DETAIL_GLSL);
    this.scene.environment = createReflections(this.renderer);
    this.scene.environmentIntensity = 0.42;
    this.look = createWorldLook(
      this.lab,
      createSculptMaterial(this.detail),
      this.detail,
      this.time,
      quality.textures,
    );
    this.lights = new WorldLights(quality);
    this.atmosphere = new Atmosphere(quality.particles, this.time);
    this.scene.add(this.lights.group, this.atmosphere.group);
  }

  /** The map on the screen. */
  get shows(): GameMap | null {
    return this.map;
  }

  /** Builds the first map and everything that depends on the size of the window. */
  async load(map: GameMap, field: RoomField, x: number, z: number): Promise<void> {
    this.show(map, field, await this.prepare(map, field, x, z));
    this.resize();
    this.post = new PostStack(this.renderer, this.scene, this.camera, this.quality);
    this.breathe(...map.start);
    this.resize();
  }

  /** Builds a map without showing it. Ready as soon as the surroundings of the point are there. */
  async prepare(map: GameMap, field: RoomField, x: number, z: number): Promise<WorldMesh> {
    const world = new WorldMesh(map, field, this.library, this.look, this.factory, (e) => this.onError(e));
    await world.ready(x, z);
    return world;
  }

  /** Replaces the world on screen. Lights and materials stay the same, so nothing has to be compiled. */
  show(map: GameMap, field: RoomField, world: WorldMesh): void {
    if (this.world) {
      this.scene.remove(this.world.group);
      // The open world is too large to build it twice.
      if (this.world.lasting) this.world.asleep = true;
      else this.world.dispose();
    }
    world.asleep = false;
    this.world = world;
    this.lights.place(map, field);
    paintStone(this.look.stone, map);
    growOver(this.look.land, map.growth, this.look.over(map));
    this.look.land.uMolten.value = map.molten ? 1 : 0;
    this.look.land.uVoid.value = map.look === 5 ? 1 : 0;
    setBed(field.basins.length > 0 ? (x, z) => field.sunken(x, z) : null);
    this.map = map;
    this.breathe(...map.start);
    this.lights.setMood(PLAIN_MOOD, true);
    this.atmosphere.setMist(PLAIN_MOOD.mist, true);
    this.scene.add(world.group);
    this.jump();
  }

  /** The air and whatever lies on things follow the growth on the ground. Returns how much of it is here. */
  breathe(x: number, z: number): number {
    const { map } = this;
    if (!map) return 0;
    const { growth } = map;
    const amount = growth ? growthAt(growth, x, z) : 0;
    const look = growth ? GROWTH[growth.kind] : null;
    const share = (own: boolean, other: boolean): number =>
      own ? 1 - (other ? 0 : amount * 0.8) : other ? amount : 0;
    const { u } = this.look.sculpt;
    u.uSnow.value = share(isFrozen(map), look?.lies === 'snow');
    u.uMoss.value = share(isWild(map), look?.lies === 'moss');
    this.atmosphere.setSpores(share(isWild(map), look?.spores === true));
    const heat = share(isMolten(map), look?.heat === true);
    this.atmosphere.setHeat(heat);
    this.post?.set('uHeat', heat);
    return amount;
  }

  /** The camera is suddenly somewhere else: lamps do not fade in this time. */
  jump(): void {
    this.jumped = true;
  }

  resize(): void {
    const ratio = Math.min(window.devicePixelRatio, this.quality.pixelRatio) * this.quality.resolution;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.post?.setSize(window.innerWidth, window.innerHeight);
  }

  /** Points the camera at a spot on the floor. Offsets shake it. */
  aim(x: number, z: number, zoom = 1, shakeX = 0, shakeY = 0, roll = 0, tilt = TILT): void {
    const d = DISTANCE / zoom;
    this.tilt = tilt;
    this.viewX = x;
    this.viewZ = z;
    this.zoom = zoom;
    this.camera.position.set(x + shakeX, 0.6 + Math.sin(tilt) * d + shakeY, z + Math.cos(tilt) * d);
    this.camera.lookAt(x + shakeX, 0.6 + shakeY, z);
    this.camera.rotateZ(roll);
  }

  /** Where the hero is in the picture, in pixels, and how large a circle around them is. */
  spy(out: THREE.Vector3, x: number, z: number): void {
    const { camera } = this;
    const { width, height } = this.renderer.domElement;
    camera.updateMatrixWorld();
    out.set(x, 1, z);
    const far = out.distanceTo(camera.position);
    out.project(camera);
    const metre = height / (2 * Math.tan((camera.fov * Math.PI) / 360) * far);
    out.set((out.x * 0.5 + 0.5) * width, (out.y * 0.5 + 0.5) * height, metre * 1.9);
  }

  render(dt: number): void {
    this.time.value += dt;
    const { viewX, viewZ } = this;
    // Half of what the camera sees of the ground. The far side is a little wider.
    const d = ((DISTANCE / this.zoom) * Math.tan(this.camera.fov * 0.5 * (Math.PI / 180))) / Math.sin(TILT);
    const w = d * Math.sin(TILT) * this.camera.aspect * 1.12;
    // A camera close to the ground looks much further.
    const flat = this.tilt < TILT ? (Math.sin(TILT) / Math.sin(this.tilt)) ** 2.4 : 1;
    this.world?.update(viewX, viewZ - d * (flat - 1) * 0.7, w * flat, d * flat);
    this.lights.follow(viewX, viewZ, this.jumped);
    this.jumped = false;
    this.lights.update(this.time.value, dt);
    this.atmosphere.update(this.lights.points, viewX, viewZ, dt);
    this.renderer.info.reset();
    this.post.set('uTime', this.time.value);
    this.post.render(dt);
  }

  /** Waits until the graphics card has drawn everything it was given. The page stays alive meanwhile. */
  async settled(): Promise<void> {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED)
      await new Promise((done) => setTimeout(done, 10));
    gl.deleteSync(fence);
  }

  dispose(): void {
    this.factory.dispose();
    this.world?.dispose();
    this.post?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
