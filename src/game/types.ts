export type PaletteId = 'royal' | 'crimson' | 'sand' | 'emerald';

export type BlockTypeId =
  | 'stone'
  | 'wall'
  | 'arch'
  | 'tower'
  | 'battlement'
  | 'spire'
  | 'flag'
  | 'pine';

export type UnitTypeId =
  | 'archer'
  | 'knight'
  | 'assassin'
  | 'healer'
  | 'frost'
  | 'mage'
  | 'cannoneer';
export type EnemyTypeId = 'goblin' | 'orc' | 'bomber' | 'golem' | 'dragon';
export type GamePhase = 'build' | 'army' | 'battle';
export type BuildMode = 'build' | 'erase';
export type ArmyMode = 'deploy' | 'refund';
export type ArmyOrder = 'attack' | 'defend';

export interface PaletteConfig {
  id: PaletteId;
  label: string;
  swatch: string;
  stone: number;
  trim: number;
  roof: number;
  flag: number;
}

export interface BlockDef {
  id: BlockTypeId;
  label: string;
  icon: string;
  stackHeight: number;
  stackable: boolean;
  rotSym: number;
  maxHp: number;
  troopSpot: boolean;
}

export interface UnitDef {
  id: UnitTypeId;
  label: string;
  shortLabel: string;
  icon: string;
  desc: string;
  cost: number;
  maxHp: number;
  range: number;
  dmg: number;
  cooldown: number;
  speed: number;
  splash: number;
  melee: boolean;
  siegeMult?: number;
  slowDuration?: number;
  healAmount?: number;
}

export interface EnemyDef {
  id: EnemyTypeId;
  label: string;
  maxHp: number;
  dmg: number;
  siegeDmg: number;
  speed: number;
  cooldown: number;
  scale: number;
  color: number;
  suicide?: boolean;
  splashRadius?: number;
  isBoss?: boolean;
}

export interface BlockPlacement {
  type: BlockTypeId;
  gx: number;
  yBase: number;
  gz: number;
  rot: number;
  palette?: PaletteId;
}

export interface BlueprintChoice {
  id: string;
  name: string;
  palette: PaletteId;
  blocks: BlockPlacement[];
}

export interface LevelConfig {
  stage: number;
  timeLimit: number;
  baseGold: number;
  defenseDuration: number;
  waveMix: EnemyTypeId[];
  spawnInterval: number;
  choices: BlueprintChoice[];
}

export interface ChecklistItem {
  type: BlockTypeId;
  icon: string;
  label: string;
  have: number;
  need: number;
}

export interface BlueprintViews {
  frontImg: string;
  backImg: string;
}

export interface DrawModalChoice {
  blueprint: BlueprintChoice;
  views: BlueprintViews | null;
}

export interface ResultModalData {
  kind: 'victory' | 'defeat' | 'timeup';
  stars: string;
  title: string;
  subtitle: string;
  defeatReason?: string;
  victoryReason?: string;
  score: number;
  scoreBreakdown: string;
  stat1Val: string;
  stat1Lbl: string;
  stat2Val: string;
  stat2Lbl: string;
  stat3Val: string;
  stat3Lbl: string;
  canRedeploy: boolean;
  canNextStage: boolean;
  nextStageLabel: string;
}

export interface BuiltModalData {
  bonusGold: number;
  totalGold: number;
}

export interface GameHUDState {
  phase: GamePhase;
  isSandbox: boolean;
  stageNumber: number;
  currentStageIdx: number;
  totalStages: number;
  stageName: string;
  blueprintName: string;
  blueprintViews: BlueprintViews;
  showingBackView: boolean;

  timerRunning: boolean;
  timeLeft: number;
  hintsLeft: number;

  selectedType: BlockTypeId;
  selectedPalette: PaletteId;
  buildMode: BuildMode;
  rotationSteps: number;
  canUndo: boolean;
  canRedo: boolean;
  blockCount: number;

  matchCount: number;
  targetCount: number;
  extraCount: number;
  progressPct: number;
  checklist: ChecklistItem[];

  gold: number;
  maxGold: number;
  coreHpPct: number;
  selectedUnitType: UnitTypeId;
  armyMode: ArmyMode;
  armyOrder: ArmyOrder;
  armyCount: number;

