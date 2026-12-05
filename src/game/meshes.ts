import * as THREE from 'three';
import {
  BlockTypeId,
  ENEMY_DEFS,
  EnemyTypeId,
  PALETTES,
  PaletteId,
  UnitTypeId,
} from './types';

export const warmWindowMat = new THREE.MeshStandardMaterial({
  color: 0x263244,
  emissive: 0xffaa33,
  emissiveIntensity: 0.0,
  roughness: 0.25,
  metalness: 0.1,
});

export const lanternMat = new THREE.MeshStandardMaterial({
  color: 0xffe4a1,
  emissive: 0xff9d2e,
  emissiveIntensity: 0.2,
  roughness: 0.2,
});

const archShape = new THREE.Shape();
archShape.moveTo(-0.5, 0);
archShape.lineTo(-0.5, 1.0);
archShape.lineTo(0.5, 1.0);
archShape.lineTo(0.5, 0);
archShape.lineTo(0.28, 0);
archShape.lineTo(0.28, 0.44);
archShape.absarc(0, 0.44, 0.28, 0, Math.PI, false);
archShape.lineTo(-0.28, 0);
archShape.closePath();

const archGeo = new THREE.ExtrudeGeometry(archShape, {
  depth: 0.64,
  bevelEnabled: true,
  bevelThickness: 0.02,
  bevelSize: 0.02,
  bevelSegments: 2,
  curveSegments: 16,
});
archGeo.translate(0, 0, -0.32);

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5c9452';
    ctx.fillRect(0, 0, size, size);
    // Subtle woven turf grain and meadow variation
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(20,45,18,0.06)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 3, 3);
    }
    // Subtle tile seam lines matching 1x1 world grid
    ctx.strokeStyle = 'rgba(25, 58, 24, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createBlockMesh(
  type: BlockTypeId,
  paletteId: PaletteId = 'royal',
  ghostMode: 'build' | 'hint' | null = null
): THREE.Group {
  const pal = PALETTES[paletteId] || PALETTES.royal;
  const group = new THREE.Group();
  const isGhost = ghostMode !== null;

  const makeMat = (color: number, roughness = 0.85, metalness = 0.05) => {
    if (ghostMode === 'build') {
      return new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
    }
    if (ghostMode === 'hint') {
      return new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
    }
    return new THREE.MeshStandardMaterial({ color, roughness, metalness });
  };

  const stoneMat = makeMat(pal.stone, 0.88, 0.04);
  const trimMat = makeMat(pal.trim, 0.92, 0.06);
  const roofMat = makeMat(pal.roof, 0.58, 0.12);
  const flagMat = makeMat(pal.flag, 0.55, 0.05);
  const woodMat = makeMat(0x6e472b, 0.85, 0.02);
  const goldMat = makeMat(0xf4c542, 0.25, 0.82);
  const darkMat = makeMat(0x2d3440, 0.65, 0.25);

  const addPart = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    if (!isGhost) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    group.add(m);
    return m;
  };

  if (type === 'stone') {
    addPart(new THREE.BoxGeometry(0.98, 0.96, 0.98), stoneMat, 0, 0.5, 0);
    addPart(new THREE.BoxGeometry(1.0, 0.09, 1.0), trimMat, 0, 0.045, 0);
    addPart(new THREE.BoxGeometry(1.0, 0.09, 1.0), trimMat, 0, 0.955, 0);
    addPart(new THREE.BoxGeometry(0.42, 0.22, 1.01), trimMat, -0.22, 0.62, 0);
    addPart(new THREE.BoxGeometry(0.38, 0.22, 1.01), trimMat, 0.24, 0.34, 0);
  } else if (type === 'wall') {
    addPart(new THREE.BoxGeometry(1.0, 0.98, 0.58), stoneMat, 0, 0.49, 0);
    addPart(new THREE.BoxGeometry(1.0, 0.14, 0.66), trimMat, 0, 0.07, 0);
    addPart(new THREE.BoxGeometry(1.0, 0.1, 0.66), trimMat, 0, 0.95, 0);
    addPart(new THREE.BoxGeometry(0.08, 0.42, 0.62), darkMat, 0, 0.54, 0);
  } else if (type === 'arch') {
    addPart(archGeo, stoneMat, 0, 0, 0);
    addPart(new THREE.BoxGeometry(0.16, 0.16, 0.72), trimMat, 0, 0.78, 0);
    addPart(new THREE.BoxGeometry(0.24, 0.12, 0.72), trimMat, -0.39, 0.06, 0);
    addPart(new THREE.BoxGeometry(0.24, 0.12, 0.72), trimMat, 0.39, 0.06, 0);
    for (let sx = -0.16; sx <= 0.16; sx += 0.16) {
      addPart(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), darkMat, sx, 0.62, 0);
    }
    const lMat = isGhost ? stoneMat : lanternMat;
    addPart(new THREE.BoxGeometry(0.08, 0.12, 0.08), lMat, -0.39, 0.56, 0.37);
    addPart(new THREE.BoxGeometry(0.08, 0.12, 0.08), lMat, 0.39, 0.56, 0.37);
  } else if (type === 'tower') {
    addPart(new THREE.CylinderGeometry(0.45, 0.48, 0.98, 16), stoneMat, 0, 0.49, 0);
    addPart(new THREE.CylinderGeometry(0.5, 0.51, 0.12, 16), trimMat, 0, 0.06, 0);
    addPart(new THREE.CylinderGeometry(0.49, 0.49, 0.1, 16), trimMat, 0, 0.95, 0);
    const wMat = isGhost ? stoneMat : warmWindowMat;
    addPart(new THREE.BoxGeometry(0.14, 0.24, 0.08), wMat, 0, 0.56, 0.44);
    addPart(new THREE.BoxGeometry(0.14, 0.24, 0.08), wMat, 0, 0.56, -0.44);
  } else if (type === 'battlement') {
    addPart(new THREE.BoxGeometry(0.98, 0.16, 0.98), trimMat, 0, 0.08, 0);
    const merlonGeo = new THREE.BoxGeometry(0.28, 0.26, 0.28);
    [
      [-0.35, -0.35],
      [0.35, -0.35],
      [-0.35, 0.35],
      [0.35, 0.35],
    ].forEach(([cx, cz]) => {
      addPart(merlonGeo, stoneMat, cx, 0.29, cz);
      addPart(new THREE.BoxGeometry(0.31, 0.06, 0.31), trimMat, cx, 0.41, cz);
    });
  } else if (type === 'spire') {
    addPart(new THREE.CylinderGeometry(0.52, 0.55, 0.1, 12), trimMat, 0, 0.05, 0);
    addPart(new THREE.ConeGeometry(0.52, 1.05, 12), roofMat, 0, 0.6, 0);
    addPart(new THREE.CylinderGeometry(0.025, 0.035, 0.25, 8), goldMat, 0, 1.18, 0);
    addPart(new THREE.SphereGeometry(0.065, 10, 10), goldMat, 0, 1.15, 0);
  } else if (type === 'flag') {
    addPart(new THREE.CylinderGeometry(0.22, 0.28, 0.14, 8), trimMat, 0, 0.07, 0);
    addPart(new THREE.CylinderGeometry(0.03, 0.035, 1.05, 8), woodMat, 0, 0.62, 0);
    addPart(new THREE.SphereGeometry(0.055, 10, 10), goldMat, 0, 1.16, 0);
    const flagPivot = new THREE.Group();
    flagPivot.position.set(0, 0.95, 0);
    flagPivot.name = 'flagPivot';
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.26, 0.03), flagMat);
    cloth.position.set(0.27, 0, 0);
    if (!isGhost) {
      cloth.castShadow = true;
      cloth.receiveShadow = true;
    }
    flagPivot.add(cloth);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.04), goldMat);
    stripe.position.set(0.25, 0, 0);
    flagPivot.add(stripe);
    group.add(flagPivot);
  } else if (type === 'pine') {
    addPart(new THREE.CylinderGeometry(0.11, 0.15, 0.42, 8), woodMat, 0, 0.21, 0);
    const leafDark = makeMat(0x255c3b, 0.9, 0.02);
    const leafMid = makeMat(0x2f754a, 0.88, 0.02);
    const leafTop = makeMat(0x3a8c59, 0.85, 0.02);
    addPart(new THREE.ConeGeometry(0.48, 0.56, 8), leafDark, 0, 0.6, 0);
    addPart(new THREE.ConeGeometry(0.39, 0.52, 8), leafMid, 0, 0.9, 0, 0, 0.4, 0);
    addPart(new THREE.ConeGeometry(0.28, 0.48, 8), leafTop, 0, 1.2, 0, 0, 0.8, 0);
  }
  return group;
}

export interface CharacterRig {
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  baseBodyY: number;
  baseLeftArmX: number;
  baseRightArmX: number;
  orb?: THREE.Mesh;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  tail?: THREE.Group;
}

interface CuteHeadOptions {
  skinColor: number;
  eyeColor: number;
  browColor: number;
  blushColor: number;
  cheekOpacity?: number;
  earStyle?: 'human' | 'pointed';
  mouthStyle?: 'smile' | 'determined' | 'grin';
  tusks?: boolean;
  isGhost: boolean;
}

