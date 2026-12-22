import * as THREE from 'three';
import type { RoomTemplate } from '../content/rooms.ts';
import type { RoomField } from '../sim/room/field.ts';
import { createReflections } from './environment.ts';
import { createSculptMaterial } from './materials/sculptMaterial.ts';
import { DETAIL_GLSL, TextureLab } from './materials/textureLab.ts';
import type { ModelLibrary } from './models/library.ts';
import { PostStack } from './post.ts';
import type { Quality } from './quality.ts';
import { Atmosphere } from './scene/atmosphere.ts';
import { RoomLights } from './scene/lights.ts';
import { buildRoom } from './scene/roomMesh.ts';

const TILT = (62 * Math.PI) / 180;
const DISTANCE = 24.5;

/** Owns the picture: renderer, camera, room, lights and post-processing. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 1, 80);
  readonly time: THREE.IUniform<number> = { value: 0 };
  readonly library: ModelLibrary;
  readonly detail: THREE.Texture;
  lights!: RoomLights;
  post!: PostStack;
  private readonly quality: Quality;
  private readonly lab: TextureLab;
  private atmosphere!: Atmosphere;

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
  }

  async load(template: RoomTemplate, field: RoomField): Promise<void> {
    const sculpt = createSculptMaterial(this.detail);
    const room = await buildRoom(
      template,
      field,
      this.library,
      this.lab,
      sculpt,
      this.time,
      this.quality.textures,
    );
    this.lights = new RoomLights(template, this.quality);
    this.atmosphere = new Atmosphere(this.lights.sources, this.quality.particles, this.time);
    this.scene.add(room, this.lights.group, this.atmosphere.group);
    this.resize();
    this.post = new PostStack(this.renderer, this.scene, this.camera, this.quality);
    this.resize();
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
  look(x: number, z: number, zoom = 1, shakeX = 0, shakeY = 0, roll = 0): void {
    const d = DISTANCE / zoom;
    this.camera.position.set(x + shakeX, 0.6 + Math.sin(TILT) * d + shakeY, z + Math.cos(TILT) * d);
    this.camera.lookAt(x + shakeX, 0.6 + shakeY, z);
    this.camera.rotateZ(roll);
  }

  render(dt: number): void {
    this.time.value += dt;
    this.lights.update(this.time.value, dt);
    this.atmosphere.update();
    this.renderer.info.reset();
    this.post.set('uTime', this.time.value);
    this.post.render(dt);
  }

  dispose(): void {
    this.post?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