  hasEnemyCastle: boolean;
  enemyCoreHpPct: number;
  enemyBlockCount: number;
  enemyCastleIntegrityPct: number;

  kills: number;
  enemiesAlive: number;
  totalEnemies: number;
  spawnedEnemies: number;
  castleIntegrityPct: number;
  roundScore: number;
  battleSpeed: 1 | 2;

  isNight: boolean;
  soundEnabled: boolean;
  webglError: string | null;

  drawModalOpen: boolean;
  drawChoices: BlueprintChoice[];
  builtModal: BuiltModalData | null;
  resultModal: ResultModalData | null;
  toastMessage: string | null;
}

export const PALETTES: Record<PaletteId, PaletteConfig> = {
  royal: {
    id: 'royal',
    label: '皇家藍',
    swatch: '#3b6399',
    stone: 0xbcb7ad,
    trim: 0x8d877d,
    roof: 0x3b6399,
    flag: 0xd9383a,
  },
  crimson: {
    id: 'crimson',
    label: '緋紅堡',
    swatch: '#b53737',
    stone: 0xc4bab0,
    trim: 0x8f8278,
    roof: 0xb53737,
    flag: 0xf0b429,
  },
  sand: {
    id: 'sand',
    label: '沙岩金',
    swatch: '#2f7d6d',
    stone: 0xd9c29c,
    trim: 0xb0966e,
    roof: 0x2f7d6d,
    flag: 0xe66a2c,
  },
  emerald: {
    id: 'emerald',
    label: '翡翠綠',
    swatch: '#2f855a',
    stone: 0xaab4ad,
    trim: 0x77827b,
    roof: 0x2f855a,
    flag: 0xec4899,
  },
};

export const PALETTE_ORDER: PaletteId[] = ['royal', 'crimson', 'sand', 'emerald'];

export const BLOCK_TYPES: Record<BlockTypeId, BlockDef> = {
  stone: {
    id: 'stone',
    label: '石磚',
    icon: '🧱',
    stackHeight: 1.0,
    stackable: true,
    rotSym: 1,
    maxHp: 180,
    troopSpot: true,
  },
  wall: {
    id: 'wall',
    label: '城牆',
    icon: '🪨',
    stackHeight: 1.0,
    stackable: true,
    rotSym: 2,
    maxHp: 230,
    troopSpot: true,
  },
  arch: {
    id: 'arch',
    label: '拱門',
    icon: '⛩️',
    stackHeight: 1.0,
    stackable: true,
    rotSym: 2,
    maxHp: 170,
    troopSpot: true,
  },
  tower: {
    id: 'tower',
    label: '圓塔',
    icon: '🗼',
    stackHeight: 1.0,
    stackable: true,
    rotSym: 1,
    maxHp: 210,
    troopSpot: true,
  },
  battlement: {
    id: 'battlement',
    label: '城垛',
    icon: '🏰',
    stackHeight: 0.42,
    stackable: true,
    rotSym: 1,
    maxHp: 130,
    troopSpot: true,
  },
  spire: {
    id: 'spire',
    label: '尖頂',
    icon: '🎪',
    stackHeight: 1.28,
    stackable: false,
    rotSym: 1,
    maxHp: 90,
    troopSpot: false,
  },
  flag: {
    id: 'flag',
    label: '旗幟',
    icon: '🚩',
    stackHeight: 1.15,
    stackable: false,
    rotSym: 1,
    maxHp: 80,
    troopSpot: false,
  },
  pine: {
    id: 'pine',
    label: '松樹',
    icon: '🌲',
    stackHeight: 1.5,
    stackable: false,
    rotSym: 1,
    maxHp: 75,
    troopSpot: false,
  },
};

export const BLOCK_ORDER: BlockTypeId[] = [
  'stone',
  'wall',
  'arch',
  'tower',
  'battlement',
  'spire',
  'flag',
  'pine',
];

