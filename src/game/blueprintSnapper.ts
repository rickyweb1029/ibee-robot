import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createBlockMesh, disposeObject3D } from './meshes';
import { BLOCK_TYPES, BlueprintChoice, BlueprintViews } from './types';

export class BlueprintSnapper {
  private renderer: THREE.WebGLRenderer | null = null;
  private envTex: THREE.Texture | null = null;
  private cache = new Map<string, BlueprintViews>();
  private isSoftwareGl: boolean;

  constructor(isSoftwareGl: boolean) {
    this.isSoftwareGl = isSoftwareGl;
  }

  private ensureRenderer(): THREE.WebGLRenderer | null {
    if (this.renderer) return this.renderer;
    try {
      const r = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      r.setSize(400, 300);
      r.setPixelRatio(1);
      r.outputColorSpace = THREE.SRGBColorSpace;
      r.shadowMap.enabled = !this.isSoftwareGl;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.08;

      const pmrem = new THREE.PMREMGenerator(r);
      const roomEnv = new RoomEnvironment();
      this.envTex = pmrem.fromScene(roomEnv, 0.04).texture;
      roomEnv.dispose();
      pmrem.dispose();

      this.renderer = r;
      return r;
    } catch {
      return null;
    }
  }

  renderViews(blueprint: BlueprintChoice): BlueprintViews {
    const cached = this.cache.get(blueprint.id);
    if (cached) return cached;

    const renderer = this.ensureRenderer();
    if (!renderer) {
      return { frontImg: '', backImg: '' };
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9bd7f0);
    if (this.envTex) scene.environment = this.envTex;

    scene.add(new THREE.HemisphereLight(0xe6f7ff, 0x5c7a4e, 0.85));
    const dir = new THREE.DirectionalLight(0xfff5e0, 1.55);
    dir.position.set(10, 16, 12);
    dir.castShadow = !this.isSoftwareGl;
    dir.shadow.mapSize.set(512, 512);
    scene.add(dir);

    let minX = 99;
    let maxX = -99;
    let minZ = 99;
    let maxZ = -99;
    let maxY = 1;

    for (const b of blueprint.blocks) {
      minX = Math.min(minX, b.gx);
      maxX = Math.max(maxX, b.gx);
      minZ = Math.min(minZ, b.gz);
      maxZ = Math.max(maxZ, b.gz);
      maxY = Math.max(maxY, b.yBase + BLOCK_TYPES[b.type].stackHeight);
    }

    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const span = Math.max(maxX - minX + 2.2, maxZ - minZ + 2.2, maxY + 1.2);
    const padW = maxX - minX + 2.4;
    const padD = maxZ - minZ + 2.4;

    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(padW, 0.5, padD),
      new THREE.MeshStandardMaterial({ color: 0x5d9b54, roughness: 0.9 })
    );
    pad.position.set(cx, -0.25, cz);
    pad.receiveShadow = true;
    scene.add(pad);

    const cliff = new THREE.Mesh(
      new THREE.BoxGeometry(padW - 0.16, 0.55, padD - 0.16),
      new THREE.MeshStandardMaterial({ color: 0x6b5344, roughness: 0.95 })
    );
    cliff.position.set(cx, -0.76, cz);
    scene.add(cliff);

    for (const b of blueprint.blocks) {
      const g = new THREE.Group();
      g.position.set(b.gx, b.yBase, b.gz);
      g.rotation.y = (b.rot || 0) * (Math.PI / 2);
      g.add(createBlockMesh(b.type, blueprint.palette, null));
      scene.add(g);
    }

    const cam = new THREE.PerspectiveCamera(38, 400 / 300, 0.1, 100);
    const dist = span * 1.48;
    const target = new THREE.Vector3(cx, maxY * 0.44, cz);

    cam.position.set(cx + dist * 0.62, maxY * 0.5 + dist * 0.58, cz + dist * 0.85);
    cam.lookAt(target);
    renderer.render(scene, cam);
    const frontImg = renderer.domElement.toDataURL('image/png');

    cam.position.set(cx - dist * 0.62, maxY * 0.5 + dist * 0.58, cz - dist * 0.85);
    cam.lookAt(target);
    renderer.render(scene, cam);
    const backImg = renderer.domElement.toDataURL('image/png');

    disposeObject3D(scene);

    const views = { frontImg, backImg };
    this.cache.set(blueprint.id, views);
    return views;
  }

  dispose(): void {
    this.cache.clear();
    if (this.envTex) {
      this.envTex.dispose();
      this.envTex = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
