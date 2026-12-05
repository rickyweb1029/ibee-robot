import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BlueprintSnapper } from './blueprintSnapper';
import {
  CharacterRig,
  createAllyMesh,
  createBlockMesh,
  createEnemyMesh,
  createGrassTexture,
  createHPBar,
  detectSoftwareWebGL,
  disposeObject3D,
  lanternMat,
  updateHPBar,
  warmWindowMat,
} from './meshes';
import { SoundFX } from './sound';
import {
  ArmyMode,
  ArmyOrder,
  BLOCK_TYPES,
  BlockPlacement,
  BlockTypeId,
  BlueprintChoice,
  BlueprintViews,
  BuildMode,
  BuiltModalData,
  ChecklistItem,
  ENEMY_CORE_Z,
  ENEMY_DEFS,
  EnemyTypeId,
  GameHUDState,
  GamePhase,
  getEnemyCastleLayout,
  getStageEnemyCount,
  LEVELS,
  PaletteId,
  ResultModalData,
  UNIT_DEFS,
  UnitTypeId,
} from './types';

interface BlockRecord {
  id: number;
  type: BlockTypeId;
  gx: number;
  yBase: number;
  gz: number;
  rot: number;
  palette: PaletteId;
  container: THREE.Group;
  hitBox: THREE.Mesh;
  hp: number;
  maxHp: number;
  hpBar?: THREE.Group;
  popScale?: number;
}

interface AllyRecord {
  id: number;
  type: UnitTypeId;
  gx: number;
  yBase: number;
  gz: number;
  homePos: THREE.Vector3;
  mesh: THREE.Group;
  hitBox: THREE.Mesh;
  hpBar: THREE.Group;
  hp: number;
  maxHp: number;
  range: number;
  dmg: number;
  cooldown: number;
  cdTimer: number;
  speed: number;
  splash: number;
  melee: boolean;
  siegeMult: number;
  slowDuration: number;
  healAmount: number;
  dmgReduction: number;
  idlePhase: number;
  walkPhase: number;
  attackAnim: number;
  isMoving: boolean;
}

interface EnemyRecord {
  id: number;
  type: EnemyTypeId;
  mesh: THREE.Group;
  hpBar: THREE.Group;
  hp: number;
  maxHp: number;
  dmg: number;
  siegeDmg: number;
  speed: number;
  cooldown: number;
  cdTimer: number;
  slowTimer: number;
  suicide: boolean;
  splashRadius: number;
  isBoss: boolean;
  bobPhase: number;
  attackAnim: number;
  isMoving: boolean;
}

type ProjectileStyle = 'arrow' | 'fire' | 'frost' | 'holy' | 'cannon';

interface ProjectileRecord {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  targetEnemy: EnemyRecord | null;
  targetEnemyBlock: BlockRecord | null;
  targetEnemyCore: boolean;
  t: number;
  speed: number;
  dmg: number;
  siegeMult: number;
  slowDuration: number;
  style: ProjectileStyle;
  splash: number;
}

interface ParticleRecord {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface ArmySnapshotItem {
  type: UnitTypeId;
  gx: number;
  yBase: number;
  gz: number;
}

// Pre-allocated math helpers for zero-GC animation loop
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dayDirColor = new THREE.Color(0xfff5e0);
const _nightDirColor = new THREE.Color(0x9bb8ff);
const _dayGrassColor = new THREE.Color(0xffffff);
const _nightGrassColor = new THREE.Color(0x526e5a);
const _daySeaColor = new THREE.Color(0x2c7da0);
const _nightSeaColor = new THREE.Color(0x0c1e35);

export class CastleDefenseEngine {
  private readonly GRID_HALF = 7;
  private container: HTMLElement;
  private onStateChange: (state: GameHUDState) => void;
  private isSoftwareGl: boolean;

  private blocks: BlockRecord[] = [];
  private savedCastleSnapshot: BlockPlacement[] = [];
  private savedArmySnapshot: ArmySnapshotItem[] = [];
  private nextId = 1;

  private selectedType: BlockTypeId = 'stone';
  private selectedPalette: PaletteId = 'royal';
  private buildMode: BuildMode = 'build';
  private rotationSteps = 0;

  private phase: GamePhase = 'build';
  private isSandbox = false;
  private stageNumber = 1;
  private sandboxWave = 1;
  private currentStageIdx = 0;
  private stageName = '第 1 關';
  private activeBlueprint: BlueprintChoice | null = null;
  private blueprintViews: BlueprintViews = { frontImg: '', backImg: '' };
  private showingBackView = false;

  private timerRunning = false;
  private timeLeft = 90;
  private lastTickSec = -1;
  private hintsLeft = 2;

  private matchCount = 0;
  private targetCount = 0;
  private extraCount = 0;
  private progressPct = 0;
  private checklist: ChecklistItem[] = [];

  private gold = 300;
  private maxGold = 300;
  private selectedUnitType: UnitTypeId = 'archer';
  private armyMode: ArmyMode = 'deploy';
  private armyOrder: ArmyOrder = 'attack';
  private allies: AllyRecord[] = [];
  private enemies: EnemyRecord[] = [];
  private enemyBlocks: BlockRecord[] = [];
  private enemyCastleInitialCount = 0;
  private hasEnemyCastle = false;
  private enemyCoreMaxHp = 420;
  private enemyCoreHp = 420;
  private projectiles: ProjectileRecord[] = [];
  private particles: ParticleRecord[] = [];
  private readonly coreMaxHp = 500;
  private coreHp = 500;
  private battleDuration = 32;
  private kills = 0;
  private bossKills = 0;
  private totalEnemies = getStageEnemyCount(1);
  private spawnedEnemies = 0;
  private spawnTimer = 0;
  private waveIndex = 0;
  private battleSpeed: 1 | 2 = 1;

  private isNight = false;
  private nightMix = 0;
  private targetNightMix = 0;
  private history: string[] = [];
  private historyIndex = -1;
  private hitMeshes: THREE.Mesh[] = [];
  private allyHitMeshes: THREE.Mesh[] = [];
  private flagPivots: THREE.Object3D[] = [];

  private drawModalOpen = false;
  private drawChoices: BlueprintChoice[] = [];
  private builtModal: BuiltModalData | null = null;
  private resultModal: ResultModalData | null = null;
  private toastMessage: string | null = null;
  private toastTimer: number | null = null;
  private hintTimer: number | null = null;
  private webglError: string | null = null;

  private sfx: SoundFX;
  private snapper: BlueprintSnapper;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private envTex: THREE.Texture | null = null;
  private grassTex: THREE.CanvasTexture | null = null;
  private daySky = new THREE.Color(0x8ecae6);
  private nightSky = new THREE.Color(0x0b132b);
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private islandMat!: THREE.MeshStandardMaterial;
  private seaMat!: THREE.MeshStandardMaterial;
  private starMat!: THREE.PointsMaterial;
  private groundPlane!: THREE.Mesh;

  private blockGroup!: THREE.Group;
  private enemyIslandGroup!: THREE.Group;
  private enemyBlockGroup!: THREE.Group;
  private hintGroup!: THREE.Group;
  private armyGroup!: THREE.Group;
  private enemyGroup!: THREE.Group;
  private fxGroup!: THREE.Group;
  private foundationGroup!: THREE.Group;
  private coreGroup!: THREE.Group;
  private coreCrystal!: THREE.Mesh;
  private coreBeam!: THREE.Mesh;
  private coreBar!: THREE.Group;
  private enemyCoreGroup!: THREE.Group;
  private enemyCoreCrystal!: THREE.Mesh;
  private enemyCoreBeam!: THREE.Mesh;
  private enemyCoreBar!: THREE.Group;

  private ghostGroup!: THREE.Group;
  private armyGhost!: THREE.Group;
  private eraseHighlight!: THREE.LineSegments;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private snapTarget: { gx: number; yBase: number; gz: number } | null = null;
  private armyTarget: { gx: number; yBase: number; gz: number } | null = null;
  private hoveredEraseId: number | null = null;
  private hoveredRefundId: number | null = null;
  private lastRaycastMs = 0;

  private clock = new THREE.Clock();
  private frameId = 0;
  private isDisposed = false;
  private contextLost = false;
  private lastHudBroadcast = 0;

  // Bound event listeners for clean teardown
  private downX = 0;
  private downY = 0;
  private downBtn = 0;
  private onPointerDownBound!: (e: PointerEvent) => void;
  private onPointerMoveBound!: (e: PointerEvent) => void;
  private onPointerLeaveBound!: () => void;
  private onPointerUpBound!: (e: PointerEvent) => void;
  private onContextMenuBound!: (e: MouseEvent) => void;
  private onKeyDownBound!: (e: KeyboardEvent) => void;
  private onResizeBound!: () => void;
  private onContextLostBound!: (e: Event) => void;
  private onContextRestoredBound!: () => void;

  constructor(container: HTMLElement, onStateChange: (state: GameHUDState) => void) {
    this.container = container;
    this.onStateChange = onStateChange;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.sfx = new SoundFX();
    this.snapper = new BlueprintSnapper(this.isSoftwareGl);

    if (!this.initScene()) {
      this.webglError = '無法初始化 3D WebGL 畫面，請確認瀏覽器已啟用硬體加速或 WebGL 支援。';
      this.emitState();
      return;
    }

    this.initEnvironment();
    this.initCoreCrystal();
    this.initGhostAndHighlighter();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.openCardDrawModal(1);
    this.clock.start();
    this.animate();
  }

  private initScene(): boolean {
    try {
      this.scene = new THREE.Scene();
      this.scene.background = this.daySky.clone();
      this.scene.fog = new THREE.FogExp2(0x8ecae6, 0.0135);

      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 180);
      this.camera.position.set(11.5, 10.5, 13.8);

      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
      );
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;

      this.renderer.domElement.style.display = 'block';
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.renderer.domElement.style.touchAction = 'none';
      this.container.appendChild(this.renderer.domElement);

      // Studio PBR Environment Map on all devices
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envTex = pmrem.fromScene(roomEnv, 0.04).texture;
      this.scene.environment = this.envTex;
      roomEnv.dispose();
      pmrem.dispose();

      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = !this.isSoftwareGl;
      this.controls.dampingFactor = 0.07;
      this.controls.maxPolarAngle = Math.PI * 0.47;
      this.controls.minDistance = 4.8;
      this.controls.maxDistance = 40;
      this.controls.target.set(0, 1.1, 0);

      // Balanced 3-point warm/cool outdoor rig
      this.hemiLight = new THREE.HemisphereLight(0xdff3ff, 0x5c7a4e, 0.8);
      this.scene.add(this.hemiLight);

      this.dirLight = new THREE.DirectionalLight(0xfff5e0, 1.65);
      this.dirLight.position.set(14, 22, 12);
      this.dirLight.castShadow = !this.isSoftwareGl;
      this.dirLight.shadow.mapSize.set(2048, 2048);
      const d = 18;
      this.dirLight.shadow.camera.left = -d;
      this.dirLight.shadow.camera.right = d;
      this.dirLight.shadow.camera.top = d;
      this.dirLight.shadow.camera.bottom = -d;
      this.dirLight.shadow.bias = -0.0005;
      this.dirLight.shadow.normalBias = 0.02;
      this.scene.add(this.dirLight);

      this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.35);
      this.rimLight.position.set(-14, 10, -14);
      this.scene.add(this.rimLight);