export const UNIT_DEFS: Record<UnitTypeId, UnitDef> = {
  archer: {
    id: 'archer',
    label: '弓箭手',
    shortLabel: '弓箭手',
    icon: '🏹',
    desc: '遠程｜高塔+射程',
    cost: 50,
    maxHp: 95,
    range: 5.4,
    dmg: 22,
    cooldown: 0.95,
    speed: 0,
    splash: 0,
    melee: false,
    siegeMult: 1.15,
  },
  knight: {
    id: 'knight',
    label: '重裝騎士',
    shortLabel: '騎士',
    icon: '🛡️',
    desc: '近戰｜高血量攔截',
    cost: 60,
    maxHp: 255,
    range: 1.35,
    dmg: 30,
    cooldown: 0.85,
    speed: 2.3,
    splash: 0,
    melee: true,
    siegeMult: 1.45,
  },
  assassin: {
    id: 'assassin',
    label: '突擊刺客',
    shortLabel: '刺客',
    icon: '⚡',
    desc: '高速雙刃｜極速斬殺',
    cost: 70,
    maxHp: 145,
    range: 1.35,
    dmg: 27,
    cooldown: 0.48,
    speed: 3.35,
    splash: 0,
    melee: true,
    siegeMult: 1.35,
  },
  healer: {
    id: 'healer',
    label: '聖光牧師',
    shortLabel: '牧師',
    icon: '✨',
    desc: '補師｜治療友軍光塔',
    cost: 80,
    maxHp: 115,
    range: 5.5,
    dmg: 14,
    cooldown: 1.35,
    speed: 0,
    splash: 0,
    melee: false,
    healAmount: 28,
    siegeMult: 1.0,
  },
  frost: {
    id: 'frost',
    label: '寒冰法師',
    shortLabel: '冰法師',
    icon: '❄️',
    desc: '範圍冰彈｜緩速控場',
    cost: 85,
    maxHp: 92,
    range: 5.2,
    dmg: 19,
    cooldown: 1.15,
    speed: 0,
    splash: 1.4,
    melee: false,
    slowDuration: 2.6,
    siegeMult: 1.05,
  },
  mage: {
    id: 'mage',
    label: '烈焰法師',
    shortLabel: '火法師',
    icon: '🔮',
    desc: '範圍火球｜高爆發',
    cost: 90,
    maxHp: 85,
    range: 4.9,
    dmg: 34,
    cooldown: 1.55,
    speed: 0,
    splash: 1.7,
    melee: false,
    siegeMult: 1.25,
  },
  cannoneer: {
    id: 'cannoneer',
    label: '攻城砲手',
    shortLabel: '砲手',
    icon: '💣',
    desc: '超遠重砲｜拆城2.2x',
    cost: 110,
    maxHp: 120,
    range: 6.4,
    dmg: 46,
    cooldown: 2.15,
    speed: 0,
    splash: 2.0,
    melee: false,
    siegeMult: 2.2,
  },
};

export const UNIT_ORDER: UnitTypeId[] = [
  'archer',
  'knight',
  'assassin',
  'healer',
  'frost',
  'mage',
  'cannoneer',
];

export const ENEMY_DEFS: Record<EnemyTypeId, EnemyDef> = {
  goblin: {
    id: 'goblin',
    label: '哥布林',
    maxHp: 68,
    dmg: 12,
    siegeDmg: 16,
    speed: 1.75,
    cooldown: 0.9,
    scale: 0.85,
    color: 0x56ab48,
  },
  orc: {
    id: 'orc',
    label: '獸人破城兵',
    maxHp: 155,
    dmg: 22,
    siegeDmg: 36,
    speed: 1.1,
    cooldown: 1.25,
    scale: 1.15,
    color: 0xb93838,
  },
  bomber: {
    id: 'bomber',
    label: '爆破工兵',
    maxHp: 58,
    dmg: 75,
    siegeDmg: 110,
    speed: 2.1,
    cooldown: 0.5,
    scale: 0.88,
    color: 0xea580c,
    suicide: true,
  },
  golem: {
    id: 'golem',
    label: '巨岩魔像',
    maxHp: 460,
    dmg: 44,
    siegeDmg: 82,
    speed: 0.72,
    cooldown: 1.75,
    scale: 1.9,
    color: 0x64748b,
    splashRadius: 1.55,
    isBoss: true,
  },
  dragon: {
    id: 'dragon',
    label: '熔岩巨龍',
    maxHp: 620,
    dmg: 54,
    siegeDmg: 96,
    speed: 0.88,
    cooldown: 1.6,
    scale: 2.08,
    color: 0x991b1b,
    splashRadius: 1.85,
    isBoss: true,
  },
};