function makeCharMat(
  color: number,
  isGhost: boolean,
  roughness = 0.65,
  metalness = 0.06,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  if (isGhost) {
    return new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
  }
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function addPartTo(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  isGhost: boolean,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.scale.set(sx, sy, sz);
  if (!isGhost) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  parent.add(mesh);
  return mesh;
}

function buildCuteHead(opts: CuteHeadOptions): THREE.Group {
  const {
    skinColor,
    eyeColor,
    browColor,
    blushColor,
    earStyle = 'human',
    mouthStyle = 'smile',
    tusks = false,
    isGhost,
  } = opts;

  const head = new THREE.Group();
  const skinMat = makeCharMat(skinColor, isGhost, 0.68, 0.0);
  const scleraMat = makeCharMat(0xffffff, isGhost, 0.18, 0.0);
  const irisMat = makeCharMat(eyeColor, isGhost, 0.15, 0.05);
  const pupilMat = makeCharMat(0x111827, isGhost, 0.1, 0.05);
  const sparkleMat = makeCharMat(0xffffff, isGhost, 0.05, 0.0, 0xffffff, 0.6);
  const browMat = makeCharMat(browColor, isGhost, 0.78, 0.0);
  const blushMat = isGhost
    ? makeCharMat(0x38bdf8, true)
    : new THREE.MeshStandardMaterial({
        color: blushColor,
        roughness: 0.85,
        transparent: true,
        opacity: opts.cheekOpacity ?? 0.55,
      });
  const mouthMat = makeCharMat(0xc45a5a, isGhost, 0.6, 0.0);

  // Softly sculpted chibi human cranium (slightly wider cheeks than tall)
  addPartTo(head, new THREE.SphereGeometry(0.185, 20, 18), skinMat, isGhost, 0, 0.16, 0, 0, 0, 0, 1.04, 0.98, 1.0);

  // Ears
  if (earStyle === 'human') {
    addPartTo(head, new THREE.SphereGeometry(0.036, 10, 10), skinMat, isGhost, -0.185, 0.145, -0.005, 0, 0, 0, 0.65, 1.0, 0.8);
    addPartTo(head, new THREE.SphereGeometry(0.036, 10, 10), skinMat, isGhost, 0.185, 0.145, -0.005, 0, 0, 0, 0.65, 1.0, 0.8);
  } else {
    addPartTo(head, new THREE.ConeGeometry(0.045, 0.14, 8), skinMat, isGhost, -0.215, 0.165, -0.01, 0, 0, 1.18);
    addPartTo(head, new THREE.ConeGeometry(0.045, 0.14, 8), skinMat, isGhost, 0.215, 0.165, -0.01, 0, 0, -1.18);
  }

  // Cute button nose
  addPartTo(head, new THREE.SphereGeometry(0.02, 10, 10), skinMat, isGhost, 0, 0.125, 0.182, 0, 0, 0, 1.1, 0.85, 0.9);

  // Expressive anime/chibi eyes (sclera + iris + pupil + 2 catchlight sparkles)
  [-1, 1].forEach((side) => {
    const ex = side * 0.068;
    const ey = 0.162;
    const ez = 0.166;
    // White sclera
    addPartTo(head, new THREE.SphereGeometry(0.037, 12, 12), scleraMat, isGhost, ex, ey, ez, 0, 0, 0, 0.95, 1.12, 0.45);
    // Colored iris
    addPartTo(head, new THREE.SphereGeometry(0.029, 12, 12), irisMat, isGhost, ex, ey - 0.002, ez + 0.01, 0, 0, 0, 0.94, 1.1, 0.42);
    // Dark pupil
    addPartTo(head, new THREE.SphereGeometry(0.017, 10, 10), pupilMat, isGhost, ex, ey - 0.002, ez + 0.017, 0, 0, 0, 0.92, 1.08, 0.35);
    // Glossy catchlight highlight
    if (!isGhost) {
      addPartTo(head, new THREE.SphereGeometry(0.008, 8, 8), sparkleMat, isGhost, ex - 0.009, ey + 0.012, ez + 0.022);
      addPartTo(head, new THREE.SphereGeometry(0.0045, 6, 6), sparkleMat, isGhost, ex + 0.009, ey - 0.01, ez + 0.021);
    }
    // Eyebrow
    const browTilt = mouthStyle === 'determined' ? -side * 0.16 : mouthStyle === 'grin' ? -side * 0.24 : side * 0.06;
    addPartTo(head, new THREE.CapsuleGeometry(0.0085, 0.038, 4, 6), browMat, isGhost, ex, ey + 0.052, ez + 0.006, 0, 0, Math.PI / 2 + browTilt);
    // Rosy cheek blush
    addPartTo(head, new THREE.SphereGeometry(0.028, 10, 8), blushMat, isGhost, side * 0.108, 0.112, 0.15, 0, 0, 0, 1.15, 0.65, 0.35);
  });

  // Cute expressive mouth
  if (mouthStyle === 'smile') {
    addPartTo(head, new THREE.TorusGeometry(0.026, 0.0065, 6, 12, Math.PI), mouthMat, isGhost, 0, 0.095, 0.172, 0.1, 0, Math.PI);
  } else if (mouthStyle === 'determined') {
    addPartTo(head, new THREE.CapsuleGeometry(0.006, 0.028, 4, 6), mouthMat, isGhost, 0, 0.088, 0.176, 0, 0, Math.PI / 2);
  } else {
    // Cheeky grin
    addPartTo(head, new THREE.TorusGeometry(0.032, 0.007, 6, 12, Math.PI), makeCharMat(0x271919, isGhost, 0.5), isGhost, 0, 0.098, 0.17, 0.1, 0, Math.PI);
  }

  if (tusks) {
    const tuskMat = makeCharMat(0xfefce8, isGhost, 0.3, 0.05);
    addPartTo(head, new THREE.ConeGeometry(0.012, 0.038, 6), tuskMat, isGhost, -0.026, 0.098, 0.178, 0.2, 0, 0.15);
    addPartTo(head, new THREE.ConeGeometry(0.012, 0.038, 6), tuskMat, isGhost, 0.026, 0.098, 0.178, 0.2, 0, -0.15);
  }

  return head;
}

export function createAllyMesh(unitType: UnitTypeId, isGhost = false): THREE.Group {
  const root = new THREE.Group();
  const skinColor =
    unitType === 'mage' || unitType === 'frost' || unitType === 'healer'
      ? 0xffe2cc
      : unitType === 'archer' || unitType === 'assassin'
        ? 0xffd7b8
        : 0xfcd1ad;
  const skinMat = makeCharMat(skinColor, isGhost, 0.68, 0.0);

  // Subtle grounded tactical ring plinth
  addPartTo(
    root,
    new THREE.CylinderGeometry(0.28, 0.31, 0.04, 18),
    makeCharMat(0x2563eb, isGhost, 0.4, 0.35),
    isGhost,
    0,
    0.02,
    0
  );
  if (!isGhost) {
    addPartTo(
      root,
      new THREE.TorusGeometry(0.285, 0.014, 6, 24),
      makeCharMat(0x93c5fd, false, 0.3, 0.5),
      false,
      0,
      0.042,
      0,
      Math.PI / 2,
      0,
      0
    );
  }

  const body = new THREE.Group();
  body.position.set(0, 0.04, 0);
  root.add(body);

  // Articulated legs (pivoted at hips y = 0.24)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.072, 0.24, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.072, 0.24, 0);
  body.add(leftLeg, rightLeg);

  const pantsColor =
    unitType === 'archer'
      ? 0x4b3621
      : unitType === 'knight'
        ? 0x475569
        : unitType === 'assassin'
          ? 0x1e293b
          : unitType === 'healer'
            ? 0xe2e8f0
            : unitType === 'frost'
              ? 0x1e3a5f
              : unitType === 'cannoneer'
                ? 0x44403c
                : 0x3b1e54;
  const bootColor =
    unitType === 'knight'
      ? 0x94a3b8
      : unitType === 'healer'
        ? 0xd4a34c
        : unitType === 'frost'
          ? 0xe0f2fe
          : 0x5c3a21;
  const bootMetal = unitType === 'knight' ? 0.72 : 0.08;
  const pantsMat = makeCharMat(pantsColor, isGhost, 0.82, 0.04);
  const bootMat = makeCharMat(bootColor, isGhost, unitType === 'knight' ? 0.3 : 0.75, bootMetal);

  [leftLeg, rightLeg].forEach((leg) => {
    addPartTo(leg, new THREE.CapsuleGeometry(0.044, 0.095, 6, 10), pantsMat, isGhost, 0, -0.09, 0);
    // Cute rounded boot
    addPartTo(leg, new THREE.CapsuleGeometry(0.048, 0.05, 6, 10), bootMat, isGhost, 0, -0.185, 0.015, Math.PI / 2, 0, 0);
    addPartTo(leg, new THREE.CylinderGeometry(0.052, 0.05, 0.05, 10), bootMat, isGhost, 0, -0.14, 0);
  });

  // Articulated arms (pivoted at shoulders y = 0.45)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.165, 0.45, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.165, 0.45, 0);
  body.add(leftArm, rightArm);

  // Neck
  addPartTo(body, new THREE.CylinderGeometry(0.045, 0.052, 0.07, 10), skinMat, isGhost, 0, 0.5, 0);

  let head: THREE.Group;
  let baseLeftArmX = -0.25;
  let baseRightArmX = -0.25;
  let orbMesh: THREE.Mesh | undefined;

  if (unitType === 'archer') {
    const tunicMat = makeCharMat(0x1f8a4c, isGhost, 0.78, 0.04);
    const capeMat = makeCharMat(0x14532d, isGhost, 0.82, 0.02);
    const creamMat = makeCharMat(0xfef3c7, isGhost, 0.78, 0.02);
    const leatherMat = makeCharMat(0x7c4a26, isGhost, 0.72, 0.08);
    const goldMat = makeCharMat(0xf4c542, isGhost, 0.28, 0.8);
    const hairMat = makeCharMat(0x7c3f1d, isGhost, 0.62, 0.05);

    // Sculpted ranger tunic & flared hem
    addPartTo(body, new THREE.CapsuleGeometry(0.118, 0.16, 8, 14), tunicMat, isGhost, 0, 0.36, 0, 0, 0, 0, 1.05, 1, 0.85);
    addPartTo(body, new THREE.CylinderGeometry(0.115, 0.16, 0.12, 14), tunicMat, isGhost, 0, 0.24, 0);
    // Cream scarf/collar & shoulder capelet
    addPartTo(body, new THREE.TorusGeometry(0.085, 0.032, 8, 16), creamMat, isGhost, 0, 0.475, 0, Math.PI / 2, 0, 0);
    addPartTo(body, new THREE.CylinderGeometry(0.11, 0.18, 0.13, 14, 1, true, Math.PI * 0.65, Math.PI * 1.7), capeMat, isGhost, 0, 0.41, -0.02);
    // Belt & gold buckle
    addPartTo(body, new THREE.CylinderGeometry(0.125, 0.128, 0.045, 14), leatherMat, isGhost, 0, 0.295, 0);
    addPartTo(body, new THREE.BoxGeometry(0.055, 0.052, 0.03), goldMat, isGhost, 0, 0.295, 0.12);

    // Quiver with cute feathered arrows on back
    const quiver = new THREE.Group();
    quiver.position.set(-0.07, 0.39, -0.145);
    quiver.rotation.set(0.15, 0, 0.32);
    addPartTo(quiver, new THREE.CylinderGeometry(0.048, 0.038, 0.24, 10), leatherMat, isGhost, 0, 0, 0);
    [-0.015, 0.015].forEach((ax) => {
      addPartTo(quiver, new THREE.CylinderGeometry(0.008, 0.008, 0.11, 6), creamMat, isGhost, ax, 0.15, 0);
      addPartTo(quiver, new THREE.ConeGeometry(0.018, 0.04, 6), makeCharMat(0xef4444, isGhost, 0.7), isGhost, ax, 0.2, 0);
    });
    body.add(quiver);

    // Arms & gloves
    [leftArm, rightArm].forEach((arm) => {
      addPartTo(arm, new THREE.CapsuleGeometry(0.038, 0.11, 6, 10), tunicMat, isGhost, 0, -0.07, 0);
      addPartTo(arm, new THREE.SphereGeometry(0.042, 10, 10), leatherMat, isGhost, 0, -0.15, 0.01);
    });

    // Recurve wooden bow + string + knocked arrow in left hand
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0.02, -0.14, 0.09);
    bowGroup.rotation.set(0.2, 0.1, 0);
    addPartTo(bowGroup, new THREE.TorusGeometry(0.185, 0.018, 8, 16, Math.PI), leatherMat, isGhost, 0, 0, 0, 0, 0, -Math.PI / 2);
    addPartTo(bowGroup, new THREE.CylinderGeometry(0.004, 0.004, 0.37, 4), creamMat, isGhost, 0, 0, -0.01);
    // Arrow
    addPartTo(bowGroup, new THREE.CylinderGeometry(0.008, 0.008, 0.32, 6), creamMat, isGhost, 0.08, 0, 0.02, Math.PI / 2, 0, 0);
    addPartTo(bowGroup, new THREE.ConeGeometry(0.02, 0.055, 6), makeCharMat(0xe2e8f0, isGhost, 0.25, 0.8), isGhost, 0.08, 0, 0.19, Math.PI / 2, 0, 0);
    leftArm.add(bowGroup);
    baseLeftArmX = -0.82;
    baseRightArmX = -0.45;
    leftArm.rotation.x = baseLeftArmX;
    rightArm.rotation.x = baseRightArmX;

    // Cute Ranger Head + Chestnut Hair & Ponytail + Feathered Robin Hood Cap
    head = buildCuteHead({
      skinColor,
      eyeColor: 0x16a34a,
      browColor: 0x5c2d14,
      blushColor: 0xf472b6,
      mouthStyle: 'smile',
      isGhost,
    });
    head.position.set(0, 0.52, 0);
    // Hair back volume
    addPartTo(head, new THREE.SphereGeometry(0.198, 16, 14), hairMat, isGhost, 0, 0.18, -0.025, 0, 0, 0, 1.04, 1.0, 1.0);
    // Cute bangs across forehead
    [-0.085, 0, 0.085].forEach((bx, idx) => {
      addPartTo(
        head,
        new THREE.ConeGeometry(0.052, 0.11, 8),
        hairMat,
        isGhost,
        bx,
        0.265,
        0.145,
        -0.35,
        0,
        idx === 0 ? 0.25 : idx === 2 ? -0.25 : 0
      );
    });
    // Side locks framing cheeks
    addPartTo(head, new THREE.CapsuleGeometry(0.038, 0.1, 6, 8), hairMat, isGhost, -0.175, 0.11, 0.06, 0, 0, 0.12);
    addPartTo(head, new THREE.CapsuleGeometry(0.038, 0.1, 6, 8), hairMat, isGhost, 0.175, 0.11, 0.06, 0, 0, -0.12);
    // Bouncy ponytail in back
    addPartTo(head, new THREE.SphereGeometry(0.085, 10, 10), hairMat, isGhost, 0, 0.19, -0.22, 0, 0, 0, 0.85, 1.25, 1.0);
    addPartTo(head, new THREE.TorusGeometry(0.045, 0.014, 6, 10), goldMat, isGhost, 0, 0.22, -0.17);
    // Ranger cap & bright red feather
    addPartTo(head, new THREE.ConeGeometry(0.175, 0.22, 14), tunicMat, isGhost, 0, 0.36, -0.03, -0.26, 0, 0);
    addPartTo(head, new THREE.TorusGeometry(0.172, 0.024, 8, 18), capeMat, isGhost, 0, 0.275, -0.005, Math.PI / 2 - 0.18, 0, 0);
    addPartTo(head, new THREE.CapsuleGeometry(0.016, 0.13, 4, 8), makeCharMat(0xf43f5e, isGhost, 0.6), isGhost, 0.14, 0.39, -0.02, -0.1, 0, -0.48);
    body.add(head);
  } else if (unitType === 'knight') {
    const steelMat = makeCharMat(0xdbe4ee, isGhost, 0.24, 0.85);
    const darkSteelMat = makeCharMat(0x64748b, isGhost, 0.34, 0.78);
    const blueTabard = makeCharMat(0x2563eb, isGhost, 0.72, 0.08);
    const crimsonMat = makeCharMat(0xdc2626, isGhost, 0.7, 0.05);
    const goldMat = makeCharMat(0xf5c542, isGhost, 0.22, 0.88);
    const hairMat = makeCharMat(0xeab308, isGhost, 0.58, 0.08);

    // Armored breastplate + royal blue tabard + flowing red cape
    addPartTo(body, new THREE.CapsuleGeometry(0.135, 0.15, 8, 14), steelMat, isGhost, 0, 0.36, 0, 0, 0, 0, 1.08, 1, 0.9);
    addPartTo(body, new THREE.BoxGeometry(0.14, 0.25, 0.04), blueTabard, isGhost, 0, 0.29, 0.115);
    addPartTo(body, new THREE.BoxGeometry(0.03, 0.14, 0.045), goldMat, isGhost, 0, 0.34, 0.118);
    addPartTo(body, new THREE.BoxGeometry(0.09, 0.03, 0.045), goldMat, isGhost, 0, 0.36, 0.118);
    // Red hero cape behind back
    addPartTo(body, new THREE.BoxGeometry(0.24, 0.3, 0.035), crimsonMat, isGhost, 0, 0.32, -0.145, 0.22, 0, 0);
    // Belt
    addPartTo(body, new THREE.CylinderGeometry(0.138, 0.142, 0.045, 14), makeCharMat(0x5c3a21, isGhost, 0.75), isGhost, 0, 0.285, 0);
    addPartTo(body, new THREE.BoxGeometry(0.055, 0.05, 0.03), goldMat, isGhost, 0, 0.285, 0.135);

    // Rounded Pauldrons + Armored Arms + Gauntlets
    [leftArm, rightArm].forEach((arm) => {
      addPartTo(arm, new THREE.SphereGeometry(0.072, 12, 10), steelMat, isGhost, 0, 0.01, 0);
      addPartTo(arm, new THREE.CapsuleGeometry(0.042, 0.1, 6, 10), darkSteelMat, isGhost, 0, -0.07, 0);
      addPartTo(arm, new THREE.SphereGeometry(0.045, 10, 10), steelMat, isGhost, 0, -0.145, 0.01);
    });

    // Heraldic Kite Shield on left arm
    const shield = new THREE.Group();
    shield.position.set(-0.04, -0.1, 0.09);
    shield.rotation.set(0, -0.22, 0);
    addPartTo(shield, new THREE.BoxGeometry(0.21, 0.28, 0.045), blueTabard, isGhost, 0, 0, 0);
    addPartTo(shield, new THREE.BoxGeometry(0.23, 0.3, 0.025), goldMat, isGhost, 0, 0, -0.01);
    addPartTo(shield, new THREE.BoxGeometry(0.04, 0.2, 0.052), goldMat, isGhost, 0, 0.01, 0.005);
    addPartTo(shield, new THREE.BoxGeometry(0.14, 0.04, 0.052), goldMat, isGhost, 0, 0.04, 0.005);
    leftArm.add(shield);

    // Broadsword in right hand
    const sword = new THREE.Group();
    sword.position.set(0.01, -0.14, 0.06);
    sword.rotation.set(0.75, 0, 0);
    addPartTo(sword, new THREE.CylinderGeometry(0.018, 0.018, 0.11, 8), makeCharMat(0x5c3a21, isGhost, 0.8), isGhost, 0, -0.02, 0);
    addPartTo(sword, new THREE.SphereGeometry(0.026, 8, 8), goldMat, isGhost, 0, -0.08, 0);
    addPartTo(sword, new THREE.BoxGeometry(0.13, 0.028, 0.032), goldMat, isGhost, 0, 0.04, 0);
    addPartTo(sword, new THREE.BoxGeometry(0.052, 0.32, 0.018), makeCharMat(0xf1f5f9, isGhost, 0.16, 0.94), isGhost, 0, 0.21, 0);
    addPartTo(sword, new THREE.ConeGeometry(0.036, 0.075, 4), makeCharMat(0xf1f5f9, isGhost, 0.16, 0.94), isGhost, 0, 0.405, 0, 0, Math.PI / 4, 0);
    rightArm.add(sword);
    baseLeftArmX = -0.35;
    baseRightArmX = -0.45;
    leftArm.rotation.x = baseLeftArmX;
    rightArm.rotation.x = baseRightArmX;

    // Cute Paladin Head with Open-Face Silver Helmet + Golden Bangs + Crimson Plume
    head = buildCuteHead({
      skinColor,
      eyeColor: 0x2563eb,
      browColor: 0xb45309,
      blushColor: 0xfb7185,
      mouthStyle: 'determined',
      isGhost,
    });
    head.position.set(0, 0.52, 0);
    // Golden spiky bangs peeking out under helmet visor
    [-0.075, 0, 0.075].forEach((bx, idx) => {
      addPartTo(
        head,
        new THREE.ConeGeometry(0.044, 0.095, 7),
        hairMat,
        isGhost,
        bx,
        0.262,
        0.155,
        -0.38,
        0,
        idx === 0 ? 0.25 : idx === 2 ? -0.25 : 0
      );
    });
    // Open-face polished silver helmet dome + raised cheek guards
    addPartTo(
      head,
      new THREE.SphereGeometry(0.205, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      steelMat,
      isGhost,
      0,
      0.175,
      -0.01
    );
    addPartTo(head, new THREE.TorusGeometry(0.198, 0.02, 8, 20), goldMat, isGhost, 0, 0.245, 0, Math.PI / 2 - 0.1, 0, 0);
    // Helmet cheek plates
    addPartTo(head, new THREE.BoxGeometry(0.042, 0.13, 0.12), steelMat, isGhost, -0.185, 0.145, -0.01);
    addPartTo(head, new THREE.BoxGeometry(0.042, 0.13, 0.12), steelMat, isGhost, 0.185, 0.145, -0.01);
    // Flowing crimson helmet plume
    addPartTo(head, new THREE.BoxGeometry(0.048, 0.11, 0.14), goldMat, isGhost, 0, 0.38, -0.01);
    addPartTo(head, new THREE.CapsuleGeometry(0.042, 0.15, 6, 10), crimsonMat, isGhost, 0, 0.43, -0.05, -0.55, 0, 0);
    body.add(head);
  } else if (unitType === 'assassin') {
    // Cute Dual-Blade Swift Assassin
    const suitMat = makeCharMat(0x1e293b, isGhost, 0.72, 0.1);
    const tealMat = makeCharMat(0x0d9488, isGhost, 0.65, 0.08);
    const scarfMat = makeCharMat(0x2dd4bf, isGhost, 0.7, 0.05);
    const bladeMat = makeCharMat(0xe2e8f0, isGhost, 0.14, 0.94);
    const hairMat = makeCharMat(0x1e1b4b, isGhost, 0.56, 0.06);

    addPartTo(body, new THREE.CapsuleGeometry(0.112, 0.16, 8, 14), suitMat, isGhost, 0, 0.36, 0, 0, 0, 0, 1.02, 1, 0.85);
    addPartTo(body, new THREE.CylinderGeometry(0.115, 0.125, 0.055, 14), tealMat, isGhost, 0, 0.29, 0);
    // Flowing ninja scarf collar + fluttering tails
    addPartTo(body, new THREE.TorusGeometry(0.095, 0.036, 8, 16), scarfMat, isGhost, 0, 0.48, 0, Math.PI / 2, 0, 0);
    addPartTo(body, new THREE.BoxGeometry(0.075, 0.24, 0.028), scarfMat, isGhost, -0.04, 0.39, -0.15, 0.42, 0, 0.18);
    addPartTo(body, new THREE.BoxGeometry(0.065, 0.2, 0.028), tealMat, isGhost, 0.05, 0.4, -0.14, 0.36, 0, -0.15);

    // Arms + Twin Curved Daggers
    [leftArm, rightArm].forEach((arm, idx) => {
      addPartTo(arm, new THREE.CapsuleGeometry(0.036, 0.11, 6, 10), suitMat, isGhost, 0, -0.07, 0);
      addPartTo(arm, new THREE.SphereGeometry(0.04, 10, 10), tealMat, isGhost, 0, -0.145, 0.01);
      const dagger = new THREE.Group();
      dagger.position.set(idx === 0 ? -0.01 : 0.01, -0.15, 0.06);
      dagger.rotation.set(1.05, 0, idx === 0 ? 0.18 : -0.18);
      addPartTo(dagger, new THREE.CylinderGeometry(0.014, 0.014, 0.09, 6), tealMat, isGhost, 0, -0.02, 0);
      addPartTo(dagger, new THREE.BoxGeometry(0.038, 0.23, 0.015), bladeMat, isGhost, 0, 0.14, 0);
      addPartTo(dagger, new THREE.ConeGeometry(0.026, 0.065, 4), bladeMat, isGhost, 0, 0.28, 0, 0, Math.PI / 4, 0);
      arm.add(dagger);
    });
    baseLeftArmX = -0.52;
    baseRightArmX = -0.62;
    leftArm.rotation.x = baseLeftArmX;
    rightArm.rotation.x = baseRightArmX;

    head = buildCuteHead({
      skinColor,
      eyeColor: 0xf59e0b,
      browColor: 0x0f172a,
      blushColor: 0xfb7185,
      mouthStyle: 'determined',
      isGhost,
    });
    head.position.set(0, 0.52, 0);
    // Dark indigo hair + swept bangs + sleek ninja headband
    addPartTo(head, new THREE.SphereGeometry(0.198, 16, 14), hairMat, isGhost, 0, 0.185, -0.022);
    [-0.08, 0, 0.08].forEach((bx, idx) => {
      addPartTo(head, new THREE.ConeGeometry(0.05, 0.115, 7), hairMat, isGhost, bx, 0.265, 0.15, -0.35, 0, idx === 0 ? 0.3 : idx === 2 ? -0.3 : 0);
    });
    addPartTo(head, new THREE.TorusGeometry(0.19, 0.024, 8, 20), tealMat, isGhost, 0, 0.245, 0, Math.PI / 2 - 0.1, 0, 0);
    addPartTo(head, new THREE.BoxGeometry(0.09, 0.042, 0.02), bladeMat, isGhost, 0, 0.248, 0.188);
    body.add(head);
  } else if (unitType === 'healer') {
    // Cute Radiant Cleric / Healer with Golden Halo
    const whiteRobe = makeCharMat(0xf8fafc, isGhost, 0.72, 0.04);
    const goldMat = makeCharMat(0xf4c542, isGhost, 0.22, 0.85);
    const mintMat = makeCharMat(0x34d399, isGhost, 0.35, 0.15, 0x34d399, isGhost ? 0 : 0.7);
    const hairMat = makeCharMat(0xfde047, isGhost, 0.55, 0.06);

    const robeProfile = [
      new THREE.Vector2(0.185, 0.08),
      new THREE.Vector2(0.16, 0.18),
      new THREE.Vector2(0.118, 0.32),
      new THREE.Vector2(0.112, 0.45),
      new THREE.Vector2(0.068, 0.49),
    ];
    addPartTo(body, new THREE.LatheGeometry(robeProfile, 16), whiteRobe, isGhost, 0, 0, 0);
    addPartTo(body, new THREE.TorusGeometry(0.18, 0.015, 6, 20), goldMat, isGhost, 0, 0.095, 0, Math.PI / 2, 0, 0);
    addPartTo(body, new THREE.BoxGeometry(0.09, 0.28, 0.03), makeCharMat(0x38bdf8, isGhost, 0.65), isGhost, 0, 0.26, 0.118);
    addPartTo(body, new THREE.TorusGeometry(0.122, 0.02, 6, 16), goldMat, isGhost, 0, 0.32, 0, Math.PI / 2, 0, 0);

    [leftArm, rightArm].forEach((arm) => {
      addPartTo(arm, new THREE.ConeGeometry(0.058, 0.155, 10), whiteRobe, isGhost, 0, -0.075, 0);
      addPartTo(arm, new THREE.SphereGeometry(0.036, 10, 10), skinMat, isGhost, 0, -0.155, 0.01);
    });

    // Golden Healing Staff with glowing emerald-gold orb
    const staff = new THREE.Group();
    staff.position.set(0.02, -0.12, 0.08);
    staff.rotation.set(0.24, 0, -0.05);
    addPartTo(staff, new THREE.CylinderGeometry(0.018, 0.022, 0.68, 8), goldMat, isGhost, 0, 0.04, 0);
    addPartTo(staff, new THREE.TorusGeometry(0.08, 0.015, 8, 16), goldMat, isGhost, 0, 0.41, 0);
    orbMesh = addPartTo(staff, new THREE.OctahedronGeometry(0.065, 0), mintMat, isGhost, 0, 0.41, 0);
    orbMesh.name = 'staffOrb';
    rightArm.add(staff);
    baseLeftArmX = -0.3;
    baseRightArmX = -0.52;
    leftArm.rotation.x = baseLeftArmX;
    rightArm.rotation.x = baseRightArmX;

    head = buildCuteHead({
      skinColor,
      eyeColor: 0x10b981,
      browColor: 0xca8a04,
      blushColor: 0xf9a8d4,
      mouthStyle: 'smile',
      isGhost,
    });
    head.position.set(0, 0.52, 0);
    // Warm blonde bob hair + golden angelic halo floating above head
    addPartTo(head, new THREE.SphereGeometry(0.198, 16, 14), hairMat, isGhost, 0, 0.18, -0.022);
    addPartTo(head, new THREE.CapsuleGeometry(0.044, 0.13, 6, 8), hairMat, isGhost, -0.175, 0.09, 0.05, 0, 0, 0.1);
    addPartTo(head, new THREE.CapsuleGeometry(0.044, 0.13, 6, 8), hairMat, isGhost, 0.175, 0.09, 0.05, 0, 0, -0.1);
    [-0.07, 0, 0.07].forEach((bx, idx) => {
      addPartTo(head, new THREE.ConeGeometry(0.048, 0.095, 8), hairMat, isGhost, bx, 0.258, 0.148, -0.35, 0, idx === 0 ? 0.2 : idx === 2 ? -0.2 : 0);
    });
    addPartTo(
      head,
      new THREE.TorusGeometry(0.145, 0.018, 8, 22),
      makeCharMat(0xfef08a, isGhost, 0.15, 0.4, 0xfacc15, isGhost ? 0 : 1.1),
      isGhost,
      0,
      0.425,
      -0.01,
      Math.PI / 2,
      0,
      0
    );
    body.add(head);
  } else if (unitType === 'frost') {
    // Cute Frost Witch / Cryomancer
    const frostMat = makeCharMat(0x0284c7, isGhost, 0.68, 0.12);
    const furMat = makeCharMat(0xf0f9ff, isGhost, 0.88, 0.02);
    const crystalMat = makeCharMat(0x67e8f9, isGhost, 0.12, 0.2, 0x38bdf8, isGhost ? 0 : 1.4);
    const hairMat = makeCharMat(0xbae6fd, isGhost, 0.52, 0.08);

    const robeProfile = [
      new THREE.Vector2(0.188, 0.08),
      new THREE.Vector2(0.162, 0.18),
      new THREE.Vector2(0.12, 0.32),
      new THREE.Vector2(0.115, 0.45),
      new THREE.Vector2(0.068, 0.49),
    ];
    addPartTo(body, new THREE.LatheGeometry(robeProfile, 16), frostMat, isGhost, 0, 0, 0);
    // Fluffy white snow-fur collar & hem
    addPartTo(body, new THREE.TorusGeometry(0.182, 0.024, 8, 20), furMat, isGhost, 0, 0.095, 0, Math.PI / 2, 0, 0);
    addPartTo(body, new THREE.TorusGeometry(0.1, 0.036, 8, 16), furMat, isGhost, 0, 0.47, 0, Math.PI / 2, 0, 0);

    [leftArm, rightArm].forEach((arm) => {
      addPartTo(arm, new THREE.ConeGeometry(0.058, 0.155, 10), frostMat, isGhost, 0, -0.075, 0);
      addPartTo(arm, new THREE.SphereGeometry(0.036, 10, 10), skinMat, isGhost, 0, -0.155, 0.01);
    });

    // Ice Crystal Wand
    const wand = new THREE.Group();
    wand.position.set(0.02, -0.12, 0.08);
    wand.rotation.set(0.28, 0, -0.06);
    addPartTo(wand, new THREE.CylinderGeometry(0.017, 0.02, 0.62, 8), furMat, isGhost, 0, 0.02, 0);
    orbMesh = addPartTo(wand, new THREE.OctahedronGeometry(0.075, 0), crystalMat, isGhost, 0, 0.38, 0);
    orbMesh.name = 'staffOrb';
    rightArm.add(wand);
    baseLeftArmX = -0.35;
    baseRightArmX = -0.58;
    leftArm.rotation.x = baseLeftArmX;
    rightArm.rotation.x = baseRightArmX;

    head = buildCuteHead({
      skinColor,
      eyeColor: 0x0ea5e9,
      browColor: 0x0369a1,
      blushColor: 0xf472b6,
      mouthStyle: 'smile',
      isGhost,
    });
    head.position.set(0, 0.52, 0);
    // Icy blue twin-tails + crystal crown
    addPartTo(head, new THREE.SphereGeometry(0.198, 16, 14), hairMat, isGhost, 0, 0.175, -0.022);
    addPartTo(head, new THREE.SphereGeometry(0.082, 10, 10), hairMat, isGhost, -0.22, 0.17, -0.05, 0, 0, 0.3, 0.85, 1.35, 0.9);
    addPartTo(head, new THREE.SphereGeometry(0.082, 10, 10), hairMat, isGhost, 0.22, 0.17, -0.05, 0, 0, -0.3, 0.85, 1.35, 0.9);
    [-0.075, 0, 0.075].forEach((bx, idx) => {
      addPartTo(head, new THREE.ConeGeometry(0.048, 0.098, 8), hairMat, isGhost, bx, 0.258, 0.148, -0.35, 0, idx === 0 ? 0.22 : idx === 2 ? -0.22 : 0);
    });
    addPartTo(head, new THREE.ConeGeometry(0.042, 0.12, 6), crystalMat, isGhost, 0, 0.38, 0.03);
    addPartTo(head, new THREE.ConeGeometry(0.028, 0.085, 6), crystalMat, isGhost, -0.065, 0.36, 0.02, 0, 0, 0.25);
    addPartTo(head, new THREE.ConeGeometry(0.028, 0.085, 6), crystalMat, isGhost, 0.065, 0.36, 0.02, 0, 0, -0.25);
    body.add(head);
  } else if (unitType === 'cannoneer') {
    // Cute Heavy Siege Cannoneer with Brass Hand-Cannon & Goggles
    const vestMat = makeCharMat(0x9a3412, isGhost, 0.76, 0.08);
    const shirtMat = makeCharMat(0xfef3c7, isGhost, 0.8, 0.02);
    const ironMat = makeCharMat(0x334155, isGhost, 0.32, 0.82);
    const brassMat = makeCharMat(0xf59e0b, isGhost, 0.24, 0.86);
    const hairMat = makeCharMat(0xc2410c, isGhost, 0.62, 0.05);

    addPartTo(body, new THREE.CapsuleGeometry(0.135, 0.15, 8, 14), vestMat, isGhost, 0, 0.36, 0, 0, 0, 0, 1.08, 1, 0.92);
    addPartTo(body, new THREE.CylinderGeometry(0.085, 0.11, 0.08, 12), shirtMat, isGhost, 0, 0.455, 0);
    addPartTo(body, new THREE.CylinderGeometry(0.14, 0.144, 0.05, 14), ironMat, isGhost, 0, 0.285, 0);
    addPartTo(body, new THREE.BoxGeometry(0.06, 0.055, 0.03), brassMat, isGhost, 0, 0.285, 0.138);

    [leftArm, rightArm].forEach((arm) => {
      addPartTo(arm, new THREE.CapsuleGeometry(0.042, 0.1, 6, 10), shirtMat, isGhost, 0, -0.07, 0);
      addPartTo(arm, new THREE.SphereGeometry(0.046, 10, 10), ironMat, isGhost, 0, -0.145, 0.01);
    });

    // Chunky Brass-Banded Hand Cannon in right arm
    const cannon = new THREE.Group();
    cannon.position.set(0.03, -0.05, 0.11);
    cannon.rotation.set(Math.PI / 2 - 0.18, 0, 0);
    addPartTo(cannon, new THREE.CylinderGeometry(0.078, 0.095, 0.44, 14), ironMat, isGhost, 0, 0.08, 0);
    addPartTo(cannon, new THREE.TorusGeometry(0.082, 0.016, 8, 16), brassMat, isGhost, 0, 0.28, 0, Math.PI / 2, 0, 0);
    addPartTo(cannon, new THREE.TorusGeometry(0.092, 0.015, 8, 16), brassMat, isGhost, 0, -0.05, 0, Math.PI / 2, 0, 0);
    orbMesh = addPartTo(
      cannon,
      new THREE.SphereGeometry(0.035, 8, 8),
      makeCharMat(0xf97316, isGhost, 0.15, 0.1, 0xf97316, isGhost ? 0 : 1.5),
      isGhost,
      0,
      -0.16,
      0.06
    );
    rightArm.add(cannon);
    baseLeftArmX = -0.45;
    baseRightArmX = -0.55;
    leftArm.rotation.x = baseLeftArmX;
    rightArm.rotation.x = baseRightArmX;

    head = buildCuteHead({
      skinColor,
      eyeColor: 0x92400e,
      browColor: 0x9a3412,
      blushColor: 0xfb7185,
      mouthStyle: 'grin',
      isGhost,
    });
    head.position.set(0, 0.52, 0);
    // Ginger hair + Engineer Helmet & Brass Aviator Goggles
    addPartTo(head, new THREE.SphereGeometry(0.198, 16, 14), hairMat, isGhost, 0, 0.18, -0.02);
    addPartTo(head, new THREE.SphereGeometry(0.204, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), ironMat, isGhost, 0, 0.185, -0.01);
    [-0.068, 0.068].forEach((gx) => {
      addPartTo(head, new THREE.TorusGeometry(0.044, 0.012, 8, 14), brassMat, isGhost, gx, 0.262, 0.17);
      addPartTo(head, new THREE.CylinderGeometry(0.036, 0.036, 0.015, 12), makeCharMat(0x38bdf8, isGhost, 0.1, 0.3), isGhost, gx, 0.262, 0.168, Math.PI / 2, 0, 0);
    });
    body.add(head);
  } else {
    // Cute Fire Sorceress / Mage
    const robeMat = makeCharMat(0x6d28d9, isGhost, 0.74, 0.08);
    const darkRobeMat = makeCharMat(0x4c1d95, isGhost, 0.78, 0.06);
    const goldMat = makeCharMat(0xfbbf24, isGhost, 0.25, 0.85);
    const ribbonMat = makeCharMat(0xe11d48, isGhost, 0.65, 0.05);
    const hairMat = makeCharMat(0xc4b5fd, isGhost, 0.58, 0.06);
    const staffWood = makeCharMat(0x78350f, isGhost, 0.82, 0.05);

    // Flared apprentice wizard robe using LatheGeometry
    const robeProfile = [
      new THREE.Vector2(0.19, 0.08),
      new THREE.Vector2(0.165, 0.18),
      new THREE.Vector2(0.12, 0.32),
      new THREE.Vector2(0.115, 0.45),
      new THREE.Vector2(0.065, 0.49),
    ];
    addPartTo(body, new THREE.LatheGeometry(robeProfile, 16), robeMat, isGhost, 0, 0, 0);
    // Gold hem ring & waist sash
    addPartTo(body, new THREE.TorusGeometry(0.185, 0.016, 6, 20), goldMat, isGhost, 0, 0.095, 0, Math.PI / 2, 0, 0);
    addPartTo(body, new THREE.TorusGeometry(0.125, 0.022, 6, 16), goldMat, isGhost, 0, 0.31, 0, Math.PI / 2, 0, 0);
    // Cute white collar & red ribbon bow
    addPartTo(body, new THREE.CylinderGeometry(0.085, 0.135, 0.065, 14), makeCharMat(0xf8fafc, isGhost, 0.8), isGhost, 0, 0.465, 0);
    addPartTo(body, new THREE.SphereGeometry(0.026, 8, 8), ribbonMat, isGhost, 0, 0.44, 0.115);
    addPartTo(body, new THREE.ConeGeometry(0.032, 0.065, 6), ribbonMat, isGhost, -0.038, 0.44, 0.11, 0, 0, -1.35);
    addPartTo(body, new THREE.ConeGeometry(0.032, 0.065, 6), ribbonMat, isGhost, 0.038, 0.44, 0.11, 0, 0, 1.35);

    // Bell sleeves & cute hands
    [leftArm, rightArm].forEach((arm) => {
      addPartTo(arm, new THREE.ConeGeometry(0.06, 0.16, 10), robeMat, isGhost, 0, -0.075, 0);
      addPartTo(arm, new THREE.SphereGeometry(0.036, 10, 10), skinMat, isGhost, 0, -0.155, 0.01);
    });

    // Ornate Fire Staff in right hand
    const staff = new THREE.Group();
    staff.position.set(0.02, -0.12, 0.08);
    staff.rotation.set(0.28, 0, -0.06);
    addPartTo(staff, new THREE.CylinderGeometry(0.02, 0.024, 0.68, 8), staffWood, isGhost, 0, 0.04, 0);
    addPartTo(staff, new THREE.TorusGeometry(0.085, 0.016, 8, 16), goldMat, isGhost, 0, 0.41, 0);
    orbMesh = addPartTo(
      staff,
      new THREE.SphereGeometry(0.068, 12, 12),
      makeCharMat(0xf97316, isGhost, 0.15, 0.1, 0xf97316, isGhost ? 0 : 1.7),
      isGhost,
      0,
      0.41,
      0
    );
    orbMesh.name = 'staffOrb';
    rightArm.add(staff);
    baseLeftArmX = -0.35;
    baseRightArmX = -0.58;
    leftArm.rotation.x = baseLeftArmX;
    rightArm.rotation.x = baseRightArmX;

    // Cute Mage Head + Long Lavender Hair + Tilted Witch Hat
    head = buildCuteHead({
      skinColor,
      eyeColor: 0xd97706,
      browColor: 0x7c3aed,
      blushColor: 0xf472b6,
      mouthStyle: 'smile',
      isGhost,
    });
    head.position.set(0, 0.52, 0);
    // Flowing silver-lavender hair
    addPartTo(head, new THREE.SphereGeometry(0.198, 16, 14), hairMat, isGhost, 0, 0.175, -0.025, 0, 0, 0, 1.05, 1.02, 1.0);
    addPartTo(head, new THREE.CapsuleGeometry(0.042, 0.14, 6, 8), hairMat, isGhost, -0.175, 0.08, 0.055, 0, 0, 0.1);
    addPartTo(head, new THREE.CapsuleGeometry(0.042, 0.14, 6, 8), hairMat, isGhost, 0.175, 0.08, 0.055, 0, 0, -0.1);
    [-0.075, 0, 0.075].forEach((bx, idx) => {
      addPartTo(
        head,
        new THREE.ConeGeometry(0.048, 0.1, 8),
        hairMat,
        isGhost,
        bx,
        0.255,
        0.145,
        -0.35,
        0,
        idx === 0 ? 0.22 : idx === 2 ? -0.22 : 0
      );
    });
    // Wide-brimmed Pointed Wizard Hat with Gold Band
    const hat = new THREE.Group();
    hat.position.set(0, 0.295, -0.015);
    hat.rotation.set(-0.14, 0, 0.08);
    addPartTo(hat, new THREE.CylinderGeometry(0.28, 0.3, 0.028, 20), darkRobeMat, isGhost, 0, 0, 0);
    addPartTo(hat, new THREE.TorusGeometry(0.165, 0.022, 8, 18), goldMat, isGhost, 0, 0.032, 0, Math.PI / 2, 0, 0);
    addPartTo(hat, new THREE.ConeGeometry(0.175, 0.34, 16), robeMat, isGhost, 0, 0.18, -0.015, -0.12, 0, 0);
    addPartTo(hat, new THREE.SphereGeometry(0.03, 8, 8), goldMat, isGhost, 0, 0.35, -0.04);
    head.add(hat);
    body.add(head);
  }

  const rig: CharacterRig = {
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    baseBodyY: body.position.y,
    baseLeftArmX,
    baseRightArmX,
    orb: orbMesh,
  };
  root.userData.rig = rig;
  return root;
}

export function createEnemyMesh(enemyType: EnemyTypeId): THREE.Group {
  const def = ENEMY_DEFS[enemyType];
  const root = new THREE.Group();
  const s = def.scale;

  const body = new THREE.Group();
  body.scale.setScalar(s);
  root.add(body);

  if (enemyType === 'golem') {
    // Grounded dark contact shadow disc for heavy titan presence
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 20),
      new THREE.MeshBasicMaterial({
        color: 0x090d16,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    body.add(shadow);

    const rockDark = makeCharMat(0x475569, false, 0.92, 0.06);
    const rockMid = makeCharMat(0x64748b, false, 0.88, 0.08);
    const rockLight = makeCharMat(0x94a3b8, false, 0.84, 0.05);
    const mossMat = makeCharMat(0x3f6212, false, 0.95, 0.0);
    const magmaMat = makeCharMat(0xf97316, false, 0.14, 0.2, 0xf97316, 1.8);
    const eyeMat = makeCharMat(0xfef08a, false, 0.12, 0.1, 0xfacc15, 2.0);

    // Pillar stone legs (bottom flush at y = 0)
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.14, 0.28, 0);
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.14, 0.28, 0);
    body.add(leftLeg, rightLeg);

    [leftLeg, rightLeg].forEach((leg) => {
      addPartTo(leg, new THREE.BoxGeometry(0.16, 0.18, 0.17), rockDark, false, 0, -0.09, 0);
      addPartTo(leg, new THREE.BoxGeometry(0.19, 0.11, 0.22), rockMid, false, 0, -0.225, 0.02);
      addPartTo(leg, new THREE.DodecahedronGeometry(0.065, 0), rockLight, false, 0, -0.06, 0.085);
    });

    // Massive faceted boulder torso + glowing volcanic magma chest core
    addPartTo(body, new THREE.BoxGeometry(0.42, 0.22, 0.28), rockDark, false, 0, 0.37, 0);
    addPartTo(body, new THREE.DodecahedronGeometry(0.28, 0), rockMid, false, 0, 0.56, 0, 0.12, 0.2, 0, 1.22, 0.95, 0.92);
    // Mossy stone back ridge
    addPartTo(body, new THREE.DodecahedronGeometry(0.16, 0), mossMat, false, -0.1, 0.72, -0.1, 0, 0, 0.2, 1.2, 0.65, 0.85);
    addPartTo(body, new THREE.DodecahedronGeometry(0.13, 0), rockLight, false, 0.14, 0.74, -0.08, 0.2, 0.4, 0);
    // Pulsing magma crystal core embedded in chest
    const coreOrb = addPartTo(body, new THREE.OctahedronGeometry(0.11, 0), magmaMat, false, 0, 0.54, 0.21, 0, 0, 0, 1, 1.15, 0.75);
    // Glowing rune veins framing chest
    addPartTo(body, new THREE.BoxGeometry(0.24, 0.024, 0.04), magmaMat, false, 0, 0.43, 0.21);

    // Monolith Head with glowing amber eyes & mossy brow
    const head = new THREE.Group();
    head.position.set(0, 0.72, 0.05);
    addPartTo(head, new THREE.BoxGeometry(0.24, 0.2, 0.21), rockMid, false, 0, 0.1, 0);
    addPartTo(head, new THREE.BoxGeometry(0.27, 0.055, 0.23), rockDark, false, 0, 0.185, 0.015);
    addPartTo(head, new THREE.DodecahedronGeometry(0.085, 0), mossMat, false, 0.04, 0.23, -0.02, 0, 0, 0, 1.4, 0.55, 1.0);
    // Glowing eyes
    addPartTo(head, new THREE.BoxGeometry(0.055, 0.032, 0.03), eyeMat, false, -0.058, 0.115, 0.1);
    addPartTo(head, new THREE.BoxGeometry(0.055, 0.032, 0.03), eyeMat, false, 0.058, 0.115, 0.1);
    // Jaw slab
    addPartTo(head, new THREE.BoxGeometry(0.18, 0.05, 0.18), rockDark, false, 0, 0.015, 0.025);
    body.add(head);

    // Oversized boulder shoulder pauldrons & heavy slamming stone fists
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.34, 0.62, 0);
    const rightArm = new THREE.Group();
    rightArm.position.set(0.34, 0.62, 0);
    body.add(leftArm, rightArm);

    [leftArm, rightArm].forEach((arm, idx) => {
      const side = idx === 0 ? -1 : 1;
      addPartTo(arm, new THREE.DodecahedronGeometry(0.145, 0), rockLight, false, side * 0.02, 0.04, 0);
      addPartTo(arm, new THREE.BoxGeometry(0.12, 0.22, 0.13), rockDark, false, side * 0.03, -0.14, 0);
      // Giant heavy boulder fist with magma knuckle studs
      addPartTo(arm, new THREE.DodecahedronGeometry(0.155, 0), rockMid, false, side * 0.03, -0.32, 0.04, 0, 0, 0, 1.05, 1.1, 1.05);
      addPartTo(arm, new THREE.OctahedronGeometry(0.045, 0), magmaMat, false, side * 0.03, -0.32, 0.18);
    });

    const baseLeftArmX = -0.22;
    const baseRightArmX = -0.22;
    leftArm.rotation.x = baseLeftArmX;
    rightArm.rotation.x = baseRightArmX;

    const rig: CharacterRig = {
      body,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      baseBodyY: body.position.y,
      baseLeftArmX,
      baseRightArmX,
      orb: coreOrb,
    };
    root.userData.rig = rig;
    return root;
  }

  if (enemyType === 'dragon') {
    // Grounded dark contact shadow disc
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 20),
      new THREE.MeshBasicMaterial({
        color: 0x090d16,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    body.add(shadow);

    const scaleRed = makeCharMat(0xb91c1c, false, 0.56, 0.18);
    const scaleDark = makeCharMat(0x7f1d1d, false, 0.68, 0.12);
    const bellyGold = makeCharMat(0xf59e0b, false, 0.34, 0.58);
    const wingMembrane = makeCharMat(0xea580c, false, 0.72, 0.05);
    const hornIvory = makeCharMat(0xfef3c7, false, 0.38, 0.1);
    const emberMat = makeCharMat(0xfef08a, false, 0.1, 0.1, 0xf97316, 2.0);

    // Muscular clawed hind legs (bottom flush at y = 0)
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.14, 0.26, 0.02);
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.14, 0.26, 0.02);
    body.add(leftLeg, rightLeg);

    [leftLeg, rightLeg].forEach((leg) => {
      addPartTo(leg, new THREE.CapsuleGeometry(0.075, 0.13, 6, 10), scaleRed, false, 0, -0.09, 0);
      addPartTo(leg, new THREE.BoxGeometry(0.14, 0.08, 0.2), scaleDark, false, 0, -0.22, 0.04);
      [-0.045, 0, 0.045].forEach((cx) => {
        addPartTo(leg, new THREE.ConeGeometry(0.022, 0.075, 6), hornIvory, false, cx, -0.23, 0.15, Math.PI / 2 - 0.15, 0, 0);
      });
    });

    // Armored Dragon Torso + Golden Belly Scales + Dorsal Spikes
    addPartTo(body, new THREE.CapsuleGeometry(0.2, 0.26, 8, 14), scaleRed, false, 0, 0.44, 0, 0.16, 0, 0, 1.05, 1.0, 0.96);
    addPartTo(body, new THREE.CapsuleGeometry(0.14, 0.22, 6, 12), bellyGold, false, 0, 0.41, 0.12, 0.16, 0, 0, 1.0, 0.95, 0.55);
    // Glowing magma fire-sac crystal at chest throat
    const fireCore = addPartTo(body, new THREE.OctahedronGeometry(0.085, 0), emberMat, false, 0, 0.58, 0.18, 0, 0, 0, 1.0, 1.1, 0.65);
    // Back dorsal spines
    [0.36, 0.49, 0.61].forEach((sy, idx) => {
      addPartTo(body, new THREE.ConeGeometry(0.036, 0.11, 6), hornIvory, false, 0, sy, -0.18 - idx * 0.01, -0.9, 0, 0);
    });

    // Articulated Spiked Tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.28, -0.18);
    addPartTo(tail, new THREE.ConeGeometry(0.11, 0.48, 10), scaleDark, false, 0, -0.02, -0.22, -Math.PI / 2 + 0.25, 0, 0);
    addPartTo(tail, new THREE.ConeGeometry(0.055, 0.16, 6), hornIvory, false, 0, 0.05, -0.46, -Math.PI / 2 + 0.45, 0, 0);
    addPartTo(tail, new THREE.ConeGeometry(0.032, 0.09, 5), hornIvory, false, 0, 0.07, -0.22, -0.5, 0, 0);
    body.add(tail);

    // Broad Outstretched Dragon Wings (Left & Right pivots for animated flapping)
    const leftWing = new THREE.Group();
    leftWing.position.set(-0.16, 0.56, -0.12);
    const rightWing = new THREE.Group();
    rightWing.position.set(0.16, 0.56, -0.12);
    body.add(leftWing, rightWing);

    [leftWing, rightWing].forEach((wing, idx) => {
      const side = idx === 0 ? -1 : 1;
      // Wing bone strut
      addPartTo(wing, new THREE.CylinderGeometry(0.024, 0.032, 0.46, 8), scaleDark, false, side * 0.19, 0.14, -0.04, 0, 0, -side * 1.05);
      addPartTo(wing, new THREE.CylinderGeometry(0.018, 0.022, 0.36, 8), scaleDark, false, side * 0.43, 0.15, -0.02, 0, 0, -side * 1.85);
      // Leathery wing membrane panels
      addPartTo(wing, new THREE.BoxGeometry(0.38, 0.26, 0.022), wingMembrane, false, side * 0.23, 0.04, -0.05, 0.1, side * 0.18, side * 0.26);
      addPartTo(wing, new THREE.BoxGeometry(0.28, 0.2, 0.02), wingMembrane, false, side * 0.46, 0.01, -0.03, 0.1, side * 0.22, -side * 0.2);
      // Wingtip claw
      addPartTo(wing, new THREE.ConeGeometry(0.024, 0.08, 6), hornIvory, false, side * 0.37, 0.26, -0.01, 0, 0, -side * 0.5);
    });

    // Clawed Forearms
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.22, 0.52, 0.08);
    const rightArm = new THREE.Group();
    rightArm.position.set(0.22, 0.52, 0.08);
    body.add(leftArm, rightArm);

    [leftArm, rightArm].forEach((arm, idx) => {
      const side = idx === 0 ? -1 : 1;
      addPartTo(arm, new THREE.CapsuleGeometry(0.052, 0.13, 6, 10), scaleRed, false, side * 0.02, -0.08, 0.02);
      addPartTo(arm, new THREE.SphereGeometry(0.06, 10, 10), scaleDark, false, side * 0.02, -0.18, 0.04);
      [-0.03, 0.03].forEach((cx) => {
        addPartTo(arm, new THREE.ConeGeometry(0.018, 0.075, 5), hornIvory, false, side * 0.02 + cx, -0.22, 0.09, 0.7, 0, 0);
      });
    });

    // Fierce Horned Dragon Head with Snout, Glowing Eyes & Ivory Fangs
    const head = new THREE.Group();
    head.position.set(0, 0.69, 0.12);
    // Neck
    addPartTo(head, new THREE.CylinderGeometry(0.095, 0.12, 0.14, 10), scaleRed, false, 0, 0.02, -0.02, 0.25, 0, 0);
    // Cranium & sculpted snout
    addPartTo(head, new THREE.BoxGeometry(0.24, 0.2, 0.24), scaleRed, false, 0, 0.15, 0.02);
    addPartTo(head, new THREE.BoxGeometry(0.18, 0.12, 0.18), scaleRed, false, 0, 0.11, 0.18);
    // Lower jaw & fangs
    addPartTo(head, new THREE.BoxGeometry(0.16, 0.05, 0.16), bellyGold, false, 0, 0.035, 0.17);
    [-0.055, 0.055].forEach((fx) => {
      addPartTo(head, new THREE.ConeGeometry(0.018, 0.055, 6), hornIvory, false, fx, 0.06, 0.25, Math.PI, 0, 0);
    });
    // Swept-back curved ivory dragon horns
    [-1, 1].forEach((side) => {
      addPartTo(head, new THREE.ConeGeometry(0.042, 0.24, 8), hornIvory, false, side * 0.11, 0.28, -0.05, -0.68, 0, -side * 0.32);
      // Glowing fierce golden eyes + dark brow ridge
      addPartTo(head, new THREE.BoxGeometry(0.052, 0.034, 0.03), emberMat, false, side * 0.088, 0.18, 0.135);
      addPartTo(head, new THREE.BoxGeometry(0.068, 0.026, 0.05), scaleDark, false, side * 0.09, 0.205, 0.14, 0, 0, -side * 0.22);
      // Glowing ember nostrils
      addPartTo(head, new THREE.SphereGeometry(0.018, 6, 6), emberMat, false, side * 0.042, 0.14, 0.265);
    });
    body.add(head);

    const baseLeftArmX = -0.42;
    const baseRightArmX = -0.42;
    leftArm.rotation.x = baseLeftArmX;
    rightArm.rotation.x = baseRightArmX;

    const rig: CharacterRig = {
      body,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      baseBodyY: body.position.y,
      baseLeftArmX,
      baseRightArmX,
      orb: fireCore,
      leftWing,
      rightWing,
      tail,
    };
    root.userData.rig = rig;
    return root;
  }

  const skinColor =
    enemyType === 'goblin' ? 0x76c45e : enemyType === 'orc' ? 0xc25b4e : 0x79b86c;
  const skinMat = makeCharMat(skinColor, false, 0.72, 0.02);
  const clothColor =
    enemyType === 'goblin' ? 0x574233 : enemyType === 'orc' ? 0x3f2e26 : 0x334155;
  const clothMat = makeCharMat(clothColor, false, 0.84, 0.06);
  const bootMat = makeCharMat(0x292524, false, 0.8, 0.08);
  const metalMat = makeCharMat(0x9ca3af, false, 0.28, 0.78);

  // Articulated legs & boots
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.075, 0.22, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.075, 0.22, 0);
  body.add(leftLeg, rightLeg);

  [leftLeg, rightLeg].forEach((leg) => {
    addPartTo(leg, new THREE.CapsuleGeometry(0.046, 0.08, 6, 8), clothMat, false, 0, -0.08, 0);
    addPartTo(leg, new THREE.CapsuleGeometry(0.05, 0.048, 6, 8), bootMat, false, 0, -0.17, 0.015, Math.PI / 2, 0, 0);
  });

  // Torso
  const torsoRadius = enemyType === 'orc' ? 0.145 : 0.115;
  addPartTo(body, new THREE.CapsuleGeometry(torsoRadius, 0.15, 8, 12), clothMat, false, 0, 0.34, 0, 0, 0, 0, 1.08, 1, 0.9);
  addPartTo(body, new THREE.CylinderGeometry(torsoRadius + 0.01, torsoRadius + 0.014, 0.045, 12), makeCharMat(0x27272a, false, 0.7), false, 0, 0.27, 0);
  addPartTo(body, new THREE.BoxGeometry(0.055, 0.05, 0.03), makeCharMat(0xd97706, false, 0.3, 0.7), false, 0, 0.27, torsoRadius + 0.005);

  // Neck
  addPartTo(body, new THREE.CylinderGeometry(0.045, 0.055, 0.06, 8), skinMat, false, 0, 0.47, 0);

  // Articulated arms
  const armX = enemyType === 'orc' ? 0.185 : 0.155;
  const leftArm = new THREE.Group();
  leftArm.position.set(-armX, 0.42, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(armX, 0.42, 0);
  body.add(leftArm, rightArm);

  [leftArm, rightArm].forEach((arm) => {
    addPartTo(arm, new THREE.CapsuleGeometry(0.04, 0.1, 6, 8), skinMat, false, 0, -0.065, 0);
    addPartTo(arm, new THREE.SphereGeometry(0.042, 8, 8), skinMat, false, 0, -0.14, 0.01);
  });

  // Cute Chibi Raider Head
  const head = buildCuteHead({
    skinColor,
    eyeColor: enemyType === 'orc' ? 0xdc2626 : 0xeab308,
    browColor: 0x27272a,
    blushColor: enemyType === 'orc' ? 0xef4444 : 0x4ade80,
    cheekOpacity: 0.38,
    earStyle: 'pointed',
    mouthStyle: 'grin',
    tusks: enemyType === 'orc',
    isGhost: false,
  });
  head.position.set(0, 0.49, 0);
  body.add(head);

  let baseLeftArmX = -0.3;
  let baseRightArmX = -0.35;
  let fuseOrb: THREE.Mesh | undefined;

  if (enemyType === 'goblin') {
    // Red adventurer bandana + spiky hair tuft + iron dagger
    addPartTo(head, new THREE.TorusGeometry(0.182, 0.025, 8, 16), makeCharMat(0xdc2626, false, 0.72), false, 0, 0.245, 0, Math.PI / 2 - 0.12, 0, 0);
    addPartTo(head, new THREE.ConeGeometry(0.055, 0.11, 7), makeCharMat(0x27272a, false, 0.8), false, 0, 0.36, 0.02, 0.18, 0, 0);
    // Cute iron dagger in right hand
    const dagger = new THREE.Group();
    dagger.position.set(0, -0.14, 0.05);
    dagger.rotation.set(0.85, 0, 0);
    addPartTo(dagger, new THREE.CylinderGeometry(0.015, 0.015, 0.08, 6), makeCharMat(0x5c3a21, false, 0.8), false, 0, -0.02, 0);
    addPartTo(dagger, new THREE.BoxGeometry(0.07, 0.02, 0.025), makeCharMat(0x78350f, false, 0.7), false, 0, 0.025, 0);
    addPartTo(dagger, new THREE.ConeGeometry(0.028, 0.2, 4), metalMat, false, 0, 0.13, 0, 0, Math.PI / 4, 0);
    rightArm.add(dagger);
  } else if (enemyType === 'orc') {
    // Topknot hair + iron pauldron + battle axe
    addPartTo(head, new THREE.SphereGeometry(0.075, 10, 10), makeCharMat(0x1f2937, false, 0.8), false, 0, 0.36, -0.03);
    addPartTo(head, new THREE.TorusGeometry(0.045, 0.014, 6, 10), makeCharMat(0xd97706, false, 0.35, 0.7), false, 0, 0.33, -0.03, Math.PI / 2, 0, 0);
    // Spiked shoulder armor
    addPartTo(leftArm, new THREE.SphereGeometry(0.076, 10, 8), metalMat, false, -0.01, 0.02, 0);
    addPartTo(leftArm, new THREE.ConeGeometry(0.022, 0.07, 6), metalMat, false, -0.06, 0.07, 0, 0, 0, 0.7);
    // Battle Axe in right hand
    const axe = new THREE.Group();
    axe.position.set(0.02, -0.14, 0.06);
    axe.rotation.set(0.65, 0, 0);
    addPartTo(axe, new THREE.CylinderGeometry(0.02, 0.022, 0.44, 8), makeCharMat(0x6b4423, false, 0.85), false, 0, 0.12, 0);
    addPartTo(axe, new THREE.BoxGeometry(0.18, 0.13, 0.035), metalMat, false, 0, 0.28, 0);
    addPartTo(axe, new THREE.BoxGeometry(0.045, 0.14, 0.045), makeCharMat(0xd97706, false, 0.3, 0.7), false, 0, 0.28, 0);
    rightArm.add(axe);
    baseRightArmX = -0.5;
  } else {
    // Cute Goggled Bomber Sapper carrying a round glossy bomb!
    const brassMat = makeCharMat(0xf59e0b, false, 0.3, 0.8);
    const lensMat = makeCharMat(0x38bdf8, false, 0.15, 0.3, 0x0ea5e9, 0.3);
    // Orange neck scarf
    addPartTo(body, new THREE.TorusGeometry(0.09, 0.03, 6, 14), makeCharMat(0xea580c, false, 0.75), false, 0, 0.45, 0, Math.PI / 2, 0, 0);
    // Aviator helmet cap & brass goggles on forehead
    addPartTo(head, new THREE.SphereGeometry(0.196, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), makeCharMat(0x5c3a21, false, 0.78), false, 0, 0.18, 0);
    [-0.065, 0.065].forEach((gx) => {
      addPartTo(head, new THREE.TorusGeometry(0.044, 0.012, 6, 12), brassMat, false, gx, 0.25, 0.165);
      addPartTo(head, new THREE.CylinderGeometry(0.038, 0.038, 0.016, 12), lensMat, false, gx, 0.25, 0.162, Math.PI / 2, 0, 0);
    });
    // Both arms raised holding the big round bomb in front
    baseLeftArmX = -1.15;
    baseRightArmX = -1.15;
    const bomb = new THREE.Group();
    bomb.position.set(0, 0.42, 0.24);
    addPartTo(bomb, new THREE.SphereGeometry(0.165, 14, 12), makeCharMat(0x1f2937, false, 0.32, 0.65), false, 0, 0, 0);
    addPartTo(bomb, new THREE.CylinderGeometry(0.045, 0.052, 0.055, 8), metalMat, false, 0, 0.165, 0);
    addPartTo(bomb, new THREE.CylinderGeometry(0.01, 0.01, 0.09, 6), makeCharMat(0xd6d3d1, false, 0.9), false, 0, 0.22, 0, 0.3, 0, 0.2);
    fuseOrb = addPartTo(
      bomb,
      new THREE.SphereGeometry(0.05, 10, 10),
      makeCharMat(0xfef08a, false, 0.1, 0, 0xf97316, 1.8),
      false,
      0.015,
      0.265,
      0.02
    );
    body.add(bomb);
  }

  leftArm.rotation.x = baseLeftArmX;
  rightArm.rotation.x = baseRightArmX;

  const rig: CharacterRig = {
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    baseBodyY: body.position.y,
    baseLeftArmX,
    baseRightArmX,
    orb: fuseOrb,
  };
  root.userData.rig = rig;
  return root;
}

export function createHPBar(width = 0.75): THREE.Group {
  const group = new THREE.Group();
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 0.09),
    new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.DoubleSide })
  );
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.04, 0.055),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })
  );
  fill.position.z = 0.005;
  group.add(bg);
  group.add(fill);
  group.userData.fill = fill;
  group.userData.maxW = width - 0.04;
  group.visible = false;
  return group;
}

export function updateHPBar(bar: THREE.Group | undefined, ratio: number, isEnemy = false): void {
  if (!bar) return;
  const r = Math.max(0, Math.min(1, ratio));
  bar.visible = r < 0.999;
  const fill = bar.userData.fill as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  const maxW = bar.userData.maxW as number;
  fill.scale.x = Math.max(0.001, r);
  fill.position.x = -(1 - r) * (maxW / 2);
  if (isEnemy) {
    fill.material.color.setHex(0xef4444);
  } else {
    fill.material.color.setHex(r > 0.5 ? 0x22c55e : r > 0.25 ? 0xf59e0b : 0xef4444);
  }
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      if (obj.geometry && obj.geometry !== archGeo) {
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && m !== warmWindowMat && m !== lanternMat) {
          m.dispose();
        }
      }
    }
  });
}