      this.blockGroup = new THREE.Group();
      this.enemyIslandGroup = new THREE.Group();
      this.enemyBlockGroup = new THREE.Group();
      this.hintGroup = new THREE.Group();
      this.armyGroup = new THREE.Group();
      this.enemyGroup = new THREE.Group();
      this.fxGroup = new THREE.Group();
      this.foundationGroup = new THREE.Group();
      this.scene.add(
        this.blockGroup,
        this.enemyIslandGroup,
        this.enemyBlockGroup,
        this.hintGroup,
        this.armyGroup,
        this.enemyGroup,
        this.fxGroup,
        this.foundationGroup
      );
      return true;
    } catch {
      return false;
    }
  }

  private initEnvironment(): void {
    const boardSize = this.GRID_HALF * 2 + 1;
    this.grassTex = createGrassTexture(this.renderer.capabilities.getMaxAnisotropy());
    this.islandMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.grassTex,
      roughness: 0.92,
      metalness: 0.02,
    });

    const island = new THREE.Mesh(
      new THREE.BoxGeometry(boardSize + 1.4, 1.2, boardSize + 1.4),
      this.islandMat
    );
    island.position.set(0, -0.605, 0);
    island.receiveShadow = true;
    this.scene.add(island);

    // Multi-tiered natural cliff foundation
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x6b5344, roughness: 0.94 });
    const deepCliffMat = new THREE.MeshStandardMaterial({ color: 0x524036, roughness: 0.96 });
    const cliff = new THREE.Mesh(
      new THREE.BoxGeometry(boardSize + 1.0, 1.4, boardSize + 1.0),
      cliffMat
    );
    cliff.position.set(0, -1.85, 0);
    this.scene.add(cliff);

    const cliffBase = new THREE.Mesh(
      new THREE.BoxGeometry(boardSize + 2.4, 0.8, boardSize + 2.4),
      deepCliffMat
    );
    cliffBase.position.set(0, -2.55, 0);
    this.scene.add(cliffBase);

    // Coastal sea extending smoothly to fog horizon
    this.seaMat = new THREE.MeshStandardMaterial({
      color: 0x2c7da0,
      roughness: 0.28,
      metalness: 0.18,
    });
    const sea = new THREE.Mesh(new THREE.CircleGeometry(95, 48), this.seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -2.25;
    sea.receiveShadow = true;
    this.scene.add(sea);

    // Subtle coastal rock outcrops around the island perimeter
    const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64625e, roughness: 0.92 });
    const rockCoords: Array<[number, number, number, number]> = [
      [-10.2, -2.0, -9.5, 1.2],
      [10.8, -2.1, -8.8, 1.0],
      [11.4, -2.0, 9.6, 1.3],
      [-11.0, -2.1, 10.2, 0.95],
      [0.5, -2.2, -14.8, 1.1],
      [-12.2, -2.1, 1.2, 1.05],
      [12.0, -2.1, -0.8, 0.9],
    ];
    for (const [rx, ry, rz, rs] of rockCoords) {
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(rx, ry, rz);
      rock.scale.set(rs * 1.4, rs * 0.7, rs * 1.2);
      rock.rotation.set(0.2, rx * 0.7, 0.1);
      this.scene.add(rock);
    }

    // Northern Enemy Fortress Peninsula (visible from Stage 2+)
    const enemyGrassMat = new THREE.MeshStandardMaterial({
      color: 0x7c6a62,
      roughness: 0.92,
      metalness: 0.04,
    });
    const enemyBastion = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, 1.2, 5.2),
      enemyGrassMat
    );
    enemyBastion.position.set(0, -0.605, ENEMY_CORE_Z - 0.3);
    enemyBastion.receiveShadow = true;

    const enemyCliff = new THREE.Mesh(
      new THREE.BoxGeometry(10.2, 1.4, 4.8),
      cliffMat
    );
    enemyCliff.position.set(0, -1.85, ENEMY_CORE_Z - 0.3);

    const bridgeMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.85,
    });
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.34, 1.8), bridgeMat);
    bridgeDeck.position.set(0, -0.17, -7.85);
    bridgeDeck.receiveShadow = true;

    const railMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.8 });
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.35, 1.7), railMat);
    leftRail.position.set(-3.45, 0.17, -7.85);
    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.35, 1.7), railMat);
    rightRail.position.set(3.45, 0.17, -7.85);

    this.enemyIslandGroup.add(enemyBastion, enemyCliff, bridgeDeck, leftRail, rightRail);
    this.enemyIslandGroup.visible = false;

    const planeGeo = new THREE.PlaneGeometry(boardSize, boardSize);
    planeGeo.rotateX(-Math.PI / 2);
    this.groundPlane = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ visible: false }));
    this.scene.add(this.groundPlane);

    const gridHelper = new THREE.GridHelper(boardSize, boardSize, 0x2d4f28, 0x3f6b38);
    gridHelper.position.y = 0.02;
    const gridMat = gridHelper.material as THREE.LineBasicMaterial;
    gridMat.transparent = true;
    gridMat.opacity = 0.38;
    gridMat.polygonOffset = true;
    gridMat.polygonOffsetFactor = -1;
    gridMat.polygonOffsetUnits = -1;
    this.scene.add(gridHelper);

    // Night sky starfield
    const starPos = new Float32Array(360 * 3);
    for (let i = 0; i < 360; i++) {
      const t = Math.random() * Math.PI * 2;
      const p = Math.random() * Math.PI * 0.44;
      const r = 56 + Math.random() * 14;
      starPos[i * 3] = r * Math.sin(p) * Math.cos(t);
      starPos[i * 3 + 1] = r * Math.cos(p) + 4;
      starPos[i * 3 + 2] = r * Math.sin(p) * Math.sin(t);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.45,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.scene.add(new THREE.Points(starGeo, this.starMat));
  }

  private initCoreCrystal(): void {
    this.coreGroup = new THREE.Group();
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.44, 0.16, 12),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.65 })
    );
    ped.position.y = 0.08;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.035, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xf4c542, roughness: 0.25, metalness: 0.85 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.16;

    // Radiant Life Light Tower spire
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.22, 0.66, 8),
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.35,
      })
    );
    spire.position.y = 0.49;

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.024, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xf4c542, roughness: 0.25, metalness: 0.85 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.78;

    this.coreCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.25,
        roughness: 0.16,
        metalness: 0.25,
      })
    );
    this.coreCrystal.position.y = 1.08;

    this.coreBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.24, 3.6, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.coreBeam.position.y = 1.98;

    this.coreBar = createHPBar(1.15);
    this.coreBar.position.y = 1.64;

    this.coreGroup.add(ped, ring, spire, collar, this.coreCrystal, this.coreBeam, this.coreBar);
    this.coreGroup.visible = false;
    this.scene.add(this.coreGroup);

    // Crimson Enemy Life Light Tower (Stage 2+)
    this.enemyCoreGroup = new THREE.Group();
    const ePed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.46, 0.16, 12),
      new THREE.MeshStandardMaterial({ color: 0x3f2d2e, roughness: 0.45, metalness: 0.65 })
    );
    ePed.position.y = 0.08;

    const eRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.035, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.28, metalness: 0.8 })
    );
    eRing.rotation.x = Math.PI / 2;
    eRing.position.y = 0.16;

    const eSpire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.22, 0.66, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfca5a5,
        emissive: 0xdc2626,
        emissiveIntensity: 0.85,
        roughness: 0.22,
        metalness: 0.35,
      })
    );
    eSpire.position.y = 0.49;

    const eCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.024, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 })
    );
    eCollar.rotation.x = Math.PI / 2;
    eCollar.position.y = 0.78;

    this.enemyCoreCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.29, 0),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xf97316,
        emissiveIntensity: 1.3,
        roughness: 0.18,
        metalness: 0.25,
      })
    );
    this.enemyCoreCrystal.position.y = 1.08;

    this.enemyCoreBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.25, 3.8, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.enemyCoreBeam.position.y = 2.08;

    this.enemyCoreBar = createHPBar(1.2);
    this.enemyCoreBar.position.y = 1.66;

    this.enemyCoreGroup.add(
      ePed,
      eRing,
      eSpire,
      eCollar,
      this.enemyCoreCrystal,
      this.enemyCoreBeam,
      this.enemyCoreBar
    );
    this.enemyCoreGroup.position.set(0, 0, ENEMY_CORE_Z);
    this.enemyCoreGroup.visible = false;
    this.scene.add(this.enemyCoreGroup);
  }

  private clearEnemyCastle(): void {
    this.enemyBlocks = [];
    this.enemyCastleInitialCount = 0;
    this.hasEnemyCastle = false;
    while (this.enemyBlockGroup.children.length) {
      const child = this.enemyBlockGroup.children[0];
      this.enemyBlockGroup.remove(child);
      disposeObject3D(child);
    }
    this.enemyIslandGroup.visible = false;
    this.enemyCoreGroup.visible = false;
  }

  private setupEnemyCastleForStage(activeStageNum: number): void {
    this.clearEnemyCastle();
    const layout = getEnemyCastleLayout(activeStageNum);
    if (layout.blocks.length === 0) return;

    this.hasEnemyCastle = true;
    this.enemyCoreMaxHp = layout.coreMaxHp;
    this.enemyCoreHp = layout.coreMaxHp;
    this.enemyCastleInitialCount = layout.blocks.length;
    this.enemyIslandGroup.visible = true;
    this.enemyCoreGroup.visible = true;
    this.enemyCoreGroup.position.set(0, 0, ENEMY_CORE_Z);
    updateHPBar(this.enemyCoreBar, 1, false);

    for (const bp of layout.blocks) {
      const container = new THREE.Group();
      container.position.set(bp.gx, bp.yBase, bp.gz);
      container.rotation.y = (bp.rot || 0) * (Math.PI / 2);

      const mesh = createBlockMesh(bp.type, 'crimson', null);
      container.add(mesh);

      const maxHp = Math.round(BLOCK_TYPES[bp.type].maxHp * 0.72);
      const hpBar = createHPBar(0.75);
      hpBar.position.y = BLOCK_TYPES[bp.type].stackHeight + 0.25;
      container.add(hpBar);
      updateHPBar(hpBar, 1);

      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(1, Math.max(0.5, BLOCK_TYPES[bp.type].stackHeight), 1),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.y = BLOCK_TYPES[bp.type].stackHeight / 2;
      container.add(hitBox);

      this.enemyBlockGroup.add(container);
      this.enemyBlocks.push({
        id: this.nextId++,
        type: bp.type,
        gx: bp.gx,
        yBase: bp.yBase,
        gz: bp.gz,
        rot: bp.rot || 0,
        palette: 'crimson',
        container,
        hitBox,
        hpBar,
        hp: maxHp,
        maxHp,
      });
    }
  }

  private updateCoreCrystalElevation(): void {
    let topY = 0;
    for (const b of this.blocks) {
      if (b.gx === 0 && b.gz === 0) {
        topY = Math.max(topY, b.yBase + BLOCK_TYPES[b.type].stackHeight);
      }
    }
    this.coreGroup.position.set(0, topY, 0);
  }

  private initGhostAndHighlighter(): void {
    this.ghostGroup = new THREE.Group();
    this.ghostGroup.visible = false;
    this.scene.add(this.ghostGroup);
    this.rebuildGhostMesh();

    this.armyGhost = new THREE.Group();
    this.armyGhost.visible = false;
    this.scene.add(this.armyGhost);
    this.rebuildArmyGhost();

    const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.06, 1.06, 1.06));
    this.eraseHighlight = new THREE.LineSegments(
      edgeGeo,
      new THREE.LineBasicMaterial({ color: 0xff4d4f })
    );
    this.eraseHighlight.visible = false;
    this.scene.add(this.eraseHighlight);
  }

  private rebuildGhostMesh(): void {
    while (this.ghostGroup.children.length) {
      const child = this.ghostGroup.children[0];
      this.ghostGroup.remove(child);
      disposeObject3D(child);
    }
    this.ghostGroup.add(createBlockMesh(this.selectedType, this.selectedPalette, 'build'));
    this.ghostGroup.rotation.y = this.rotationSteps * (Math.PI / 2);
  }

  private rebuildArmyGhost(): void {
    while (this.armyGhost.children.length) {
      const child = this.armyGhost.children[0];
      this.armyGhost.remove(child);
      disposeObject3D(child);
    }
    this.armyGhost.add(createAllyMesh(this.selectedUnitType, true));
    const def = UNIT_DEFS[this.selectedUnitType];
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(def.range - 0.08, def.range, 36),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    this.armyGhost.add(ring);
  }

  private updateFoundationFrame(bp: BlueprintChoice | null): void {
    while (this.foundationGroup.children.length) {
      const child = this.foundationGroup.children[0];
      this.foundationGroup.remove(child);
      disposeObject3D(child);
    }
    if (!bp) return;
    let minX = 99;
    let maxX = -99;
    let minZ = 99;
    let maxZ = -99;
    for (const b of bp.blocks) {
      minX = Math.min(minX, b.gx);
      maxX = Math.max(maxX, b.gx);
      minZ = Math.min(minZ, b.gz);
      maxZ = Math.max(maxZ, b.gz);
    }
    const w = maxX - minX + 1.08;
    const d = maxZ - minZ + 1.08;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.02, d));
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.78 })
    );
    line.position.set(cx, 0.025, cz);
    this.foundationGroup.add(line);
  }

  /* =========================================================
     Public API for React UI
     ========================================================= */

  getBlueprintPreview(bp: BlueprintChoice): BlueprintViews {
    return this.snapper.renderViews(bp);
  }

  openCardDrawModal(stageNumber = this.stageNumber): void {
    this.timerRunning = false;
    this.phase = 'build';
    this.isSandbox = false;
    this.stageNumber = Math.max(1, Math.floor(stageNumber));
    this.currentStageIdx = (this.stageNumber - 1) % LEVELS.length;
    this.totalEnemies = getStageEnemyCount(this.stageNumber);
    this.spawnedEnemies = 0;
    this.builtModal = null;
    this.resultModal = null;
    this.clearBattleEntities();
    this.clearEnemyCastle();
    this.coreGroup.visible = false;
    this.ghostGroup.visible = false;
    this.armyGhost.visible = false;
    this.eraseHighlight.visible = false;

    const stageObj = LEVELS[this.currentStageIdx];
    this.stageName = `第 ${this.stageNumber} 關`;
    this.drawChoices = [...stageObj.choices].sort(() => Math.random() - 0.5);
    this.drawModalOpen = true;
    this.emitState();
  }

  pickBlueprintCard(bp: BlueprintChoice): BlueprintViews {
    this.sfx.playCardFlip();
    const views = this.snapper.renderViews(bp);
    this.activeBlueprint = bp;
    this.blueprintViews = views;
    this.showingBackView = false;
    this.emitState();
    return views;
  }

  startChallengeMission(): void {
    if (!this.activeBlueprint) return;
    const stageObj = LEVELS[this.currentStageIdx];
    this.phase = 'build';
    this.isSandbox = false;
    this.selectedPalette = this.activeBlueprint.palette;
    this.clearAll(false);
    this.clearBattleEntities();
    this.history = [];
    this.historyIndex = -1;
    this.pushHistory();

    this.timeLeft = stageObj.timeLimit;
    this.lastTickSec = Math.ceil(this.timeLeft);
    this.hintsLeft = 2;
    this.timerRunning = true;
    this.drawModalOpen = false;
    this.builtModal = null;
    this.resultModal = null;

    this.totalEnemies = getStageEnemyCount(this.stageNumber);
    this.spawnedEnemies = 0;
    this.stageName = `第 ${this.stageNumber} 關：${this.activeBlueprint.name}`;
    this.coreGroup.visible = false;
    this.ghostGroup.visible = false;
    this.armyGhost.visible = false;
    this.eraseHighlight.visible = false;

    this.updateFoundationFrame(this.activeBlueprint);
    this.rebuildGhostMesh();
    this.evaluateProgress();
    this.sfx.playClick(680);
    this.emitState();
  }

  selectBlockType(type: BlockTypeId): void {
    this.selectedType = type;
    this.buildMode = 'build';
    this.ghostGroup.visible = false;
    this.eraseHighlight.visible = false;
    this.rebuildGhostMesh();
    this.sfx.playClick(580);
    this.emitState();
  }

  selectPalette(palette: PaletteId): void {
    this.selectedPalette = palette;
    this.rebuildGhostMesh();
    this.sfx.playClick(610);
    this.emitState();
  }

  setBuildMode(mode: BuildMode): void {
    this.buildMode = mode;
    this.ghostGroup.visible = false;
    this.eraseHighlight.visible = false;
    this.sfx.playClick(mode === 'build' ? 500 : 400);
    this.emitState();
  }

  rotateBlock(): void {
    this.rotationSteps = (this.rotationSteps + 1) % 4;
    this.ghostGroup.rotation.y = this.rotationSteps * (Math.PI / 2);
    this.sfx.playClick(720);
    this.emitState();
  }

  undo(): void {
    if (this.phase !== 'build' || this.historyIndex <= 0) return;
    this.historyIndex--;
    this.loadBlockList(JSON.parse(this.history[this.historyIndex]));
    this.sfx.playClick(420);
    this.emitState();
  }

  redo(): void {
    if (this.phase !== 'build' || this.historyIndex >= this.history.length - 1) return;
    this.historyIndex++;
    this.loadBlockList(JSON.parse(this.history[this.historyIndex]));
    this.sfx.playClick(620);
    this.emitState();
  }

  clearBoard(): void {
    if (this.phase !== 'build' || this.blocks.length === 0) return;
    this.clearAll(true);
    this.sfx.playRemove();
    this.emitState();
  }

  toggleRefAngle(): void {
    this.showingBackView = !this.showingBackView;
    this.sfx.playClick(640);
    this.emitState();
  }

  triggerGhostHint(): void {
    if (this.hintsLeft <= 0 || !this.activeBlueprint) return;
    this.hintsLeft--;

    while (this.hintGroup.children.length) {
      const child = this.hintGroup.children[0];
      this.hintGroup.remove(child);
      disposeObject3D(child);
    }
    for (const tb of this.activeBlueprint.blocks) {
      const g = new THREE.Group();
      g.position.set(tb.gx, tb.yBase, tb.gz);
      g.rotation.y = (tb.rot || 0) * (Math.PI / 2);
      g.add(createBlockMesh(tb.type, this.activeBlueprint.palette, 'hint'));
      this.hintGroup.add(g);
    }
    this.sfx.playClick(760);
    if (this.hintTimer) window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => {
      while (this.hintGroup.children.length) {
        const child = this.hintGroup.children[0];
        this.hintGroup.remove(child);
        disposeObject3D(child);
      }
    }, 3000);
    this.emitState();
  }

  toggleSandboxMode(): void {
    if (this.phase === 'battle') return;
    if (!this.isSandbox) {
      this.isSandbox = true;
      this.sandboxWave = 1;
      this.totalEnemies = getStageEnemyCount(this.sandboxWave);
      this.spawnedEnemies = 0;
      this.phase = 'build';
      this.timerRunning = false;
      this.drawModalOpen = false;
      this.builtModal = null;
      this.resultModal = null;
      this.clearBattleEntities();
      this.clearEnemyCastle();
      this.coreGroup.visible = false;
      this.updateFoundationFrame(null);
      this.stageName = `自由建城 · 第 ${this.sandboxWave} 波`;
      this.showToast('自由模式：設計城堡後點「建置軍隊守城」測試防禦！');
    } else {
      this.openCardDrawModal(this.stageNumber);
    }
    this.sfx.playClick(540);
    this.emitState();
  }

  toggleDayNight(): void {
    this.isNight = !this.isNight;
    this.targetNightMix = this.isNight ? 1 : 0;
    this.sfx.playClick(620);
    this.emitState();
  }

  toggleSound(): void {
    this.sfx.enabled = !this.sfx.enabled;
    if (this.sfx.enabled) this.sfx.playClick(660);
    this.emitState();
  }

  enterArmyPhase(preserveCastle = false): void {
    this.builtModal = null;
    this.resultModal = null;
    this.phase = 'army';
    this.timerRunning = false;
    this.ghostGroup.visible = false;
    this.armyGhost.visible = false;
    this.eraseHighlight.visible = false;

    if (!preserveCastle) {
      this.savedCastleSnapshot = this.serializeBlocks();
    }
    this.restoreCastleFromSnapshot();

    const activeStageNum = this.isSandbox ? this.sandboxWave : this.stageNumber;
    const stageObj = LEVELS[(activeStageNum - 1) % LEVELS.length];
    this.totalEnemies = getStageEnemyCount(activeStageNum);
    this.spawnedEnemies = 0;

    if (this.isSandbox) {
      this.maxGold = 450 + (this.sandboxWave - 1) * 100;
      this.stageName = `自由守城 · 第 ${this.sandboxWave} 波`;
    }
    this.gold = this.maxGold;
    this.coreHp = this.coreMaxHp;
    this.battleDuration = this.isSandbox
      ? 40 + (this.sandboxWave - 1) * 6
      : stageObj.defenseDuration + Math.max(0, this.stageNumber - LEVELS.length) * 6;
    this.timeLeft = this.battleDuration;
    this.clearBattleEntities();
    this.setupEnemyCastleForStage(activeStageNum);
    this.armyOrder = this.hasEnemyCastle ? 'attack' : 'defend';
    this.coreGroup.visible = true;
    this.updateCoreCrystalElevation();
    updateHPBar(this.coreBar, 1, false);
    this.sfx.playClick(640);
    this.emitState();
  }

  enterSandboxDefense(): void {
    if (this.blocks.length === 0) {
      this.showToast('請先建造至少 1 塊城堡積木，才能進入守城！');
      return;
    }
    this.enterArmyPhase(false);
  }

  backToSandboxBuild(): void {
    if (!this.isSandbox) return;
    this.phase = 'build';
    this.timerRunning = false;
    this.clearBattleEntities();
    this.clearEnemyCastle();
    this.restoreCastleFromSnapshot();
    this.coreGroup.visible = false;
    this.ghostGroup.visible = false;
    this.armyGhost.visible = false;
    this.eraseHighlight.visible = false;
    this.stageName = `自由建城 · 第 ${this.sandboxWave} 波`;
    this.sfx.playClick(520);
    this.emitState();
  }

  selectUnitType(unit: UnitTypeId): void {
    this.selectedUnitType = unit;
    this.armyMode = 'deploy';
    this.armyGhost.visible = false;
    this.eraseHighlight.visible = false;
    this.rebuildArmyGhost();
    this.sfx.playClick(620);
    this.emitState();
  }

  setArmyMode(mode: ArmyMode): void {
    this.armyMode = mode;
    this.armyGhost.visible = false;
    this.eraseHighlight.visible = false;
    this.sfx.playClick(mode === 'deploy' ? 520 : 420);
    this.emitState();
  }

  launchEnemyAttack(): void {
    if (this.blocks.length === 0) {
      this.showToast('請先建造至少 1 塊城堡積木才能開始守城！');
      return;
    }
    if (this.allies.length === 0) {
      this.showToast('請先部署至少 1 名守城軍隊，否則軍隊全滅將立即判負！');
      return;
    }

    this.savedArmySnapshot = this.allies.map((a) => ({
      type: a.type,
      gx: a.gx,
      yBase: a.yBase,
      gz: a.gz,
    }));

    this.phase = 'battle';
    const activeStageNum = this.isSandbox ? this.sandboxWave : this.stageNumber;
    const stageObj = LEVELS[(activeStageNum - 1) % LEVELS.length];
    this.totalEnemies = getStageEnemyCount(activeStageNum);
    this.spawnedEnemies = 0;
    this.battleDuration = this.isSandbox
      ? 40 + (this.sandboxWave - 1) * 6
      : stageObj.defenseDuration + Math.max(0, this.stageNumber - LEVELS.length) * 6;
    this.timeLeft = this.battleDuration;
    this.lastTickSec = Math.ceil(this.timeLeft);
    this.timerRunning = true;

    this.kills = 0;
    this.bossKills = 0;
    this.spawnTimer = 0.5;
    this.waveIndex = 0;
    this.battleSpeed = 1;
    this.armyOrder = this.hasEnemyCastle ? 'attack' : 'defend';
    this.ghostGroup.visible = false;
    this.armyGhost.visible = false;
    this.eraseHighlight.visible = false;

    // On Stage 2+, deploy an immediate vanguard garrison outside the Enemy Castle
    if (this.hasEnemyCastle) {
      const garrisonCount = Math.min(4, this.totalEnemies);
      for (let g = 0; g < garrisonCount; g++) {
        this.spawnEnemy(undefined, true);
      }
      this.spawnedEnemies += garrisonCount;
    }

    this.sfx.playWarHorn();
    this.showToast(
      this.hasEnemyCastle
        ? `第 ${activeStageNum} 關雙城決戰！攻爆敵方光塔、拆光敵城或全殲 ${this.totalEnemies} 名敵軍即勝！`
        : `第 1 關敵軍進攻！共 ${this.totalEnemies} 名敵軍來襲，守住生命光塔！`
    );
    this.emitState();
  }

  toggleArmyOrder(): void {
    if (!this.hasEnemyCastle) return;
    this.armyOrder = this.armyOrder === 'attack' ? 'defend' : 'attack';
    this.sfx.playClick(this.armyOrder === 'attack' ? 740 : 520);
    this.showToast(
      this.armyOrder === 'attack'
        ? '⚔️ 全軍進攻！我軍朝敵軍城堡發動總攻！'
        : '🛡️ 回防城堡！我軍撤回守衛生命光塔！'
    );
    this.emitState();
  }

  toggleBattleSpeed(): void {
    this.battleSpeed = this.battleSpeed === 1 ? 2 : 1;
    this.sfx.playClick(680);
    this.emitState();
  }

  redeployPreviousArmy(): void {
    this.resultModal = null;
    this.enterArmyPhase(true);
    for (const u of this.savedArmySnapshot) {
      this.selectedUnitType = u.type;
      this.deployAllyAt(u.gx, u.yBase, u.gz, true);
    }
    this.rebuildArmyGhost();
    this.emitState();
  }

  retryStage(): void {
    this.resultModal = null;
    if (this.isSandbox) {
      this.backToSandboxBuild();
    } else {
      this.openCardDrawModal(this.stageNumber);
    }
  }

  nextStage(): void {
    this.resultModal = null;
    if (this.isSandbox) {
      this.sandboxWave++;
      this.enterArmyPhase(true);
    } else {
      this.stageNumber++;
      this.openCardDrawModal(this.stageNumber);
    }
  }

  /* =========================================================
     Internal Gameplay Logic
     ========================================================= */

  private onCastleBuiltVictory(): void {
    this.timerRunning = false;
    this.sfx.playWin();
    const stageObj = LEVELS[this.currentStageIdx];
    const extraStageGold = Math.max(0, this.stageNumber - LEVELS.length) * 90;
    const bonusGold = Math.round(this.timeLeft * 1.5);
    this.maxGold = stageObj.baseGold + extraStageGold + bonusGold;
    this.gold = this.maxGold;
    this.builtModal = { bonusGold, totalGold: this.maxGold };
    this.emitState();
  }

  private restoreCastleFromSnapshot(): void {
    if (this.savedCastleSnapshot.length > 0) {
      this.loadBlockList(this.savedCastleSnapshot);
    }
    for (const b of this.blocks) {
      b.maxHp = BLOCK_TYPES[b.type].maxHp;
      b.hp = b.maxHp;
      if (!b.hpBar) {
        b.hpBar = createHPBar(0.75);
        b.hpBar.position.y = BLOCK_TYPES[b.type].stackHeight + 0.25;
        b.container.add(b.hpBar);
      }
      updateHPBar(b.hpBar, 1);
    }
  }

  private deployAllyAt(gx: number, yBase: number, gz: number, silent = false): boolean {
    const def = UNIT_DEFS[this.selectedUnitType];
    if (this.gold < def.cost) {
      if (!silent) this.showToast('軍費不足！可撤回部分兵種或直接進攻');
      return false;
    }
    if (this.allies.some((a) => a.gx === gx && a.gz === gz && Math.abs(a.yBase - yBase) < 0.2)) {
      if (!silent) this.showToast('該位置已有駐軍');
      return false;
    }
    if (gx === 0 && gz === 0 && Math.abs(yBase - this.coreGroup.position.y) < 0.2) {
      if (!silent) this.showToast('生命光塔位置無法站人');
      return false;
    }

    let onTower = false;
    let onBattlement = false;
    const under = this.blocks.find(
      (b) =>
        b.gx === gx &&
        b.gz === gz &&
        Math.abs(b.yBase + BLOCK_TYPES[b.type].stackHeight - yBase) < 0.06
    );
    if (under) {
      if (under.type === 'tower') onTower = true;
      if (under.type === 'battlement') onBattlement = true;
    }

    const mesh = createAllyMesh(this.selectedUnitType, false);
    mesh.position.set(gx, yBase, gz);

    const hpBar = createHPBar(0.65);
    hpBar.position.y = 1.22;
    mesh.add(hpBar);

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 1.08, 0.85),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.54;
    const allyId = this.nextId++;
    hitBox.userData.allyId = allyId;
    mesh.add(hitBox);

    this.armyGroup.add(mesh);
    this.allyHitMeshes.push(hitBox);

    const flagAura = this.blocks.some(
      (b) => b.type === 'flag' && Math.hypot(b.gx - gx, b.gz - gz) <= 2.6
    );
    const rangeMult = (onTower ? 1.35 : 1.0) + (yBase >= 1 ? 0.12 * Math.min(2, yBase) : 0);
    const cdMult = flagAura ? 0.82 : 1.0;

    this.allies.push({
      id: allyId,
      type: this.selectedUnitType,
      gx,
      yBase,
      gz,
      homePos: new THREE.Vector3(gx, yBase, gz),
      mesh,
      hitBox,
      hpBar,
      hp: def.maxHp,
      maxHp: def.maxHp,
      range: def.range * rangeMult,
      dmg: def.dmg,
      cooldown: def.cooldown * cdMult,
      cdTimer: Math.random() * 0.3,
      speed: def.speed,
      splash: def.splash,
      melee: def.melee,
      siegeMult: def.siegeMult ?? 1.0,
      slowDuration: def.slowDuration ?? 0,
      healAmount: def.healAmount ?? 0,
      dmgReduction: onBattlement ? 0.3 : 0,
      idlePhase: Math.random() * Math.PI * 2,
      walkPhase: 0,
      attackAnim: 0,
      isMoving: false,
    });

    this.gold -= def.cost;
    if (!silent) {
      this.sfx.playPlace(120);
      this.emitState();
    }
    return true;
  }

  private refundAllyById(allyId: number): boolean {
    const idx = this.allies.findIndex((a) => a.id === allyId);
    if (idx === -1) return false;
    const a = this.allies[idx];
    this.gold += UNIT_DEFS[a.type].cost;
    this.armyGroup.remove(a.mesh);
    disposeObject3D(a.mesh);
    this.allyHitMeshes = this.allyHitMeshes.filter((m) => m !== a.hitBox);
    this.allies.splice(idx, 1);
    this.sfx.playRemove();
    this.emitState();
    return true;
  }

  private spawnEnemy(edgeOverride?: number, atEnemyCastle = false): void {
    const activeStageNum = this.isSandbox ? this.sandboxWave : this.stageNumber;
    const stageObj = LEVELS[(activeStageNum - 1) % LEVELS.length];
    const mix = stageObj.waveMix;
    const enemyType = mix[this.waveIndex % mix.length];
    this.waveIndex++;

    const def = ENEMY_DEFS[enemyType];
    let sx = 0;
    let sz = 0;

    if (this.hasEnemyCastle || atEnemyCastle) {
      // Spawn from the Enemy Fortress gate & flanks marching south
      const lane = this.waveIndex % 3;
      if (lane === 0) {
        sx = (Math.random() - 0.5) * 3.2;
        sz = ENEMY_CORE_Z + 1.85;
      } else if (lane === 1) {
        sx = -3.1 + (Math.random() - 0.5) * 1.2;
        sz = ENEMY_CORE_Z + 1.5;
      } else {
        sx = 3.1 + (Math.random() - 0.5) * 1.2;
        sz = ENEMY_CORE_Z + 1.5;
      }
    } else {
      const edge = edgeOverride !== undefined ? edgeOverride % 4 : Math.floor(Math.random() * 4);
      const offset = (Math.random() - 0.5) * 12;
      const r = this.GRID_HALF - 0.2;
      if (edge === 0) {
        sx = offset;
        sz = r;
      } else if (edge === 1) {
        sx = offset;
        sz = -r;
      } else if (edge === 2) {
        sx = r;
        sz = offset;
      } else {
        sx = -r;
        sz = offset;
      }
    }

    const mesh = createEnemyMesh(enemyType);
    mesh.position.set(sx, 0, sz);
    const isBoss = !!def.isBoss;
    const hpBar = createHPBar(isBoss ? 1.35 : 0.7);
    hpBar.position.y = (isBoss ? 1.18 : 1.12) * def.scale;
    mesh.add(hpBar);

    this.enemyGroup.add(mesh);
    this.enemies.push({
      id: this.nextId++,
      type: enemyType,
      mesh,
      hpBar,
      hp: def.maxHp,
      maxHp: def.maxHp,
      dmg: def.dmg,
      siegeDmg: def.siegeDmg,
      speed: def.speed,
      cooldown: def.cooldown,
      cdTimer: 0,
      slowTimer: 0,
      suicide: !!def.suicide,
      splashRadius: def.splashRadius ?? 0,
      isBoss,
      bobPhase: Math.random() * Math.PI * 2,
      attackAnim: 0,
      isMoving: true,
    });

    if (isBoss) {
      this.sfx.playMonsterRoar();
      this.spawnBurst(sx, 0.85, sz, enemyType === 'dragon' ? 0xf97316 : 0xfbbf24, 14);
      this.showToast(
        enemyType === 'dragon'
          ? '🔥 大型怪獸降臨！【熔岩巨龍】現身戰場，小心範圍烈焰重擊！'
          : '⚠️ 大型怪獸出擊！【巨岩魔像】正逼近城堡，注意重錘破城！'
      );
    }
  }

  private getProjectileStyleForUnit(unitType: UnitTypeId): ProjectileStyle {
    if (unitType === 'mage') return 'fire';
    if (unitType === 'frost') return 'frost';
    if (unitType === 'healer') return 'holy';
    if (unitType === 'cannoneer') return 'cannon';
    return 'arrow';
  }

  private spawnProjectile(
    startPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    targetEnemy: EnemyRecord | null,
    dmg: number,
    style: ProjectileStyle,
    splash: number,
    targetEnemyBlock: BlockRecord | null = null,
    targetEnemyCore = false,
    siegeMult = 1.0,
    slowDuration = 0
  ): void {
    const geo =
      style === 'cannon'
        ? new THREE.SphereGeometry(0.18, 10, 10)
        : style === 'fire' || style === 'holy'
          ? new THREE.SphereGeometry(0.15, 8, 8)
          : style === 'frost'
            ? new THREE.OctahedronGeometry(0.14, 0)
            : new THREE.BoxGeometry(0.06, 0.06, 0.42);
    const colorHex =
      style === 'cannon'
        ? 0x1e293b
        : style === 'fire'
          ? 0xf97316
          : style === 'frost'
            ? 0x38bdf8
            : style === 'holy'
              ? 0x6ee7b7
              : 0xfef08a;
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(startPos);
    this.fxGroup.add(mesh);

    const speed =
      style === 'cannon'
        ? 1.85
        : style === 'fire'
          ? 2.2
          : style === 'frost'
            ? 2.65
            : style === 'holy'
              ? 2.8
              : 3.4;

    this.projectiles.push({
      mesh,
      start: startPos.clone(),
      end: targetPos.clone(),
      targetEnemy,
      targetEnemyBlock,
      targetEnemyCore,
      t: 0,
      speed,
      dmg,
      siegeMult,
      slowDuration,
      style,
      splash,
    });
    this.sfx.playShoot(style !== 'arrow');
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.12, 0.12),
        new THREE.MeshBasicMaterial({ color: colorHex })
      );
      m.position.set(x, y, z);
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 4,
          1.5 + Math.random() * 3,
          (Math.random() - 0.5) * 4
        ),
        life: 0.45 + Math.random() * 0.25,
      });
    }
  }

  private updateBattle(rawDt: number, elapsed: number): void {
    const dt = rawDt * this.battleSpeed;
    const activeStageNum = this.isSandbox ? this.sandboxWave : this.stageNumber;

    if (this.spawnedEnemies < this.totalEnemies) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const remainingToSpawn = this.totalEnemies - this.spawnedEnemies;
        const baseBatch =
          activeStageNum <= 1
            ? 1
            : activeStageNum === 2
              ? this.waveIndex % 2 === 0
                ? 2
                : 1
              : Math.min(4, 2 + Math.floor((activeStageNum - 3) / 2));
        const toSpawn = Math.min(baseBatch, remainingToSpawn);
        const startEdge = Math.floor(Math.random() * 4);
        for (let k = 0; k < toSpawn; k++) {
          this.spawnEnemy(startEdge + k);
        }
        this.spawnedEnemies += toSpawn;

        const leftAfter = this.totalEnemies - this.spawnedEnemies;
        if (leftAfter > 0) {
          const spawnWindowLeft = Math.max(1.8, this.timeLeft - 4.5);
          const avgBatch = activeStageNum <= 1 ? 1 : activeStageNum === 2 ? 1.5 : Math.min(4, 2 + Math.floor((activeStageNum - 3) / 2));
          const idealInterval = (spawnWindowLeft / leftAfter) * avgBatch;
          this.spawnTimer = Math.max(0.45, Math.min(2.6, idealInterval * (0.86 + Math.random() * 0.28)));
        }
      }
    }

    // Update Allies (Defend or Assault Enemy Castle)
    const assaulting = this.hasEnemyCastle && this.armyOrder === 'attack';

    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      a.cdTimer = Math.max(0, a.cdTimer - dt);
      a.hpBar.quaternion.copy(this.camera.quaternion);
      const apos = a.mesh.position;

      // Nearest enemy soldier
      let nearestEnemy: EnemyRecord | null = null;
      let minEnemyDist = 999;
      for (const e of this.enemies) {
        const d = apos.distanceTo(e.mesh.position);
        if (d < minEnemyDist) {
          minEnemyDist = d;
          nearestEnemy = e;
        }
      }

      // Nearest enemy castle block (Stage 2+)
      let nearestEnemyBlock: BlockRecord | null = null;
      let minEnemyBlockDist = 999;
      if (this.hasEnemyCastle) {
        for (const eb of this.enemyBlocks) {
          if (a.melee && eb.yBase > 0.6) continue;
          const d = Math.hypot(eb.gx - apos.x, eb.gz - apos.z);
          if (d < minEnemyBlockDist) {
            minEnemyBlockDist = d;
            nearestEnemyBlock = eb;
          }
        }
      }
      const distToEnemyCore = this.hasEnemyCastle
        ? Math.hypot(apos.x, ENEMY_CORE_Z - apos.z)
        : 999;

      a.isMoving = false;
      const projStyle = this.getProjectileStyleForUnit(a.type);

      // Healer priority: restore injured nearby allies or Life Light Tower before attacking
      if (a.healAmount > 0 && a.cdTimer <= 0) {
        let injuredAlly: AllyRecord | null = null;
        let lowestRatio = 0.96;
        for (const other of this.allies) {
          const ratio = other.hp / other.maxHp;
          if (ratio < lowestRatio && apos.distanceTo(other.mesh.position) <= a.range + 1.2) {
            lowestRatio = ratio;
            injuredAlly = other;
          }
        }
        if (injuredAlly) {
          _v1.subVectors(injuredAlly.mesh.position, apos);
          if (_v1.lengthSq() > 0.01) a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
          injuredAlly.hp = Math.min(injuredAlly.maxHp, injuredAlly.hp + a.healAmount);
          updateHPBar(injuredAlly.hpBar, injuredAlly.hp / injuredAlly.maxHp, false);
          this.spawnBurst(
            injuredAlly.mesh.position.x,
            injuredAlly.mesh.position.y + 0.65,
            injuredAlly.mesh.position.z,
            0x34d399,
            7
          );
          this.sfx.playClick(780);
          a.cdTimer = a.cooldown;
          a.attackAnim = 1.0;
          continue;
        }
        if (
          this.coreHp > 0 &&
          this.coreHp < this.coreMaxHp &&
          Math.hypot(apos.x, apos.z) <= a.range + 1.5
        ) {
          this.coreHp = Math.min(this.coreMaxHp, this.coreHp + a.healAmount * 0.75);
          updateHPBar(this.coreBar, this.coreHp / this.coreMaxHp, false);
          this.spawnBurst(0, this.coreGroup.position.y + 0.9, 0, 0x34d399, 7);
          this.sfx.playClick(780);
          a.cdTimer = a.cooldown;
          a.attackAnim = 1.0;
          continue;
        }
      }

      if (!assaulting) {
        // Classic defensive stance: guard homePos & return to tower/post
        if (a.melee) {
          if (nearestEnemy && nearestEnemy.mesh.position.distanceTo(a.homePos) < 2.8) {
            _v1.subVectors(nearestEnemy.mesh.position, apos);
            _v1.y = 0;
            const dist = _v1.length();
            if (dist > 0.85) {
              _v1.normalize();
              apos.addScaledVector(_v1, a.speed * dt);
              apos.y = THREE.MathUtils.damp(apos.y, 0, 10, dt);
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              a.isMoving = true;
              a.walkPhase += dt * (a.speed * 4.8);
            } else if (a.cdTimer <= 0) {
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              nearestEnemy.hp -= a.dmg;
              updateHPBar(nearestEnemy.hpBar, nearestEnemy.hp / nearestEnemy.maxHp, true);
              this.spawnBurst(
                nearestEnemy.mesh.position.x,
                nearestEnemy.mesh.position.y + 0.4,
                nearestEnemy.mesh.position.z,
                a.type === 'assassin' ? 0x2dd4bf : 0xf87171,
                4
              );
              this.sfx.playHit(false);
              a.cdTimer = a.cooldown;
              a.attackAnim = 1.0;
            }
          } else {
            _v1.subVectors(a.homePos, apos);
            _v1.y = 0;
            if (_v1.length() > 0.12) {
              _v1.normalize();
              apos.addScaledVector(_v1, a.speed * 0.8 * dt);
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              a.isMoving = true;
              a.walkPhase += dt * 9;
            } else {
              apos.y = THREE.MathUtils.damp(apos.y, a.homePos.y, 10, dt);
            }
          }
        } else {
          // Ranged unit returns to tower/post if previously marched out
          _v1.subVectors(a.homePos, apos);
          _v1.y = 0;
          if (_v1.length() > 0.14) {
            _v1.normalize();
            apos.addScaledVector(_v1, 1.8 * dt);
            a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
            a.isMoving = true;
            a.walkPhase += dt * 9;
          } else {
            apos.y = THREE.MathUtils.damp(apos.y, a.homePos.y, 10, dt);
          }

          if (nearestEnemy && minEnemyDist <= a.range && a.cdTimer <= 0) {
            _v1.subVectors(nearestEnemy.mesh.position, apos);
            a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
            _v2.copy(apos).setY(apos.y + 0.65);
            _v3.copy(nearestEnemy.mesh.position).setY(nearestEnemy.mesh.position.y + 0.35);
            this.spawnProjectile(
              _v2,
              _v3,
              nearestEnemy,
              a.dmg,
              projStyle,
              a.splash,
              null,
              false,
              a.siegeMult,
              a.slowDuration
            );
            a.cdTimer = a.cooldown;
            a.attackAnim = 1.0;
          }
        }
      } else {
        // ASSAULT STANCE (Stage 2+): Our army marches north & attacks enemies, enemy castle, and Enemy Life Light Tower
        const marchSpeed = a.melee ? a.speed : a.type === 'cannoneer' ? 1.25 : 1.55;

        if (a.melee) {
          // Pick closest threat: nearby enemy soldier (<4.2u), enemy castle block, or Enemy Life Light Tower
          if (nearestEnemy && minEnemyDist <= Math.min(4.2, minEnemyBlockDist + 0.8)) {
            _v1.subVectors(nearestEnemy.mesh.position, apos);
            _v1.y = 0;
            const dist = _v1.length();
            if (dist > 0.9) {
              _v1.normalize();
              apos.addScaledVector(_v1, marchSpeed * dt);
              apos.y = THREE.MathUtils.damp(apos.y, 0, 10, dt);
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              a.isMoving = true;
              a.walkPhase += dt * (marchSpeed * 4.8);
            } else if (a.cdTimer <= 0) {
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              nearestEnemy.hp -= a.dmg;
              updateHPBar(nearestEnemy.hpBar, nearestEnemy.hp / nearestEnemy.maxHp, true);
              this.spawnBurst(
                nearestEnemy.mesh.position.x,
                nearestEnemy.mesh.position.y + 0.4,
                nearestEnemy.mesh.position.z,
                a.type === 'assassin' ? 0x2dd4bf : 0xf87171,
                4
              );
              this.sfx.playHit(false);
              a.cdTimer = a.cooldown;
              a.attackAnim = 1.0;
            }
          } else if (nearestEnemyBlock && minEnemyBlockDist <= distToEnemyCore + 0.4) {
            _v1.set(nearestEnemyBlock.gx - apos.x, 0, nearestEnemyBlock.gz - apos.z);
            const dist = _v1.length();
            if (dist > 1.08) {
              _v1.normalize();
              apos.addScaledVector(_v1, marchSpeed * dt);
              apos.y = THREE.MathUtils.damp(apos.y, 0, 10, dt);
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              a.isMoving = true;
              a.walkPhase += dt * (marchSpeed * 4.8);
            } else if (a.cdTimer <= 0) {
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              this.damageEnemyBlock(nearestEnemyBlock, a.dmg * a.siegeMult);
              a.cdTimer = a.cooldown;
              a.attackAnim = 1.0;
              if (this.checkVictoryConditions()) return;
            }
          } else {
            // Charge the Enemy Life Light Tower directly!
            _v1.set(0 - apos.x, 0, ENEMY_CORE_Z - apos.z);
            const dist = _v1.length();
            if (dist > 1.1) {
              _v1.normalize();
              apos.addScaledVector(_v1, marchSpeed * dt);
              apos.y = THREE.MathUtils.damp(apos.y, 0, 10, dt);
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              a.isMoving = true;
              a.walkPhase += dt * (marchSpeed * 4.8);
            } else if (a.cdTimer <= 0) {
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              this.damageEnemyCore(a.dmg * Math.min(1.4, a.siegeMult));
              a.cdTimer = a.cooldown;
              a.attackAnim = 1.0;
              if (this.checkVictoryConditions()) return;
            }
          }
        } else {
          // Ranged unit assault: fire at anything in range, else march forward
          if (nearestEnemy && minEnemyDist <= a.range) {
            if (a.cdTimer <= 0) {
              _v1.subVectors(nearestEnemy.mesh.position, apos);
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              _v2.copy(apos).setY(apos.y + 0.65);
              _v3.copy(nearestEnemy.mesh.position).setY(nearestEnemy.mesh.position.y + 0.35);
              this.spawnProjectile(
                _v2,
                _v3,
                nearestEnemy,
                a.dmg,
                projStyle,
                a.splash,
                null,
                false,
                a.siegeMult,
                a.slowDuration
              );
              a.cdTimer = a.cooldown;
              a.attackAnim = 1.0;
            }
          } else if (nearestEnemyBlock && minEnemyBlockDist <= a.range) {
            if (a.cdTimer <= 0) {
              _v1.set(nearestEnemyBlock.gx - apos.x, 0, nearestEnemyBlock.gz - apos.z);
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              _v2.copy(apos).setY(apos.y + 0.65);
              _v3.set(nearestEnemyBlock.gx, nearestEnemyBlock.yBase + 0.45, nearestEnemyBlock.gz);
              this.spawnProjectile(
                _v2,
                _v3,
                null,
                a.dmg,
                projStyle,
                a.splash,
                nearestEnemyBlock,
                false,
                a.siegeMult,
                a.slowDuration
              );
              a.cdTimer = a.cooldown;
              a.attackAnim = 1.0;
            }
          } else if (distToEnemyCore <= a.range) {
            if (a.cdTimer <= 0) {
              _v1.set(-apos.x, 0, ENEMY_CORE_Z - apos.z);
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              _v2.copy(apos).setY(apos.y + 0.65);
              _v3.set(0, this.enemyCoreGroup.position.y + 0.8, ENEMY_CORE_Z);
              this.spawnProjectile(
                _v2,
                _v3,
                null,
                a.dmg,
                projStyle,
                a.splash,
                null,
                true,
                a.siegeMult,
                a.slowDuration
              );
              a.cdTimer = a.cooldown;
              a.attackAnim = 1.0;
            }
          } else {
            // Advance north toward the Enemy Castle until in firing range
            const targetX = nearestEnemyBlock ? nearestEnemyBlock.gx * 0.65 : 0;
            const targetZ = nearestEnemyBlock ? nearestEnemyBlock.gz : ENEMY_CORE_Z;
            _v1.set(targetX - apos.x, 0, targetZ - apos.z);
            if (_v1.length() > 0.2) {
              _v1.normalize();
              apos.addScaledVector(_v1, marchSpeed * dt);
              if (Math.hypot(apos.x - a.gx, apos.z - a.gz) > 0.45) {
                apos.y = THREE.MathUtils.damp(apos.y, 0, 10, dt);
              }
              a.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
              a.isMoving = true;
              a.walkPhase += dt * 9;
            }
          }
        }
      }
    }

    // Update Enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.spawnBurst(
          e.mesh.position.x,
          e.mesh.position.y + (e.isBoss ? 0.9 : 0.4),
          e.mesh.position.z,
          e.isBoss ? 0xf97316 : 0xef4444,
          e.isBoss ? 22 : 9
        );
        this.enemyGroup.remove(e.mesh);
        disposeObject3D(e.mesh);
        this.enemies.splice(i, 1);
        this.kills++;
        if (e.isBoss) this.bossKills++;
        continue;
      }

      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      const chillFactor = e.slowTimer > 0 ? (e.isBoss ? 0.72 : 0.55) : 1.0;
      e.cdTimer = Math.max(0, e.cdTimer - dt * (e.slowTimer > 0 ? (e.isBoss ? 0.78 : 0.65) : 1.0));
      e.hpBar.quaternion.copy(this.camera.quaternion);
      const pos = e.mesh.position;

      // 1. Check nearby melee ally
      let targetAlly: AllyRecord | null = null;
      let allyDist = e.isBoss ? 1.48 : 1.15;
      for (const a of this.allies) {
        if (Math.abs(a.mesh.position.y - pos.y) > (e.isBoss ? 1.15 : 0.65)) continue;
        const d = pos.distanceTo(a.mesh.position);
        if (d < allyDist) {
          allyDist = d;
          targetAlly = a;
        }
      }

      e.isMoving = false;
      if (targetAlly) {
        if (e.cdTimer <= 0) {
          if (e.suicide) {
            this.detonateBomber(e);
            if (this.checkDefeatConditions()) return;
            continue;
          }
          const taken = e.dmg * (1 - targetAlly.dmgReduction);
          targetAlly.hp -= taken;
          updateHPBar(targetAlly.hpBar, targetAlly.hp / targetAlly.maxHp, false);
          this.sfx.playHit(e.isBoss);
          e.cdTimer = e.cooldown;
          e.attackAnim = 1.0;
          if (e.splashRadius > 0) {
            this.applyMonsterSplash(
              e,
              targetAlly.mesh.position.x,
              targetAlly.mesh.position.z,
              targetAlly.id,
              null
            );
          }
          if (targetAlly.hp <= 0) {
            this.spawnBurst(
              targetAlly.mesh.position.x,
              targetAlly.mesh.position.y + 0.4,
              targetAlly.mesh.position.z,
              0x60a5fa,
              8
            );
            this.armyGroup.remove(targetAlly.mesh);
            disposeObject3D(targetAlly.mesh);
            this.allyHitMeshes = this.allyHitMeshes.filter((m) => m !== targetAlly!.hitBox);
            this.allies = this.allies.filter((x) => x !== targetAlly);
          }
          if (this.checkDefeatConditions()) return;
        }
        continue;
      }

      // 2. Check blocking ground-level castle block
      let blockingBlock: BlockRecord | null = null;
      let blkDist = e.isBoss ? 1.38 : 1.02;
      for (const b of this.blocks) {
        if (b.yBase > 0.6) continue;
        const d = Math.hypot(b.gx - pos.x, b.gz - pos.z);
        if (d < blkDist) {
          blkDist = d;
          blockingBlock = b;
        }
      }

      if (blockingBlock) {
        if (e.cdTimer <= 0) {
          if (e.suicide) {
            this.detonateBomber(e);
            if (this.checkDefeatConditions()) return;
            continue;
          }
          blockingBlock.hp -= e.siegeDmg;
          updateHPBar(blockingBlock.hpBar, blockingBlock.hp / blockingBlock.maxHp, false);
          if (blockingBlock.hpBar) blockingBlock.hpBar.quaternion.copy(this.camera.quaternion);
          this.spawnBurst(
            blockingBlock.gx,
            0.5,
            blockingBlock.gz,
            e.type === 'dragon' ? 0xf97316 : 0xd6d3d1,
            e.isBoss ? 10 : 4
          );
          this.sfx.playHit(true);
          e.cdTimer = e.cooldown;
          e.attackAnim = 1.0;

          if (e.splashRadius > 0) {
            this.applyMonsterSplash(e, blockingBlock.gx, blockingBlock.gz, null, blockingBlock.id);
          }

          if (blockingBlock.hp <= 0) {
            this.destroyCastleBlockInBattle(blockingBlock);
          }
          if (this.checkDefeatConditions()) return;
        }
        continue;
      }

      // 3. Check distance to Life Light Tower (0, 0)
      const distToCore = Math.hypot(pos.x, pos.z);
      if (distToCore < (e.isBoss ? 1.42 : 1.05)) {
        if (e.cdTimer <= 0) {
          if (e.suicide) {
            this.detonateBomber(e);
            if (this.checkDefeatConditions()) return;
            continue;
          }
          this.coreHp = Math.max(0, this.coreHp - e.dmg * 1.1);
          this.sfx.playHit(true);
          this.spawnBurst(
            this.coreGroup.position.x,
            this.coreGroup.position.y + 0.6,
            this.coreGroup.position.z,
            e.type === 'dragon' ? 0xf97316 : 0x38bdf8,
            e.isBoss ? 12 : 6
          );
          if (e.splashRadius > 0) {
            this.applyMonsterSplash(e, 0, 0, null, null);
          }
          e.cdTimer = e.cooldown;
          e.attackAnim = 1.0;
          updateHPBar(this.coreBar, this.coreHp / this.coreMaxHp, false);
          if (this.checkDefeatConditions()) return;
        }
        continue;
      }

      // 4. March toward Castle Core
      _v1.set(-pos.x, 0, -pos.z).normalize();
      pos.addScaledVector(_v1, e.speed * chillFactor * dt);
      e.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);
      e.isMoving = true;
      e.bobPhase += dt * (e.speed * chillFactor * (e.isBoss ? 4.4 : 6.2));
      e.mesh.position.y = Math.abs(Math.sin(e.bobPhase)) * (e.isBoss ? 0.09 : 0.06);
    }

    // Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.targetEnemy && p.targetEnemy.hp > 0) {
        p.end.copy(p.targetEnemy.mesh.position);
        p.end.y += 0.35;
      }
      p.t += dt * p.speed;
      if (p.t >= 1) {
        const burstColor =
          p.style === 'frost'
            ? 0x38bdf8
            : p.style === 'holy'
              ? 0x6ee7b7
              : p.style === 'cannon'
                ? 0xf59e0b
                : p.style === 'fire'
                  ? 0xf97316
                  : 0xfef08a;

        if (p.splash > 0) {
          this.spawnBurst(p.end.x, p.end.y, p.end.z, burstColor, p.style === 'cannon' ? 16 : 12);
          for (const e of this.enemies) {
            if (e.mesh.position.distanceTo(p.end) <= p.splash) {
              e.hp -= p.dmg;
              if (p.slowDuration > 0) e.slowTimer = Math.max(e.slowTimer, p.slowDuration);
              updateHPBar(e.hpBar, e.hp / e.maxHp, true);
            }
          }
          if (this.hasEnemyCastle) {
            const siegeDmg = p.dmg * Math.max(1.0, p.siegeMult);
            for (let ebi = this.enemyBlocks.length - 1; ebi >= 0; ebi--) {
              const eb = this.enemyBlocks[ebi];
              if (Math.hypot(eb.gx - p.end.x, eb.gz - p.end.z) <= p.splash) {
                this.damageEnemyBlock(eb, siegeDmg);
              }
            }
            if (Math.hypot(p.end.x, ENEMY_CORE_Z - p.end.z) <= p.splash) {
              this.damageEnemyCore(p.dmg * Math.min(1.65, Math.max(1.0, p.siegeMult)));
            }
          }
        } else if (p.targetEnemy && p.targetEnemy.hp > 0) {
          p.targetEnemy.hp -= p.dmg;
          if (p.slowDuration > 0) {
            p.targetEnemy.slowTimer = Math.max(p.targetEnemy.slowTimer, p.slowDuration);
          }
          updateHPBar(p.targetEnemy.hpBar, p.targetEnemy.hp / p.targetEnemy.maxHp, true);
          this.spawnBurst(p.end.x, p.end.y, p.end.z, burstColor, 4);
        } else if (p.targetEnemyBlock && p.targetEnemyBlock.hp > 0) {
          this.damageEnemyBlock(p.targetEnemyBlock, p.dmg * Math.max(1.0, p.siegeMult));
        } else if (p.targetEnemyCore && this.hasEnemyCastle) {
          this.damageEnemyCore(p.dmg * Math.min(1.65, Math.max(1.0, p.siegeMult)));
        }
        this.fxGroup.remove(p.mesh);
        disposeObject3D(p.mesh);
        this.projectiles.splice(i, 1);

        if (this.checkVictoryConditions()) return;
      } else {
        p.mesh.position.lerpVectors(p.start, p.end, p.t);
        const arcH = p.style === 'cannon' ? 1.75 : p.style === 'fire' || p.style === 'frost' ? 1.05 : 0.65;
        p.mesh.position.y += Math.sin(p.t * Math.PI) * arcH;
        p.mesh.lookAt(p.end);
      }
    }

    // Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.fxGroup.remove(pt.mesh);
        disposeObject3D(pt.mesh);
        this.particles.splice(i, 1);
      } else {
        pt.vel.y -= 9.8 * dt;
        pt.mesh.position.addScaledVector(pt.vel, dt);
        pt.mesh.scale.setScalar(Math.max(0.1, pt.life * 2));
      }
    }

    for (const b of this.blocks) {
      if (b.hpBar && b.hpBar.visible) b.hpBar.quaternion.copy(this.camera.quaternion);
    }
    this.coreBar.quaternion.copy(this.camera.quaternion);

    if (this.hasEnemyCastle) {
      for (const eb of this.enemyBlocks) {
        if (eb.hpBar && eb.hpBar.visible) eb.hpBar.quaternion.copy(this.camera.quaternion);
      }
      this.enemyCoreBar.quaternion.copy(this.camera.quaternion);
    }

    if (this.checkVictoryConditions()) return;

    const now = performance.now();
    if (now - this.lastHudBroadcast > 140) {
      this.lastHudBroadcast = now;
      this.emitState();
    }
  }

  private detonateBomber(e: EnemyRecord): void {
    const px = e.mesh.position.x;
    const py = e.mesh.position.y;
    const pz = e.mesh.position.z;
    this.spawnBurst(px, py + 0.4, pz, 0xf97316, 16);
    this.sfx.playHit(true);

    for (let bi = this.blocks.length - 1; bi >= 0; bi--) {
      const b = this.blocks[bi];
      if (Math.hypot(b.gx - px, b.gz - pz) <= 1.55 && b.yBase < 1.2) {
        b.hp -= e.siegeDmg;
        updateHPBar(b.hpBar, b.hp / b.maxHp, false);
        if (b.hp <= 0) this.destroyCastleBlockInBattle(b);
      }
    }
    for (let ai = this.allies.length - 1; ai >= 0; ai--) {
      const a = this.allies[ai];
      if (Math.hypot(a.mesh.position.x - px, a.mesh.position.z - pz) <= 1.65) {
        a.hp -= e.dmg;
        updateHPBar(a.hpBar, a.hp / a.maxHp, false);
        if (a.hp <= 0) {
          this.armyGroup.remove(a.mesh);
          disposeObject3D(a.mesh);
          this.allyHitMeshes = this.allyHitMeshes.filter((m) => m !== a.hitBox);
          this.allies.splice(ai, 1);
        }
      }
    }
    if (Math.hypot(px, pz) <= 1.55) {
      this.coreHp = Math.max(0, this.coreHp - e.dmg);
      updateHPBar(this.coreBar, this.coreHp / this.coreMaxHp, false);
    }
    this.enemyGroup.remove(e.mesh);
    disposeObject3D(e.mesh);
    this.enemies = this.enemies.filter((x) => x !== e);
  }

  private applyMonsterSplash(
    e: EnemyRecord,
    cx: number,
    cz: number,
    skipAllyId: number | null,
    skipBlockId: number | null
  ): void {
    const r = e.splashRadius;
    if (r <= 0) return;
    const fxColor = e.type === 'dragon' ? 0xf97316 : 0xf59e0b;
    this.spawnBurst(cx, 0.55, cz, fxColor, e.type === 'dragon' ? 14 : 10);

    // Splash damage to nearby castle blocks
    for (let bi = this.blocks.length - 1; bi >= 0; bi--) {
      const b = this.blocks[bi];
      if (b.id === skipBlockId || b.yBase > 0.6) continue;
      if (Math.hypot(b.gx - cx, b.gz - cz) <= r) {
        b.hp -= e.siegeDmg * 0.5;
        updateHPBar(b.hpBar, b.hp / b.maxHp, false);
        if (b.hp <= 0) this.destroyCastleBlockInBattle(b);
      }
    }

    // Splash damage to nearby allies
    for (let ai = this.allies.length - 1; ai >= 0; ai--) {
      const a = this.allies[ai];
      if (a.id === skipAllyId) continue;
      if (Math.hypot(a.mesh.position.x - cx, a.mesh.position.z - cz) <= r) {
        const taken = e.dmg * 0.55 * (1 - a.dmgReduction);
        a.hp -= taken;
        updateHPBar(a.hpBar, a.hp / a.maxHp, false);
        if (a.hp <= 0) {
          this.spawnBurst(a.mesh.position.x, a.mesh.position.y + 0.4, a.mesh.position.z, 0x60a5fa, 6);
          this.armyGroup.remove(a.mesh);
          disposeObject3D(a.mesh);
          this.allyHitMeshes = this.allyHitMeshes.filter((m) => m !== a.hitBox);
          this.allies.splice(ai, 1);
        }
      }
    }
  }

  private destroyCastleBlockInBattle(blk: BlockRecord): void {
    this.spawnBurst(blk.gx, blk.yBase + 0.5, blk.gz, 0xa8a29e, 14);
    const dropH = BLOCK_TYPES[blk.type].stackHeight;

    // Upper stacked blocks collapse downward so enemies can demolish the entire castle
    for (const b of this.blocks) {
      if (b.id !== blk.id && b.gx === blk.gx && b.gz === blk.gz && b.yBase > blk.yBase) {
        b.yBase = Math.max(0, +(b.yBase - dropH).toFixed(3));
        b.container.position.y = b.yBase;
      }
    }

    for (const a of this.allies) {
      if (a.gx === blk.gx && a.gz === blk.gz && a.yBase > blk.yBase) {
        a.yBase = Math.max(0, +(a.yBase - dropH).toFixed(3));
        a.mesh.position.y = a.yBase;
        a.homePos.y = a.yBase;
      }
    }
    this.removeBlockById(blk.id, false);
    this.updateCoreCrystalElevation();
  }

  private damageEnemyBlock(eb: BlockRecord, dmg: number): void {
    if (eb.hp <= 0) return;
    eb.hp -= dmg;
    updateHPBar(eb.hpBar, eb.hp / eb.maxHp, false);
    if (eb.hpBar) eb.hpBar.quaternion.copy(this.camera.quaternion);
    this.spawnBurst(eb.gx, eb.yBase + 0.5, eb.gz, 0xfca5a5, 5);
    this.sfx.playHit(true);

    if (eb.hp <= 0) {
      this.destroyEnemyBlockInBattle(eb);
    }
  }

  private destroyEnemyBlockInBattle(eb: BlockRecord): void {
    this.spawnBurst(eb.gx, eb.yBase + 0.5, eb.gz, 0xef4444, 14);
    const dropH = BLOCK_TYPES[eb.type].stackHeight;
    for (const other of this.enemyBlocks) {
      if (other.id !== eb.id && other.gx === eb.gx && other.gz === eb.gz && other.yBase > eb.yBase) {
        other.yBase = Math.max(0, +(other.yBase - dropH).toFixed(3));
        other.container.position.y = other.yBase;
      }
    }
    const idx = this.enemyBlocks.findIndex((b) => b.id === eb.id);
    if (idx !== -1) {
      this.enemyBlockGroup.remove(eb.container);
      disposeObject3D(eb.container);
      this.enemyBlocks.splice(idx, 1);
    }
  }

  private damageEnemyCore(dmg: number): void {
    if (!this.hasEnemyCastle || this.enemyCoreHp <= 0) return;
    this.enemyCoreHp = Math.max(0, this.enemyCoreHp - dmg);
    updateHPBar(this.enemyCoreBar, this.enemyCoreHp / this.enemyCoreMaxHp, false);
    this.spawnBurst(0, this.enemyCoreGroup.position.y + 0.85, ENEMY_CORE_Z, 0xf97316, 8);
    this.sfx.playHit(true);
  }

  private checkVictoryConditions(): boolean {
    if (this.phase !== 'battle' || !this.timerRunning) return false;
    if (this.hasEnemyCastle) {
      if (this.enemyCoreHp <= 0) {
        this.enemyCoreHp = 0;
        updateHPBar(this.enemyCoreBar, 0, false);
        this.handleBattleVictory('enemy_core');
        return true;
      }
      if (this.enemyBlocks.length === 0) {
        this.handleBattleVictory('enemy_castle');
        return true;
      }
    }
    if (this.spawnedEnemies >= this.totalEnemies && this.enemies.length === 0) {
      this.handleBattleVictory('enemy_army');
      return true;
    }
    return false;
  }

  private checkDefeatConditions(): boolean {
    if (this.phase !== 'battle' || !this.timerRunning) return false;
    if (this.coreHp <= 0) {
      this.coreHp = 0;
      updateHPBar(this.coreBar, 0, false);
      this.handleBattleDefeat('core');
      return true;
    }
    if (this.blocks.length === 0) {
      this.handleBattleDefeat('castle');
      return true;
    }
    if (this.allies.length === 0) {
      this.handleBattleDefeat('army');
      return true;
    }
    return false;
  }

  private computeRoundScore(isVictory: boolean): { total: number; breakdown: string } {
    const survivedSec = Math.max(0, Math.round(this.battleDuration - this.timeLeft));
    const corePct = Math.max(0, Math.round((this.coreHp / this.coreMaxHp) * 100));
    const initCount = Math.max(1, this.savedCastleSnapshot.length);
    const integrityPct =
      this.savedCastleSnapshot.length > 0
        ? Math.round((this.blocks.length / initCount) * 100)
        : 0;

    const killScore = this.kills * 100 + this.bossKills * 200;
    const timeScore = survivedSec * 15;
    const coreScore = Math.round(corePct * 5);
    const castleScore = Math.round(integrityPct * 4);
    const armyScore = this.allies.length * 80;

    let siegeScore = 0;
    if (this.hasEnemyCastle) {
      const brokenEnemyBlocks = Math.max(0, this.enemyCastleInitialCount - this.enemyBlocks.length);
      const enemyCoreDmgPct = Math.round(
        ((this.enemyCoreMaxHp - this.enemyCoreHp) / Math.max(1, this.enemyCoreMaxHp)) * 100
      );
      siegeScore = brokenEnemyBlocks * 60 + enemyCoreDmgPct * 5;
    }

    const victoryBonus = isVictory ? 500 : 0;

    const total =
      killScore + timeScore + coreScore + castleScore + armyScore + siegeScore + victoryBonus;
    const parts = [
      `殲滅 +${killScore}`,
      `堅守 +${timeScore}`,
      `光塔 +${coreScore}`,
      `城堡 +${castleScore}`,
      `軍隊 +${armyScore}`,
    ];
    if (siegeScore > 0) parts.push(`攻城 +${siegeScore}`);
    if (victoryBonus > 0) parts.push(`勝場 +${victoryBonus}`);

    return {
      total,
      breakdown: parts.join(' · '),
    };
  }

  private clearBattleEntities(): void {
    this.allies = [];
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.allyHitMeshes = [];

    for (const grp of [this.armyGroup, this.enemyGroup, this.fxGroup]) {
      while (grp.children.length) {
        const child = grp.children[0];
        grp.remove(child);
        disposeObject3D(child);
      }
    }
  }

  private handleBattleVictory(
    reason: 'enemy_core' | 'enemy_castle' | 'enemy_army' | 'time_survived' = 'time_survived'
  ): void {
    if (!this.timerRunning && this.resultModal) return;
    this.timerRunning = false;
    this.sfx.playWin();
    const corePct = Math.max(0, Math.round((this.coreHp / this.coreMaxHp) * 100));
    const initCount = Math.max(1, this.savedCastleSnapshot.length);
    const integrity = Math.round((this.blocks.length / initCount) * 100);
    const stars = corePct >= 80 && integrity >= 75 ? '⭐⭐⭐' : corePct >= 40 ? '⭐⭐' : '⭐';
    const { total, breakdown } = this.computeRoundScore(true);

    const nextNum = this.isSandbox ? this.sandboxWave + 1 : this.stageNumber + 1;
    const nextEnemyCount = getStageEnemyCount(nextNum);

    const victoryCopy: Record<
      'enemy_core' | 'enemy_castle' | 'enemy_army' | 'time_survived',
      { title: string; victoryReason: string; subtitle: string }
    > = {
      enemy_core: {
        title: '我軍大勝！敵軍生命光塔被打爆',
        victoryReason: '勝利條件：敵軍的生命光塔血量歸零',
        subtitle: `我軍直搗黃龍擊碎敵方生命光塔！下一關將增援至 ${nextEnemyCount} 名敵軍！`,
      },
      enemy_castle: {
        title: '我軍大勝！敵軍城堡已被拆光',
        victoryReason: '勝利條件：敵軍城堡積木已全部拆毀',
        subtitle: `敵方城堡已被夷為平地！下一關將增援至 ${nextEnemyCount} 名敵軍！`,
      },
      enemy_army: {
        title: '我軍大勝！敵軍軍隊已全部消滅',
        victoryReason: `勝利條件：本關 ${this.totalEnemies} 名敵軍已全數消滅`,
        subtitle: `敵方進攻部隊全軍覆沒！下一關將增援至 ${nextEnemyCount} 名敵軍！`,
      },
      time_survived: {
        title: this.isSandbox
          ? `自由守城第 ${this.sandboxWave} 波勝利！`
          : `第 ${this.stageNumber} 關守城勝利！`,
        victoryReason: '勝利條件：成功守住防線直到倒數結束',
        subtitle: `成功擋下敵軍攻勢！下一關將增援至 ${nextEnemyCount} 名敵軍！`,
      },
    };

    const copy = victoryCopy[reason];

    this.resultModal = {
      kind: 'victory',
      stars,
      title: copy.title,
      victoryReason: copy.victoryReason,
      subtitle: copy.subtitle,
      score: total,
      scoreBreakdown: breakdown,
      stat1Val: `${corePct}%`,
      stat1Lbl: '我方光塔血量',
      stat2Val: `${integrity}%`,
      stat2Lbl: '我方城堡完整度',
      stat3Val: `${this.allies.length} 名 / 斬 ${this.kills}`,
      stat3Lbl: '存活軍隊 / 殲滅',
      canRedeploy: false,
      canNextStage: true,
      nextStageLabel: this.isSandbox
        ? `挑戰第 ${nextNum} 波（${nextEnemyCount} 名敵軍）`
        : `下一關（第 ${nextNum} 關 · ${nextEnemyCount} 名敵軍）`,
    };
    this.emitState();
  }

  private handleBattleDefeat(reason: 'core' | 'castle' | 'army'): void {
    if (!this.timerRunning && this.resultModal) return;
    this.timerRunning = false;
    this.sfx.playFail();
    const corePct = Math.max(0, Math.round((this.coreHp / this.coreMaxHp) * 100));
    const initCount = Math.max(1, this.savedCastleSnapshot.length);
    const integrity = Math.round((this.blocks.length / initCount) * 100);
    const { total, breakdown } = this.computeRoundScore(false);

    const reasonCopy: Record<
      'core' | 'castle' | 'army',
      { title: string; defeatReason: string; subtitle: string }
    > = {
      core: {
        title: '本局戰敗！生命光塔被打爆',
        defeatReason: '判定條件：中間的生命光塔血量歸零',
        subtitle: '敵軍突破防線摧毀了中央生命光塔，調整騎士擋路與高塔火力再戰一次吧！',
      },
      castle: {
        title: '本局戰敗！城堡已被拆光',
        defeatReason: '判定條件：城堡所有積木均已被敵軍拆毀',
        subtitle: '城堡防線完全瓦解！在城牆外圍部署騎士攔截破城兵，或派法師快速清場！',
      },
      army: {
        title: '本局戰敗！軍隊已全部消滅',
        defeatReason: '判定條件：場上所有守城軍隊皆已陣亡',
        subtitle: '我方守城軍隊全數陣亡！善用高塔保護弓手與法師，搭配前排騎士分擔傷害。',
      },
    };

    const copy = reasonCopy[reason];

    this.resultModal = {
      kind: 'defeat',
      stars: '💥',
      title: copy.title,
      defeatReason: copy.defeatReason,
      subtitle: copy.subtitle,
      score: total,
      scoreBreakdown: breakdown,
      stat1Val: `${corePct}%`,
      stat1Lbl: '生命光塔血量',
      stat2Val: `${integrity}%`,
      stat2Lbl: '城堡殘存完整度',
      stat3Val: `${this.allies.length} 名 / 斬 ${this.kills}`,
      stat3Lbl: '存活軍隊 / 殲滅',
      canRedeploy: true,
      canNextStage: false,
      nextStageLabel: '',
    };
    this.emitState();
  }

  private handleBuildTimeUp(): void {
    this.timerRunning = false;
    this.sfx.playFail();
    const buildScore = this.matchCount * 50;

    this.resultModal = {
      kind: 'timeup',
      stars: '⌛',
      title: '建造時間到！未能及時完工',
      defeatReason: '判定條件：倒數結束前尚未完成藍圖建築',
      subtitle: `已完成 ${this.matchCount} / ${this.targetCount} 塊積木，再拿取參考圖挑戰一次吧！`,
      score: buildScore,
      scoreBreakdown: `藍圖完成積木 ${this.matchCount} 塊 × 50 分`,
      stat1Val: `${this.progressPct}%`,
      stat1Lbl: '藍圖吻合度',
      stat2Val: '00:00',
      stat2Lbl: '剩餘時間',
      stat3Val: `${this.blocks.length}`,
      stat3Lbl: '已放積木',
      canRedeploy: false,
      canNextStage: false,
      nextStageLabel: '',
    };
    this.emitState();
  }

  /* =========================================================
     Blueprint Matching & Block CRUD
     ========================================================= */

  private normalizeRot(type: BlockTypeId, rot: number): number {
    const sym = BLOCK_TYPES[type].rotSym;
    return ((rot % sym) + sym) % sym;
  }

  private evaluateProgress(): void {
    if (this.phase !== 'build' || this.isSandbox || !this.activeBlueprint) return;
    const target = this.activeBlueprint.blocks;
    const player = this.blocks;

    const offsets = new Map<string, { dx: number; dz: number }>();
    offsets.set('0,0', { dx: 0, dz: 0 });
    if (player.length > 0 && target.length > 0) {
      const anchorT = target[0];
      for (const pb of player) {
        if (pb.type === anchorT.type) {
          offsets.set(`${pb.gx - anchorT.gx},${pb.gz - anchorT.gz}`, {
            dx: pb.gx - anchorT.gx,
            dz: pb.gz - anchorT.gz,
          });
        }
      }
    }

    let bestMatchCount = 0;
    for (const off of offsets.values()) {
      let matches = 0;
      const used = new Set<number>();
      for (const tb of target) {
        const tx = tb.gx + off.dx;
        const tz = tb.gz + off.dz;
        const tRot = this.normalizeRot(tb.type, tb.rot || 0);
        for (const pb of player) {
          if (used.has(pb.id)) continue;
          if (
            pb.type === tb.type &&
            pb.gx === tx &&
            pb.gz === tz &&
            Math.abs(pb.yBase - tb.yBase) < 0.06 &&
            this.normalizeRot(pb.type, pb.rot || 0) === tRot
          ) {
            matches++;
            used.add(pb.id);
            break;
          }
        }
      }
      if (matches > bestMatchCount) bestMatchCount = matches;
    }

    const total = target.length;
    const extra = Math.max(0, player.length - bestMatchCount);
    const pct = total > 0 ? Math.round((bestMatchCount / total) * 100) : 0;

    this.matchCount = bestMatchCount;
    this.targetCount = total;
    this.extraCount = extra;
    this.progressPct = pct;

    const needCounts: Partial<Record<BlockTypeId, number>> = {};
    const haveCounts: Partial<Record<BlockTypeId, number>> = {};
    for (const b of target) needCounts[b.type] = (needCounts[b.type] || 0) + 1;
    for (const b of player) haveCounts[b.type] = (haveCounts[b.type] || 0) + 1;

    this.checklist = (Object.keys(needCounts) as BlockTypeId[]).map((type) => ({
      type,
      icon: BLOCK_TYPES[type].icon,
      label: BLOCK_TYPES[type].label,
      have: haveCounts[type] || 0,
      need: needCounts[type] || 0,
    }));

    if (bestMatchCount === total && extra === 0 && this.timerRunning) {
      this.onCastleBuiltVictory();
    }
  }

  private hasCollision(gx: number, yBase: number, gz: number, height: number): boolean {
    const top = yBase + height;
    for (const b of this.blocks) {
      if (b.gx !== gx || b.gz !== gz) continue;
      const bTop = b.yBase + BLOCK_TYPES[b.type].stackHeight;
      if (yBase < bTop - 0.02 && top > b.yBase + 0.02) return true;
    }
    return false;
  }

  private addBlockToScene(data: BlockPlacement & { id: number }): BlockRecord | null {
    const def = BLOCK_TYPES[data.type];
    if (!def) return null;
    const palette = data.palette || this.selectedPalette;
    const container = new THREE.Group();
    container.position.set(data.gx, data.yBase, data.gz);
    container.rotation.y = (data.rot || 0) * (Math.PI / 2);

    const visual = createBlockMesh(data.type, palette, null);
    container.add(visual);
    const fp = visual.getObjectByName('flagPivot');
    if (fp) {
      fp.userData.phase = Math.random() * Math.PI * 2;
      this.flagPivots.push(fp);
    }

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(1, def.stackHeight, 1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = def.stackHeight / 2;
    hitBox.userData.blockId = data.id;
    container.add(hitBox);

    this.blockGroup.add(container);
    this.hitMeshes.push(hitBox);

    const record: BlockRecord = {
      id: data.id,
      type: data.type,
      gx: data.gx,
      yBase: data.yBase,
      gz: data.gz,
      rot: data.rot || 0,
      palette,
      container,
      hitBox,
      hp: def.maxHp,
      maxHp: def.maxHp,
    };
    this.blocks.push(record);
    return record;
  }

  private placeBlock(
    type: BlockTypeId,
    gx: number,
    yBase: number,
    gz: number,
    rot: number,
    palette: PaletteId,
    recordHistory = true
  ): boolean {
    const def = BLOCK_TYPES[type];
    if (!def || Math.abs(gx) > this.GRID_HALF || Math.abs(gz) > this.GRID_HALF) return false;
    if (this.hasCollision(gx, yBase, gz, def.stackHeight)) return false;

    const record = this.addBlockToScene({
      id: this.nextId++,
      type,
      gx,
      yBase: Number(yBase.toFixed(3)),
      gz,
      rot,
      palette,
    });
    if (record) {
      record.container.scale.set(0.7, 0.7, 0.7);
      record.popScale = 0.7;
      this.sfx.playPlace(yBase * 18);
      if (recordHistory) this.pushHistory();
      this.evaluateProgress();
      this.emitState();
      return true;
    }
    return false;
  }

  private removeBlockById(id: number, recordHistory = true): boolean {
    const idx = this.blocks.findIndex((b) => b.id === id);
    if (idx === -1) return false;
    const b = this.blocks[idx];
    const fp = b.container.getObjectByName('flagPivot');
    if (fp) this.flagPivots = this.flagPivots.filter((p) => p !== fp);
    this.blockGroup.remove(b.container);
    disposeObject3D(b.container);
    this.hitMeshes = this.hitMeshes.filter((m) => m !== b.hitBox);
    this.blocks.splice(idx, 1);

    if (this.phase === 'build') this.sfx.playRemove();
    if (recordHistory) this.pushHistory();
    this.evaluateProgress();
    if (this.phase === 'build') this.emitState();
    return true;
  }

  private clearAll(recordHistory = true): void {
    this.blocks = [];
    this.hitMeshes = [];
    this.flagPivots = [];
    while (this.blockGroup.children.length) {
      const child = this.blockGroup.children[0];
      this.blockGroup.remove(child);
      disposeObject3D(child);
    }
    if (recordHistory) this.pushHistory();
    this.evaluateProgress();
  }

  private serializeBlocks(): BlockPlacement[] {
    return this.blocks.map(({ type, gx, yBase, gz, rot, palette }) => ({
      type,
      gx,
      yBase,
      gz,
      rot,
      palette,
    }));
  }

  private loadBlockList(list: BlockPlacement[]): void {
    this.clearAll(false);
    for (const item of list) {
      this.addBlockToScene({ id: this.nextId++, ...item });
    }
    this.evaluateProgress();
  }

  private pushHistory(): void {
    const snap = JSON.stringify(this.serializeBlocks());
    if (this.history[this.historyIndex] === snap) return;
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(snap);
    if (this.history.length > 40) this.history.shift();
    this.historyIndex = this.history.length - 1;
  }

  /* =========================================================
     Raycasting & Input Handling
     ========================================================= */

  private updateRaycast(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.phase === 'battle') return;

    if (this.phase === 'army') {
      this.ghostGroup.visible = false;
      if (this.armyMode === 'refund') {
        this.armyGhost.visible = false;
        const hits = this.raycaster.intersectObjects(this.allyHitMeshes, false);
        if (hits.length > 0) {
          const aid = hits[0].object.userData.allyId as number;
          const ally = this.allies.find((a) => a.id === aid);
          if (ally) {
            this.eraseHighlight.visible = true;
            this.eraseHighlight.position.set(ally.gx, ally.yBase + 0.5, ally.gz);
            this.eraseHighlight.scale.set(0.85, 0.9, 0.85);
            this.hoveredRefundId = aid;
            return;
          }
        }
        this.eraseHighlight.visible = false;
        this.hoveredRefundId = null;
        return;
      }

      this.eraseHighlight.visible = false;
      const hits = this.raycaster.intersectObjects([...this.hitMeshes, this.groundPlane], false);
      if (hits.length === 0) {
        this.armyGhost.visible = false;
        this.armyTarget = null;
        return;
      }
      const hit = hits[0];
      let gx: number;
      let gz: number;
      let yBase: number;
      if (hit.object === this.groundPlane) {
        gx = Math.round(hit.point.x);
        gz = Math.round(hit.point.z);
        yBase = 0;
      } else {
        const blk = this.blocks.find((b) => b.id === hit.object.userData.blockId);
        if (!blk || !BLOCK_TYPES[blk.type].troopSpot || !hit.face) {
          this.armyGhost.visible = false;
          this.armyTarget = null;
          return;
        }
        const normal = _v1.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
        if (normal.y < 0.6) {
          this.armyGhost.visible = false;
          this.armyTarget = null;
          return;
        }
        gx = blk.gx;
        gz = blk.gz;
        yBase = blk.yBase + BLOCK_TYPES[blk.type].stackHeight;
      }

      if (Math.abs(gx) > this.GRID_HALF || Math.abs(gz) > this.GRID_HALF) {
        this.armyGhost.visible = false;
        this.armyTarget = null;
        return;
      }
      this.armyGhost.visible = true;
      this.armyGhost.position.set(gx, yBase, gz);
      this.armyTarget = { gx, yBase, gz };
      return;
    }

    // Build Phase Raycast
    this.armyGhost.visible = false;
    if (this.buildMode === 'erase') {
      this.ghostGroup.visible = false;
      const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
      if (hits.length > 0) {
        const blk = this.blocks.find((b) => b.id === hits[0].object.userData.blockId);
        if (blk) {
          const h = BLOCK_TYPES[blk.type].stackHeight;
          this.eraseHighlight.visible = true;
          this.eraseHighlight.position.set(blk.gx, blk.yBase + h / 2, blk.gz);
          this.eraseHighlight.scale.set(1, h, 1);
          this.hoveredEraseId = blk.id;
          return;
        }
      }
      this.eraseHighlight.visible = false;
      this.hoveredEraseId = null;
      return;
    }

    this.eraseHighlight.visible = false;
    const hits = this.raycaster.intersectObjects([...this.hitMeshes, this.groundPlane], false);
    if (hits.length === 0) {
      this.ghostGroup.visible = false;
      this.snapTarget = null;
      return;
    }
    const hit = hits[0];
    let gx: number;
    let gz: number;
    let yBase: number;

    if (hit.object === this.groundPlane) {
      gx = Math.round(hit.point.x);
      gz = Math.round(hit.point.z);
      yBase = 0;
    } else {
      const hitBlk = this.blocks.find((b) => b.id === hit.object.userData.blockId);
      if (!hitBlk || !hit.face) {
        this.ghostGroup.visible = false;
        this.snapTarget = null;
        return;
      }
      const hitDef = BLOCK_TYPES[hitBlk.type];
      const normal = _v1.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      if (normal.y > 0.6) {
        if (!hitDef.stackable) {
          this.ghostGroup.visible = false;
          this.snapTarget = null;
          return;
        }
        gx = hitBlk.gx;
        gz = hitBlk.gz;
        yBase = hitBlk.yBase + hitDef.stackHeight;
      } else if (normal.y < -0.6) {
        gx = hitBlk.gx;
        gz = hitBlk.gz;
        yBase = Math.max(0, hitBlk.yBase - BLOCK_TYPES[this.selectedType].stackHeight);
      } else {
        gx = Math.round(hitBlk.gx + normal.x);
        gz = Math.round(hitBlk.gz + normal.z);
        yBase = hitBlk.yBase;
      }
    }

    if (Math.abs(gx) > this.GRID_HALF || Math.abs(gz) > this.GRID_HALF) {
      this.ghostGroup.visible = false;
      this.snapTarget = null;
      return;
    }

    const height = BLOCK_TYPES[this.selectedType].stackHeight;
    const valid = !this.hasCollision(gx, yBase, gz, height);
    this.ghostGroup.visible = true;
    this.ghostGroup.position.set(gx, yBase, gz);
    const col = valid ? 0x38bdf8 : 0xef4444;
    this.ghostGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material.color.setHex(col);
      }
    });
    this.snapTarget = valid ? { gx, yBase, gz } : null;
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;

    this.onPointerDownBound = (e: PointerEvent) => {
      this.downX = e.clientX;
      this.downY = e.clientY;
      this.downBtn = e.button;
      if (e.pointerType === 'touch') this.updateRaycast(e.clientX, e.clientY);
    };

    this.onPointerMoveBound = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - this.lastRaycastMs < 24) return;
      this.lastRaycastMs = now;
      this.updateRaycast(e.clientX, e.clientY);
    };

    this.onPointerLeaveBound = () => {
      this.ghostGroup.visible = false;
      this.armyGhost.visible = false;
      this.eraseHighlight.visible = false;
    };

    this.onPointerUpBound = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - this.downX, e.clientY - this.downY) > 7) return;
      if (this.phase === 'battle') return;
      this.updateRaycast(e.clientX, e.clientY);

      if (this.phase === 'army') {
        if (this.downBtn === 2) {
          const hits = this.raycaster.intersectObjects(this.allyHitMeshes, false);
          if (hits.length > 0) this.refundAllyById(hits[0].object.userData.allyId as number);
          return;
        }
        if (this.armyMode === 'refund') {
          if (this.hoveredRefundId !== null) {
            this.refundAllyById(this.hoveredRefundId);
            this.eraseHighlight.visible = false;
          }
        } else if (this.armyTarget) {
          this.deployAllyAt(this.armyTarget.gx, this.armyTarget.yBase, this.armyTarget.gz);
        }
        return;
      }

      // Build phase clicks
      if (this.downBtn === 2) {
        const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
        if (hits.length > 0) this.removeBlockById(hits[0].object.userData.blockId as number, true);
        return;
      }
      if (this.buildMode === 'erase') {
        if (this.hoveredEraseId !== null) {
          this.removeBlockById(this.hoveredEraseId, true);
          this.eraseHighlight.visible = false;
        }
      } else if (this.snapTarget) {
        this.placeBlock(
          this.selectedType,
          this.snapTarget.gx,
          this.snapTarget.yBase,
          this.snapTarget.gz,
          this.rotationSteps,
          this.selectedPalette,
          true
        );
        this.updateRaycast(e.clientX, e.clientY);
      }
    };

    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (this.phase !== 'build') return;
      const key = e.key.toLowerCase();
      if (key === 'r') this.rotateBlock();
      else if (key === 'b') this.setBuildMode('build');
      else if (key === 'e') this.setBuildMode('erase');
      else if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
      } else if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        this.redo();
      }
    };

    this.onResizeBound = () => {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
    };

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      this.showToast('3D 繪圖環境暫時中斷，正在嘗試恢復...');
    };

    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.showToast('3D 繪圖環境已恢復');
    };

    dom.addEventListener('pointerdown', this.onPointerDownBound);
    dom.addEventListener('pointermove', this.onPointerMoveBound);
    dom.addEventListener('pointerleave', this.onPointerLeaveBound);
    dom.addEventListener('pointerup', this.onPointerUpBound);
    dom.addEventListener('contextmenu', this.onContextMenuBound);
    dom.addEventListener('webglcontextlost', this.onContextLostBound);
    dom.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('resize', this.onResizeBound);
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.emitState();
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastMessage = null;
      this.emitState();
    }, 2400);
  }

  private emitState(): void {
    const initCount = Math.max(1, this.savedCastleSnapshot.length);
    const castleIntegrityPct =
      this.savedCastleSnapshot.length > 0
        ? Math.round((this.blocks.length / initCount) * 100)
        : 100;

    this.onStateChange({
      phase: this.phase,
      isSandbox: this.isSandbox,
      stageNumber: this.isSandbox ? this.sandboxWave : this.stageNumber,
      currentStageIdx: this.currentStageIdx,
      totalStages: LEVELS.length,
      stageName: this.stageName,
      blueprintName: this.activeBlueprint?.name ?? '',
      blueprintViews: this.blueprintViews,
      showingBackView: this.showingBackView,

      timerRunning: this.timerRunning,
      timeLeft: this.timeLeft,
      hintsLeft: this.hintsLeft,

      selectedType: this.selectedType,
      selectedPalette: this.selectedPalette,
      buildMode: this.buildMode,
      rotationSteps: this.rotationSteps,
      canUndo: this.historyIndex > 0,
      canRedo: this.historyIndex < this.history.length - 1,
      blockCount: this.blocks.length,

      matchCount: this.matchCount,
      targetCount: this.targetCount,
      extraCount: this.extraCount,
      progressPct: this.progressPct,
      checklist: this.checklist,

      gold: this.gold,
      maxGold: this.maxGold,
      coreHpPct: Math.max(0, Math.round((this.coreHp / this.coreMaxHp) * 100)),
      selectedUnitType: this.selectedUnitType,
      armyMode: this.armyMode,
      armyOrder: this.armyOrder,
      armyCount: this.allies.length,

      hasEnemyCastle: this.hasEnemyCastle,
      enemyCoreHpPct: this.hasEnemyCastle
        ? Math.max(0, Math.round((this.enemyCoreHp / Math.max(1, this.enemyCoreMaxHp)) * 100))
        : 0,
      enemyBlockCount: this.enemyBlocks.length,
      enemyCastleIntegrityPct:
        this.hasEnemyCastle && this.enemyCastleInitialCount > 0
          ? Math.round((this.enemyBlocks.length / this.enemyCastleInitialCount) * 100)
          : 0,

      kills: this.kills,
      enemiesAlive: this.enemies.length,
      totalEnemies: this.totalEnemies,
      spawnedEnemies: this.spawnedEnemies,
      castleIntegrityPct,
      roundScore:
        this.phase === 'battle'
          ? this.computeRoundScore(false).total
          : this.resultModal?.score ?? 0,
      battleSpeed: this.battleSpeed,

      isNight: this.isNight,
      soundEnabled: this.sfx.enabled,
      webglError: this.webglError,

      drawModalOpen: this.drawModalOpen,
      drawChoices: this.drawChoices,
      builtModal: this.builtModal,
      resultModal: this.resultModal,
      toastMessage: this.toastMessage,
    });
  }

  private animateCharacters(rawDt: number, elapsed: number): void {
    const dt = rawDt * (this.phase === 'battle' ? this.battleSpeed : 1);

    // Animate Allied Chibi Heroes
    for (const a of this.allies) {
      const rig = a.mesh.userData.rig as CharacterRig | undefined;
      if (!rig) continue;

      if (a.attackAnim > 0) {
        a.attackAnim = Math.max(0, a.attackAnim - dt * 3.8);
      }

      const breathe = Math.sin(elapsed * 3.2 + a.idlePhase);
      rig.head.rotation.z = Math.sin(elapsed * 1.9 + a.idlePhase) * 0.055;
      rig.head.rotation.x = breathe * 0.03;

      if (a.isMoving) {
        const stride = Math.sin(a.walkPhase);
        rig.leftLeg.rotation.x = stride * 0.65;
        rig.rightLeg.rotation.x = -stride * 0.65;
        rig.body.position.y = rig.baseBodyY + Math.abs(stride) * 0.035;
      } else {
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, rawDt);
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, rawDt);
        rig.body.position.y = rig.baseBodyY + breathe * 0.012;
      }

      const swing = Math.sin(a.attackAnim * Math.PI);
      if (a.type === 'knight') {
        rig.rightArm.rotation.x = rig.baseRightArmX - swing * 1.35 + (a.isMoving ? -Math.sin(a.walkPhase) * 0.3 : 0);
        rig.leftArm.rotation.x = rig.baseLeftArmX + swing * 0.25;
      } else if (a.type === 'assassin') {
        // Rapid alternating dual-blade slash
        rig.rightArm.rotation.x = rig.baseRightArmX - swing * 1.45 + (a.isMoving ? -Math.sin(a.walkPhase) * 0.45 : 0);
        rig.leftArm.rotation.x = rig.baseLeftArmX - swing * 1.15 + (a.isMoving ? Math.sin(a.walkPhase) * 0.45 : 0);
      } else if (a.type === 'archer') {
        rig.leftArm.rotation.x = rig.baseLeftArmX - swing * 0.28;
        rig.rightArm.rotation.x = rig.baseRightArmX - swing * 0.55;
      } else if (a.type === 'cannoneer') {
        // Recoil kickback on cannon fire
        rig.rightArm.rotation.x = rig.baseRightArmX + swing * 0.52;
        rig.leftArm.rotation.x = rig.baseLeftArmX + swing * 0.3;
        if (rig.orb) {
          rig.orb.scale.setScalar(0.9 + Math.abs(Math.sin(elapsed * 14 + a.idlePhase)) * 0.4 + swing * 0.7);
        }
      } else {
        // Mage / Frost / Healer raises staff & pulses crystal orb
        rig.rightArm.rotation.x = rig.baseRightArmX - swing * 0.75;
        rig.leftArm.rotation.x = rig.baseLeftArmX - swing * 0.35;
        if (rig.orb) {
          const pulse = 1 + Math.sin(elapsed * 6 + a.idlePhase) * 0.14 + swing * 0.4;
          rig.orb.scale.setScalar(pulse);
        }
      }
    }

    // Animate Cute Chibi Enemy Raiders & Giant Monsters
    for (const e of this.enemies) {
      const rig = e.mesh.userData.rig as CharacterRig | undefined;
      if (!rig) continue;

      if (e.attackAnim > 0) {
        e.attackAnim = Math.max(0, e.attackAnim - dt * (e.isBoss ? 2.8 : 4.2));
      }

      const swing = Math.sin(e.attackAnim * Math.PI);
      if (e.isMoving) {
        const stride = Math.sin(e.bobPhase);
        rig.leftLeg.rotation.x = stride * (e.isBoss ? 0.52 : 0.72);
        rig.rightLeg.rotation.x = -stride * (e.isBoss ? 0.52 : 0.72);
        rig.head.rotation.z = stride * (e.isBoss ? 0.05 : 0.08);
        if (e.type !== 'bomber') {
          rig.leftArm.rotation.x = rig.baseLeftArmX - stride * (e.isBoss ? 0.36 : 0.48);
          rig.rightArm.rotation.x = rig.baseRightArmX + stride * (e.isBoss ? 0.36 : 0.48);
        } else {
          rig.leftArm.rotation.x = rig.baseLeftArmX + Math.sin(e.bobPhase * 2) * 0.08;
          rig.rightArm.rotation.x = rig.baseRightArmX + Math.sin(e.bobPhase * 2) * 0.08;
        }
      } else {
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, rawDt);
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, rawDt);
        if (e.isBoss) {
          // Heavy double-handed titan slam / dragon fire-breath lunge
          rig.leftArm.rotation.x = rig.baseLeftArmX - swing * 1.45;
          rig.rightArm.rotation.x = rig.baseRightArmX - swing * 1.45;
          rig.head.rotation.x = swing * 0.25;
        } else {
          rig.rightArm.rotation.x = rig.baseRightArmX - swing * 1.4;
          rig.leftArm.rotation.x = rig.baseLeftArmX + swing * 0.3;
        }
      }

      if (rig.leftWing && rig.rightWing) {
        const flap = Math.sin(elapsed * 5.2 + e.bobPhase) * 0.42 + swing * 0.35;
        rig.leftWing.rotation.y = 0.18 + flap;
        rig.rightWing.rotation.y = -0.18 - flap;
      }
      if (rig.tail) {
        rig.tail.rotation.y = Math.sin(elapsed * 4.2 + e.bobPhase) * 0.28;
      }

      if (rig.orb) {
        const pulseRate = e.isBoss ? 7.5 : 16;
        rig.orb.scale.setScalar(
          (e.isBoss ? 0.92 : 0.85) + Math.abs(Math.sin(elapsed * pulseRate + e.bobPhase)) * (e.isBoss ? 0.3 : 0.45) + swing * 0.35
        );
      }
    }
  }

  /* =========================================================
     Render Loop with Software-WebGL Pacing
     ========================================================= */

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.isDisposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private animate = (): void => {
    if (this.isDisposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.08);
    const elapsed = this.clock.elapsedTime;

    if (!this.contextLost) {
      // Timer handling
      if (this.timerRunning) {
        const speedMult = this.phase === 'battle' ? this.battleSpeed : 1;
        this.timeLeft -= dt * speedMult;
        const curSec = Math.ceil(this.timeLeft);
        if (curSec !== this.lastTickSec) {
          this.lastTickSec = curSec;
          if (curSec <= 10 && curSec > 0) this.sfx.playTick();
          this.emitState();
        }
        if (this.timeLeft <= 0) {
          this.timeLeft = 0;
          if (this.phase === 'build') this.handleBuildTimeUp();
          else if (this.phase === 'battle') this.handleBattleVictory();
        }
      }

      if (this.phase === 'battle' && this.timerRunning) {
        this.updateBattle(dt, elapsed);
      }

      if (this.coreGroup.visible) {
        this.coreCrystal.rotation.y += dt * 1.8;
        this.coreCrystal.position.y = 1.08 + Math.sin(elapsed * 3) * 0.08;
        const beamPulse = 1 + Math.sin(elapsed * 3.4) * 0.08;
        this.coreBeam.scale.set(beamPulse, 1, beamPulse);
      }

      if (this.enemyCoreGroup.visible) {
        this.enemyCoreCrystal.rotation.y -= dt * 2.0;
        this.enemyCoreCrystal.position.y = 1.08 + Math.sin(elapsed * 3.2 + 1.2) * 0.08;
        const eBeamPulse = 1 + Math.sin(elapsed * 3.8 + 0.8) * 0.09;
        this.enemyCoreBeam.scale.set(eBeamPulse, 1, eBeamPulse);
      }

      // Smooth exponential damping for day/night transition
      if (Math.abs(this.nightMix - this.targetNightMix) > 0.001) {
        this.nightMix = THREE.MathUtils.damp(this.nightMix, this.targetNightMix, 4.5, dt);
      } else {
        this.nightMix = this.targetNightMix;
      }
      const m = this.nightMix;
      (this.scene.background as THREE.Color).lerpColors(this.daySky, this.nightSky, m);
      if (this.scene.fog) {
        this.scene.fog.color.copy(this.scene.background as THREE.Color);
      }
      this.dirLight.intensity = THREE.MathUtils.lerp(1.65, 0.55, m);
      this.dirLight.color.lerpColors(_dayDirColor, _nightDirColor, m);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.8, 0.28, m);
      this.islandMat.color.lerpColors(_dayGrassColor, _nightGrassColor, m);
      this.seaMat.color.lerpColors(_daySeaColor, _nightSeaColor, m);
      this.starMat.opacity = Math.max(0, (m - 0.25) / 0.75) * 0.9;
      warmWindowMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 2.2, m);
      lanternMat.emissiveIntensity = THREE.MathUtils.lerp(0.2, 2.5, m);

      for (const fp of this.flagPivots) {
        fp.rotation.y = Math.sin(elapsed * 4.5 + (fp.userData.phase as number)) * 0.22;
      }

      this.animateCharacters(dt, elapsed);

      for (const b of this.blocks) {
        if (b.popScale !== undefined && b.popScale < 1) {
          b.popScale = Math.min(1, b.popScale + dt * 4.5);
          const s = 1 - Math.pow(1 - b.popScale, 3);
          const val = 0.7 + 0.3 * s;
          b.container.scale.set(val, val, val);
          if (b.popScale >= 1) b.popScale = undefined;
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.animate);
    } else {
      this.frameId = requestAnimationFrame(this.animate);
    }
  };

  dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    if (this.hintTimer) window.clearTimeout(this.hintTimer);

    if (this.renderer?.domElement) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('pointerdown', this.onPointerDownBound);
      dom.removeEventListener('pointermove', this.onPointerMoveBound);
      dom.removeEventListener('pointerleave', this.onPointerLeaveBound);
      dom.removeEventListener('pointerup', this.onPointerUpBound);
      dom.removeEventListener('contextmenu', this.onContextMenuBound);
      dom.removeEventListener('webglcontextlost', this.onContextLostBound);
      dom.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    }
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('resize', this.onResizeBound);

    this.clearBattleEntities();
    this.clearAll(false);
    this.snapper.dispose();
    this.sfx.dispose();

    if (this.grassTex) this.grassTex.dispose();
    if (this.envTex) this.envTex.dispose();
    if (this.controls) this.controls.dispose();
    if (this.scene) disposeObject3D(this.scene);
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }
}