export function getStageEnemyCount(stageNumber: number): number {
  const s = Math.max(1, Math.floor(stageNumber));
  if (s === 1) return 12;
  if (s === 2) return 20;
  if (s === 3) return 30;
  if (s === 4) return 42;
  return 42 + (s - 4) * 14;
}

export const ENEMY_CORE_Z = -10;

export function getEnemyCastleLayout(stageNumber: number): {
  blocks: BlockPlacement[];
  coreMaxHp: number;
} {
  const s = Math.max(1, Math.floor(stageNumber));
  if (s < 2) return { blocks: [], coreMaxHp: 0 };

  if (s === 2) {
    return {
      coreMaxHp: 420,
      blocks: [
        { type: 'arch', gx: 0, yBase: 0, gz: -9, rot: 0 },
        { type: 'wall', gx: -1, yBase: 0, gz: -9, rot: 0 },
        { type: 'wall', gx: 1, yBase: 0, gz: -9, rot: 0 },
        { type: 'tower', gx: -2, yBase: 0, gz: -10, rot: 0 },
        { type: 'spire', gx: -2, yBase: 1, gz: -10, rot: 0 },
        { type: 'tower', gx: 2, yBase: 0, gz: -10, rot: 0 },
        { type: 'spire', gx: 2, yBase: 1, gz: -10, rot: 0 },
      ],
    };
  }

  if (s === 3) {
    return {
      coreMaxHp: 560,
      blocks: [
        { type: 'arch', gx: 0, yBase: 0, gz: -9, rot: 0 },
        { type: 'battlement', gx: 0, yBase: 1, gz: -9, rot: 0 },
        { type: 'wall', gx: -1, yBase: 0, gz: -9, rot: 0 },
        { type: 'wall', gx: 1, yBase: 0, gz: -9, rot: 0 },
        { type: 'tower', gx: -2, yBase: 0, gz: -10, rot: 0 },
        { type: 'spire', gx: -2, yBase: 1, gz: -10, rot: 0 },
        { type: 'tower', gx: 2, yBase: 0, gz: -10, rot: 0 },
        { type: 'spire', gx: 2, yBase: 1, gz: -10, rot: 0 },
        { type: 'wall', gx: -1, yBase: 0, gz: -11, rot: 0 },
        { type: 'wall', gx: 0, yBase: 0, gz: -11, rot: 0 },
        { type: 'wall', gx: 1, yBase: 0, gz: -11, rot: 0 },
      ],
    };
  }

  return {
    coreMaxHp: 700 + (s - 4) * 140,
    blocks: [
      { type: 'arch', gx: 0, yBase: 0, gz: -9, rot: 0 },
      { type: 'stone', gx: 0, yBase: 1, gz: -9, rot: 0 },
      { type: 'flag', gx: 0, yBase: 2, gz: -9, rot: 0 },
      { type: 'wall', gx: -1, yBase: 0, gz: -9, rot: 0 },
      { type: 'battlement', gx: -1, yBase: 1, gz: -9, rot: 0 },
      { type: 'wall', gx: 1, yBase: 0, gz: -9, rot: 0 },
      { type: 'battlement', gx: 1, yBase: 1, gz: -9, rot: 0 },
      { type: 'tower', gx: -2, yBase: 0, gz: -10, rot: 0 },
      { type: 'spire', gx: -2, yBase: 1, gz: -10, rot: 0 },
      { type: 'tower', gx: 2, yBase: 0, gz: -10, rot: 0 },
      { type: 'spire', gx: 2, yBase: 1, gz: -10, rot: 0 },
      { type: 'wall', gx: -1, yBase: 0, gz: -11, rot: 0 },
      { type: 'wall', gx: 0, yBase: 0, gz: -11, rot: 0 },
      { type: 'flag', gx: 0, yBase: 1, gz: -11, rot: 0 },
      { type: 'wall', gx: 1, yBase: 0, gz: -11, rot: 0 },
    ],
  };
}

