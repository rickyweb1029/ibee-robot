import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import {
  BuiltTransitionModal,
  DrawCardModal,
  ResultModal,
  ZoomBlueprintModal,
} from './components/GameModals';
import { CastleDefenseEngine } from './game/CastleDefenseEngine';
import { GameHUDState, LEVELS } from './game/types';

const INITIAL_HUD_STATE: GameHUDState = {
  phase: 'build',
  isSandbox: false,
  stageNumber: 1,
  currentStageIdx: 0,
  totalStages: LEVELS.length,
  stageName: '第 1 關',
  blueprintName: '',
  blueprintViews: { frontImg: '', backImg: '' },
  showingBackView: false,

  timerRunning: false,
  timeLeft: 90,
  hintsLeft: 2,

  selectedType: 'stone',
  selectedPalette: 'royal',
  buildMode: 'build',
  rotationSteps: 0,
  canUndo: false,
  canRedo: false,
  blockCount: 0,

  matchCount: 0,
  targetCount: 0,
  extraCount: 0,
  progressPct: 0,
  checklist: [],

  gold: 300,
  maxGold: 300,
  coreHpPct: 100,
  selectedUnitType: 'archer',
  armyMode: 'deploy',
  armyOrder: 'attack',
  armyCount: 0,

  hasEnemyCastle: false,
  enemyCoreHpPct: 100,
  enemyBlockCount: 0,
  enemyCastleIntegrityPct: 100,

  kills: 0,
  enemiesAlive: 0,
  totalEnemies: 12,
  spawnedEnemies: 0,
  castleIntegrityPct: 100,
  roundScore: 0,
  battleSpeed: 1,

  isNight: false,
  soundEnabled: true,
  webglError: null,

  drawModalOpen: false,
  drawChoices: [],
  builtModal: null,
  resultModal: null,
  toastMessage: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CastleDefenseEngine | null>(null);
  const [hudState, setHudState] = useState<GameHUDState>(INITIAL_HUD_STATE);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new CastleDefenseEngine(mountEl, (nextState) => {
      setHudState(nextState);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const zoomImg = hudState.showingBackView
    ? hudState.blueprintViews.backImg
    : hudState.blueprintViews.frontImg;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0b1120]">
      {/* Dedicated Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 h-full w-full"
        aria-label="3D 城堡攻防戰場景"
      />

      {/* Graceful WebGL Fallback if Context Fails */}
      {hudState.webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1120] p-6">
          <div className="max-w-md rounded-2xl border border-white/15 bg-[#121a2d] p-6 text-center">
            <h1 className="text-xl font-extrabold text-[#f4f7fb]">城堡攻防戰</h1>
            <p className="mt-3 text-sm leading-relaxed text-[#9fb0cc]">{hudState.webglError}</p>
          </div>
        </div>
      )}

      {/* Interactive Semantic DOM HUD */}
      {!hudState.webglError && (
        <>
          <GameHUD
            state={hudState}
            onOpenDraw={() => engineRef.current?.openCardDrawModal(hudState.stageNumber)}
            onToggleSandbox={() => engineRef.current?.toggleSandboxMode()}
            onToggleDayNight={() => engineRef.current?.toggleDayNight()}
            onUndo={() => engineRef.current?.undo()}
            onRedo={() => engineRef.current?.redo()}
            onToggleSound={() => engineRef.current?.toggleSound()}
            onClearBoard={() => engineRef.current?.clearBoard()}
            onSelectBlock={(type) => engineRef.current?.selectBlockType(type)}
            onSelectPalette={(pal) => engineRef.current?.selectPalette(pal)}
            onSetBuildMode={(mode) => engineRef.current?.setBuildMode(mode)}
            onRotateBlock={() => engineRef.current?.rotateBlock()}
            onEnterSandboxDefense={() => engineRef.current?.enterSandboxDefense()}
            onToggleRefAngle={() => engineRef.current?.toggleRefAngle()}
            onZoomRef={() => setZoomOpen(true)}
            onTriggerHint={() => engineRef.current?.triggerGhostHint()}
            onSelectUnit={(unit) => engineRef.current?.selectUnitType(unit)}
            onSetArmyMode={(mode) => engineRef.current?.setArmyMode(mode)}
            onBackToSandboxBuild={() => engineRef.current?.backToSandboxBuild()}
            onLaunchAttack={() => engineRef.current?.launchEnemyAttack()}
            onToggleArmyOrder={() => engineRef.current?.toggleArmyOrder()}
            onToggleBattleSpeed={() => engineRef.current?.toggleBattleSpeed()}
          />

          <DrawCardModal
            open={hudState.drawModalOpen}
            stageNumber={hudState.stageNumber}
            stageIdx={hudState.currentStageIdx}
            totalEnemies={hudState.totalEnemies}
            choices={hudState.drawChoices}
            showingBackView={hudState.showingBackView}
            blueprintViews={hudState.blueprintViews}
            onPickCard={(bp) =>
              engineRef.current?.pickBlueprintCard(bp) ?? { frontImg: '', backImg: '' }
            }
            onToggleAngle={() => engineRef.current?.toggleRefAngle()}
            onStartMission={() => engineRef.current?.startChallengeMission()}
          />

          <ZoomBlueprintModal
            open={zoomOpen}
            title={hudState.blueprintName || '任務參考圖'}
            imgSrc={zoomImg}
            showingBackView={hudState.showingBackView}
            onToggleAngle={() => engineRef.current?.toggleRefAngle()}
            onClose={() => setZoomOpen(false)}
          />

          <BuiltTransitionModal
            data={hudState.builtModal}
            onEnterArmy={() => engineRef.current?.enterArmyPhase(false)}
          />

          <ResultModal
            data={hudState.resultModal}
            onRedeploy={() => engineRef.current?.redeployPreviousArmy()}
            onRetry={() => engineRef.current?.retryStage()}
            onNextStage={() => engineRef.current?.nextStage()}
          />
        </>
      )}
    </div>
  );
}