export const LEVELS: LevelConfig[] = [
  {
    stage: 1,
    timeLimit: 90,
    baseGold: 220,
    defenseDuration: 32,
    waveMix: ['goblin', 'goblin', 'orc', 'goblin', 'orc', 'golem'],
    spawnInterval: 2.3,
    choices: [
      {
        id: 'sentry_gate',
        name: '哨兵門樓',
        palette: 'royal',
        blocks: [
          { type: 'arch', gx: 0, yBase: 0, gz: 1, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: 1, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: -1, yBase: 1, gz: 1, rot: 0 },
          { type: 'battlement', gx: 1, yBase: 1, gz: 1, rot: 0 },
          { type: 'stone', gx: 0, yBase: 1, gz: 1, rot: 0 },
          { type: 'flag', gx: 0, yBase: 2, gz: 1, rot: 0 },
          { type: 'pine', gx: -2, yBase: 0, gz: -1, rot: 0 },
          { type: 'pine', gx: 2, yBase: 0, gz: -1, rot: 0 },
        ],
      },
      {
        id: 'forest_arch',
        name: '林間石門',
        palette: 'emerald',
        blocks: [
          { type: 'arch', gx: 0, yBase: 0, gz: 1, rot: 0 },
          { type: 'stone', gx: -1, yBase: 0, gz: 1, rot: 0 },
          { type: 'stone', gx: 1, yBase: 0, gz: 1, rot: 0 },
          { type: 'spire', gx: -1, yBase: 1, gz: 1, rot: 0 },
          { type: 'spire', gx: 1, yBase: 1, gz: 1, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 1, gz: 1, rot: 0 },
          { type: 'flag', gx: 0, yBase: 1.42, gz: 1, rot: 0 },
          { type: 'pine', gx: -2, yBase: 0, gz: -1, rot: 0 },
          { type: 'pine', gx: 2, yBase: 0, gz: -1, rot: 0 },
        ],
      },
      {
        id: 'desert_outpost',
        name: '沙岩前哨',
        palette: 'sand',
        blocks: [
          { type: 'tower', gx: -1, yBase: 0, gz: 1, rot: 0 },
          { type: 'tower', gx: 1, yBase: 0, gz: 1, rot: 0 },
          { type: 'wall', gx: 0, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 1, gz: 1, rot: 0 },
          { type: 'spire', gx: -1, yBase: 1, gz: 1, rot: 0 },
          { type: 'spire', gx: 1, yBase: 1, gz: 1, rot: 0 },
          { type: 'flag', gx: 0, yBase: 1.42, gz: 1, rot: 0 },
          { type: 'pine', gx: 0, yBase: 0, gz: -2, rot: 0 },
          { type: 'pine', gx: 2, yBase: 0, gz: -1, rot: 0 },
        ],
      },
    ],
  },
  {
    stage: 2,
    timeLimit: 120,
    baseGold: 300,
    defenseDuration: 40,
    waveMix: ['goblin', 'orc', 'bomber', 'goblin', 'golem', 'orc', 'goblin', 'dragon'],
    spawnInterval: 1.9,
    choices: [
      {
        id: 'twin_bastion',
        name: '雙塔城門',
        palette: 'crimson',
        blocks: [
          { type: 'tower', gx: -2, yBase: 0, gz: 1, rot: 0 },
          { type: 'tower', gx: -2, yBase: 1, gz: 1, rot: 0 },
          { type: 'spire', gx: -2, yBase: 2, gz: 1, rot: 0 },
          { type: 'tower', gx: 2, yBase: 0, gz: 1, rot: 0 },
          { type: 'tower', gx: 2, yBase: 1, gz: 1, rot: 0 },
          { type: 'spire', gx: 2, yBase: 2, gz: 1, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: -1, yBase: 1, gz: 1, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: 1, yBase: 1, gz: 1, rot: 0 },
          { type: 'arch', gx: 0, yBase: 0, gz: 1, rot: 0 },
          { type: 'stone', gx: 0, yBase: 1, gz: 1, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 2, gz: 1, rot: 0 },
          { type: 'flag', gx: 0, yBase: 2.42, gz: 1, rot: 0 },
          { type: 'pine', gx: -3, yBase: 0, gz: -1, rot: 0 },
          { type: 'pine', gx: 3, yBase: 0, gz: -1, rot: 0 },
        ],
      },
      {
        id: 'lakeside_watch',
        name: '孤峰瞭望塔',
        palette: 'sand',
        blocks: [
          { type: 'arch', gx: 0, yBase: 0, gz: 1, rot: 0 },
          { type: 'flag', gx: 0, yBase: 1, gz: 1, rot: 0 },
          { type: 'stone', gx: 0, yBase: 0, gz: 0, rot: 0 },
          { type: 'stone', gx: -1, yBase: 0, gz: 0, rot: 0 },
          { type: 'stone', gx: 1, yBase: 0, gz: 0, rot: 0 },
          { type: 'battlement', gx: -1, yBase: 1, gz: 0, rot: 0 },
          { type: 'battlement', gx: 1, yBase: 1, gz: 0, rot: 0 },
          { type: 'tower', gx: 0, yBase: 1, gz: 0, rot: 0 },
          { type: 'tower', gx: 0, yBase: 2, gz: 0, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 3, gz: 0, rot: 0 },
          { type: 'spire', gx: 0, yBase: 3.42, gz: 0, rot: 0 },
          { type: 'pine', gx: -2, yBase: 0, gz: -1, rot: 0 },
          { type: 'pine', gx: 2, yBase: 0, gz: -1, rot: 0 },
        ],
      },
      {
        id: 'bridge_gate',
        name: '雙拱橋堡',
        palette: 'royal',
        blocks: [
          { type: 'arch', gx: -1, yBase: 0, gz: 1, rot: 0 },
          { type: 'arch', gx: 1, yBase: 0, gz: 1, rot: 0 },
          { type: 'stone', gx: 0, yBase: 0, gz: 1, rot: 0 },
          { type: 'stone', gx: -1, yBase: 1, gz: 1, rot: 0 },
          { type: 'stone', gx: 0, yBase: 1, gz: 1, rot: 0 },
          { type: 'stone', gx: 1, yBase: 1, gz: 1, rot: 0 },
          { type: 'battlement', gx: -1, yBase: 2, gz: 1, rot: 0 },
          { type: 'battlement', gx: 1, yBase: 2, gz: 1, rot: 0 },
          { type: 'tower', gx: 0, yBase: 2, gz: 1, rot: 0 },
          { type: 'spire', gx: 0, yBase: 3, gz: 1, rot: 0 },
          { type: 'flag', gx: -1, yBase: 2.42, gz: 1, rot: 0 },
          { type: 'flag', gx: 1, yBase: 2.42, gz: 1, rot: 0 },
          { type: 'pine', gx: -2, yBase: 0, gz: -1, rot: 0 },
          { type: 'pine', gx: 2, yBase: 0, gz: -1, rot: 0 },
        ],
      },
    ],
  },
  {
    stage: 3,
    timeLimit: 150,
    baseGold: 400,
    defenseDuration: 48,
    waveMix: ['goblin', 'orc', 'bomber', 'golem', 'orc', 'goblin', 'dragon', 'bomber'],
    spawnInterval: 1.55,
    choices: [
      {
        id: 'courtyard_fort',
        name: '庭院四角堡',
        palette: 'royal',
        blocks: [
          { type: 'tower', gx: -1, yBase: 0, gz: -1, rot: 0 },
          { type: 'spire', gx: -1, yBase: 1, gz: -1, rot: 0 },
          { type: 'tower', gx: 1, yBase: 0, gz: -1, rot: 0 },
          { type: 'spire', gx: 1, yBase: 1, gz: -1, rot: 0 },
          { type: 'tower', gx: -1, yBase: 0, gz: 1, rot: 0 },
          { type: 'spire', gx: -1, yBase: 1, gz: 1, rot: 0 },
          { type: 'tower', gx: 1, yBase: 0, gz: 1, rot: 0 },
          { type: 'spire', gx: 1, yBase: 1, gz: 1, rot: 0 },
          { type: 'arch', gx: 0, yBase: 0, gz: 1, rot: 0 },
          { type: 'flag', gx: 0, yBase: 1, gz: 1, rot: 0 },
          { type: 'wall', gx: 0, yBase: 0, gz: -1, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 1, gz: -1, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: 0, rot: 1 },
          { type: 'battlement', gx: -1, yBase: 1, gz: 0, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: 0, rot: 1 },
          { type: 'battlement', gx: 1, yBase: 1, gz: 0, rot: 0 },
          { type: 'pine', gx: -2, yBase: 0, gz: 2, rot: 0 },
          { type: 'pine', gx: 2, yBase: 0, gz: 2, rot: 0 },
        ],
      },
      {
        id: 'crimson_citadel',
        name: '緋紅要塞',
        palette: 'crimson',
        blocks: [
          { type: 'arch', gx: 0, yBase: 0, gz: 1, rot: 0 },
          { type: 'stone', gx: 0, yBase: 1, gz: 1, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 2, gz: 1, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: -1, yBase: 1, gz: 1, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: 1, yBase: 1, gz: 1, rot: 0 },
          { type: 'tower', gx: -2, yBase: 0, gz: 1, rot: 0 },
          { type: 'tower', gx: -2, yBase: 1, gz: 1, rot: 0 },
          { type: 'spire', gx: -2, yBase: 2, gz: 1, rot: 0 },
          { type: 'tower', gx: 2, yBase: 0, gz: 1, rot: 0 },
          { type: 'tower', gx: 2, yBase: 1, gz: 1, rot: 0 },
          { type: 'spire', gx: 2, yBase: 2, gz: 1, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: -1, rot: 0 },
          { type: 'wall', gx: 0, yBase: 0, gz: -1, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: -1, rot: 0 },
          { type: 'flag', gx: -1, yBase: 1.42, gz: 1, rot: 0 },
          { type: 'flag', gx: 1, yBase: 1.42, gz: 1, rot: 0 },
        ],
      },
      {
        id: 'emerald_keep',
        name: '翡翠森林堡',
        palette: 'emerald',
        blocks: [
          { type: 'stone', gx: -1, yBase: 0, gz: -1, rot: 0 },
          { type: 'stone', gx: 1, yBase: 0, gz: -1, rot: 0 },
          { type: 'arch', gx: 0, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 1, gz: 1, rot: 0 },
          { type: 'flag', gx: 0, yBase: 1.42, gz: 1, rot: 0 },
          { type: 'tower', gx: -1, yBase: 1, gz: -1, rot: 0 },
          { type: 'spire', gx: -1, yBase: 2, gz: -1, rot: 0 },
          { type: 'tower', gx: 1, yBase: 1, gz: -1, rot: 0 },
          { type: 'spire', gx: 1, yBase: 2, gz: -1, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: -1, yBase: 1, gz: 1, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: 1, yBase: 1, gz: 1, rot: 0 },
          { type: 'wall', gx: 0, yBase: 0, gz: -1, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 1, gz: -1, rot: 0 },
          { type: 'pine', gx: -2, yBase: 0, gz: 2, rot: 0 },
          { type: 'pine', gx: 2, yBase: 0, gz: 2, rot: 0 },
        ],
      },
    ],
  },
  {
    stage: 4,
    timeLimit: 180,
    baseGold: 520,
    defenseDuration: 58,
    waveMix: ['orc', 'goblin', 'bomber', 'golem', 'orc', 'dragon', 'bomber'],
    spawnInterval: 1.25,
    choices: [
      {
        id: 'royal_palace',
        name: '國王主堡（終極守衛）',
        palette: 'royal',
        blocks: [
          ...[-2, 2].flatMap((cx) =>
            [-2, 2].flatMap((cz): BlockPlacement[] => [
              { type: 'tower', gx: cx, yBase: 0, gz: cz, rot: 0 },
              { type: 'tower', gx: cx, yBase: 1, gz: cz, rot: 0 },
              { type: 'spire', gx: cx, yBase: 2, gz: cz, rot: 0 },
            ])
          ),
          { type: 'wall', gx: -1, yBase: 0, gz: 2, rot: 0 },
          { type: 'battlement', gx: -1, yBase: 1, gz: 2, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: 2, rot: 0 },
          { type: 'battlement', gx: 1, yBase: 1, gz: 2, rot: 0 },
          { type: 'arch', gx: 0, yBase: 0, gz: 2, rot: 0 },
          { type: 'stone', gx: 0, yBase: 1, gz: 2, rot: 0 },
          { type: 'flag', gx: 0, yBase: 2, gz: 2, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: -2, rot: 0 },
          { type: 'battlement', gx: -1, yBase: 1, gz: -2, rot: 0 },
          { type: 'wall', gx: 0, yBase: 0, gz: -2, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 1, gz: -2, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: -2, rot: 0 },
          { type: 'battlement', gx: 1, yBase: 1, gz: -2, rot: 0 },
          { type: 'wall', gx: -2, yBase: 0, gz: 0, rot: 1 },
          { type: 'battlement', gx: -2, yBase: 1, gz: 0, rot: 0 },
          { type: 'wall', gx: 2, yBase: 0, gz: 0, rot: 1 },
          { type: 'battlement', gx: 2, yBase: 1, gz: 0, rot: 0 },
          { type: 'pine', gx: -3, yBase: 0, gz: 3, rot: 0 },
          { type: 'pine', gx: 3, yBase: 0, gz: 3, rot: 0 },
        ],
      },
      {
        id: 'sun_citadel',
        name: '黃金聖殿堡（終極守衛）',
        palette: 'sand',
        blocks: [
          ...[-2, 2].flatMap((cx) =>
            [-1, 1].flatMap((cz): BlockPlacement[] => [
              { type: 'tower', gx: cx, yBase: 0, gz: cz, rot: 0 },
              { type: 'tower', gx: cx, yBase: 1, gz: cz, rot: 0 },
              { type: 'spire', gx: cx, yBase: 2, gz: cz, rot: 0 },
            ])
          ),
          { type: 'arch', gx: 0, yBase: 0, gz: 1, rot: 0 },
          { type: 'stone', gx: 0, yBase: 1, gz: 1, rot: 0 },
          { type: 'flag', gx: 0, yBase: 2, gz: 1, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: -1, yBase: 1, gz: 1, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: 1, rot: 0 },
          { type: 'battlement', gx: 1, yBase: 1, gz: 1, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: -1, rot: 0 },
          { type: 'battlement', gx: -1, yBase: 1, gz: -1, rot: 0 },
          { type: 'wall', gx: 0, yBase: 0, gz: -1, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 1, gz: -1, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: -1, rot: 0 },
          { type: 'battlement', gx: 1, yBase: 1, gz: -1, rot: 0 },
          { type: 'pine', gx: -3, yBase: 0, gz: 2, rot: 0 },
          { type: 'pine', gx: 3, yBase: 0, gz: 2, rot: 0 },
        ],
      },
      {
        id: 'crimson_king',
        name: '緋紅霸主堡（終極守衛）',
        palette: 'crimson',
        blocks: [
          ...[-2, 2].flatMap((cx) =>
            [-2, 2].flatMap((cz): BlockPlacement[] => [
              { type: 'tower', gx: cx, yBase: 0, gz: cz, rot: 0 },
              { type: 'battlement', gx: cx, yBase: 1, gz: cz, rot: 0 },
              { type: 'spire', gx: cx, yBase: 1.42, gz: cz, rot: 0 },
            ])
          ),
          { type: 'arch', gx: 0, yBase: 0, gz: 2, rot: 0 },
          { type: 'battlement', gx: 0, yBase: 1, gz: 2, rot: 0 },
          { type: 'flag', gx: 0, yBase: 1.42, gz: 2, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: 2, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: 2, rot: 0 },
          { type: 'wall', gx: -1, yBase: 0, gz: -2, rot: 0 },
          { type: 'wall', gx: 0, yBase: 0, gz: -2, rot: 0 },
          { type: 'wall', gx: 1, yBase: 0, gz: -2, rot: 0 },
          { type: 'wall', gx: -2, yBase: 0, gz: 0, rot: 1 },
          { type: 'wall', gx: 2, yBase: 0, gz: 0, rot: 1 },
          { type: 'flag', gx: -1, yBase: 1, gz: -2, rot: 0 },
          { type: 'flag', gx: 1, yBase: 1, gz: -2, rot: 0 },
          { type: 'pine', gx: -3, yBase: 0, gz: 0, rot: 0 },
          { type: 'pine', gx: 3, yBase: 0, gz: 0, rot: 0 },
        ],
      },
    ],
  },
];
