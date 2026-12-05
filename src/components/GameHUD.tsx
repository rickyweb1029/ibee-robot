import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Hammer,
  Moon,
  Palette,
  Redo2,
  RotateCw,
  ScrollText,
  Shield,
  Sun,
  Swords,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  Zap,
  ZoomIn,
} from 'lucide-react';
import {
  ArmyMode,
  BLOCK_ORDER,
  BLOCK_TYPES,
  BlockTypeId,
  BuildMode,
  GameHUDState,
  PALETTE_ORDER,
  PALETTES,
  PaletteId,
  UNIT_DEFS,
  UNIT_ORDER,
  UnitTypeId,
} from '../game/types';

interface GameHUDProps {
  state: GameHUDState;
  onOpenDraw: () => void;
  onToggleSandbox: () => void;
  onToggleDayNight: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleSound: () => void;
  onClearBoard: () => void;
  onSelectBlock: (type: BlockTypeId) => void;
  onSelectPalette: (palette: PaletteId) => void;
  onSetBuildMode: (mode: BuildMode) => void;
  onRotateBlock: () => void;
  onEnterSandboxDefense: () => void;
  onToggleRefAngle: () => void;
  onZoomRef: () => void;
  onTriggerHint: () => void;
  onSelectUnit: (unit: UnitTypeId) => void;
  onSetArmyMode: (mode: ArmyMode) => void;
  onBackToSandboxBuild: () => void;
  onLaunchAttack: () => void;
  onToggleArmyOrder: () => void;
  onToggleBattleSpeed: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function GameHUD({
  state,
  onOpenDraw,
  onToggleSandbox,
  onToggleDayNight,
  onUndo,
  onRedo,
  onToggleSound,
  onClearBoard,
  onSelectBlock,
  onSelectPalette,
  onSetBuildMode,
  onRotateBlock,
  onEnterSandboxDefense,
  onToggleRefAngle,
  onZoomRef,
  onTriggerHint,
  onSelectUnit,
  onSetArmyMode,
  onBackToSandboxBuild,
  onLaunchAttack,
  onToggleArmyOrder,
  onToggleBattleSpeed,
}: GameHUDProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [refCollapsed, setRefCollapsed] = useState(false);

  // Keyboard shortcut H to toggle Cinema/Zen bottom dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h' && !state.drawModalOpen) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.drawModalOpen]);

  const phaseLabel =
    state.phase === 'build'
      ? state.isSandbox
        ? '自由建城'
        : '階段一 · 限時蓋城堡'
      : state.phase === 'army'
        ? '階段二 · 建置軍隊'
        : '階段三 · 敵軍進攻中';

  const phaseAccent =
    state.phase === 'build'
      ? 'text-[#f5b942]'
      : state.phase === 'army'
        ? 'text-[#7dd3fc]'
        : 'text-[#fca5a5]';

  const timerTone =
    state.timerRunning && state.timeLeft <= 10
      ? 'border-red-500/80 bg-red-950/85 text-red-100'
      : state.timerRunning && state.timeLeft <= 25
        ? 'border-amber-500/70 bg-amber-950/85 text-amber-100'
        : 'border-white/15 bg-white/[0.07] text-[#f4f7fb]';

  const refImgSrc = state.showingBackView
    ? state.blueprintViews.backImg
    : state.blueprintViews.frontImg;

  return (
    <>
      {/* Top HUD Bar */}
      <header className="pointer-events-none fixed inset-x-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Stage, Phase, Timer & Core/Gold Readout */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-xl border border-white/15 bg-[#0e1422]/92 px-3 py-1.5 shadow-xl">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="text-sm font-bold text-[#f4f7fb]">{state.stageName}</span>
            <span className="text-white/25" aria-hidden="true">
              /
            </span>
            <span className={`text-xs font-semibold ${phaseAccent}`}>{phaseLabel}</span>
          </div>

          {(!state.isSandbox || state.phase !== 'build') && (
            <div
              className={`font-mono-tabular flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm font-bold ${timerTone}`}
              aria-label="剩餘時間"
            >
              <span>{state.phase === 'battle' ? '守城' : '限時'}</span>
              <span>{formatTime(state.timeLeft)}</span>
            </div>
          )}

          {(state.phase === 'army' || state.phase === 'battle') && (
            <div className="font-mono-tabular flex items-center gap-3 border-l border-white/15 pl-2.5 text-xs font-bold">
              <span className="text-[#f5b942]">軍費 {state.gold}G</span>
              <span className="text-sky-300">我方光塔 {state.coreHpPct}%</span>
              {state.hasEnemyCastle && (
                <span className="text-red-400">敵方光塔 {state.enemyCoreHpPct}%</span>
              )}
            </div>
          )}
        </div>

        {/* Right: Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0e1422]/92 p-1.5 shadow-xl">
          <button
            type="button"
            onClick={onOpenDraw}
            disabled={state.phase === 'battle'}
            title="抽取或更換本關參考圖"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/[0.08] px-2.5 text-xs font-semibold text-[#f4f7fb] transition-colors hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            <ScrollText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">參考圖</span>
          </button>

          <button
            type="button"
            onClick={onToggleSandbox}
            disabled={state.phase === 'battle'}
            title="切換自由建城與守城測試模式"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap ${
              state.isSandbox
                ? 'bg-[#f5b942] text-[#1a1102]'
                : 'bg-white/[0.08] text-[#f4f7fb] hover:bg-white/15'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">自由模式</span>
          </button>

          <button
            type="button"
            onClick={onToggleDayNight}
            title="切換日夜光影"
            aria-label="切換日夜光影"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              state.isNight
                ? 'bg-[#f5b942] text-[#1a1102]'
                : 'bg-white/[0.08] text-[#f4f7fb] hover:bg-white/15'
            }`}
          >
            {state.isNight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {state.phase === 'build' && (
            <>
              <button
                type="button"
                onClick={onUndo}
                disabled={!state.canUndo}
                title="撤銷 (Ctrl+Z)"
                aria-label="撤銷"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.08] text-[#f4f7fb] transition-colors hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!state.canRedo}
                title="重做 (Ctrl+Y)"
                aria-label="重做"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.08] text-[#f4f7fb] transition-colors hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Redo2 className="h-4 w-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            title="音效開關"
            aria-label="音效開關"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              state.soundEnabled
                ? 'bg-white/15 text-[#f5b942]'
                : 'bg-white/[0.06] text-[#9fb0cc] hover:bg-white/15'
            }`}
          >
            {state.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {state.phase === 'build' && (
            <button
              type="button"
              onClick={onClearBoard}
              disabled={state.blockCount === 0}
              title="清空場地"
              aria-label="清空場地"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.08] text-[#f4f7fb] transition-colors hover:bg-red-500/25 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Collapsible Blueprint Reference Drawer (Build Phase Challenge Only) */}
      {state.phase === 'build' && !state.isSandbox && !state.drawModalOpen && (
        <aside className="fixed right-3 top-16 z-20 flex w-[184px] flex-col gap-2 rounded-xl border border-white/15 bg-[#0e1422]/92 p-2.5 shadow-xl sm:w-[238px]">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setRefCollapsed((v) => !v)}
              className="flex min-w-0 flex-1 items-center justify-between text-left text-xs font-bold text-[#f4f7fb]"
            >
              <span className="truncate">{state.blueprintName || '任務參考圖'}</span>
              <span className="font-mono-tabular ml-2 shrink-0 text-[#f5b942]">
                {state.matchCount}/{state.targetCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setRefCollapsed((v) => !v)}
              aria-label={refCollapsed ? '展開參考圖' : '收合參考圖'}
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/[0.08] text-[#9fb0cc] hover:text-white"
            >
              {refCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
          </div>

          {!refCollapsed && (
            <>
              <div
                onClick={onZoomRef}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onZoomRef();
                }}
                title="點擊放大參考圖"
                className="group relative aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-lg border border-white/15 bg-[#141e33]"
              >
                {refImgSrc ? (
                  <img
                    src={refImgSrc}
                    alt={`${state.blueprintName} 參考圖`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-[#9fb0cc]">
                    參考圖
                  </div>
                )}
                <div className="absolute bottom-1.5 right-1.5 flex gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleRefAngle();
                    }}
                    className="rounded-md border border-white/20 bg-[#0e1422]/90 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-[#f5b942] hover:text-[#1a1102]"
                  >
                    換角度
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onZoomRef();
                    }}
                    aria-label="放大參考圖"
                    className="inline-flex items-center justify-center rounded-md border border-white/20 bg-[#0e1422]/90 px-1.5 py-0.5 text-white hover:bg-[#f5b942] hover:text-[#1a1102]"
                  >
                    <ZoomIn className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="font-mono-tabular text-[#f4f7fb]">
                    吻合度 {state.progressPct}%
                  </span>
                  {state.extraCount > 0 && (
                    <span className="font-mono-tabular text-red-300">
                      錯位／多餘 {state.extraCount}
                    </span>
                  )}
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2ec4b6] to-[#f5b942] transition-[width] duration-200"
                    style={{ width: `${state.progressPct}%` }}
                  />
                </div>
              </div>

              <div className="no-scrollbar flex max-h-[76px] flex-wrap gap-1 overflow-y-auto">
                {state.checklist.map((item) => {
                  const isDone = item.have === item.need;
                  const isOver = item.have > item.need;
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => onSelectBlock(item.type)}
                      className={`font-mono-tabular inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold transition-colors ${
                        isDone
                          ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                          : isOver
                            ? 'border-red-400/50 bg-red-500/20 text-red-200'
                            : 'border-white/10 bg-white/[0.06] text-[#f4f7fb] hover:border-[#f5b942]'
                      }`}
                    >
                      <span>{item.icon}</span>
                      <span>
                        {item.label} {item.have}/{item.need}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onTriggerHint}
                disabled={state.hintsLeft <= 0}
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>藍圖透視 3 秒（剩 {state.hintsLeft} 次）</span>
              </button>
            </>
          )}
        </aside>
      )}

      {/* Toast Notification */}
      {state.toastMessage && (
        <div
          role="status"
          className="pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-xl border border-[#f5b942]/70 bg-[#0e1422]/95 px-4 py-2 text-xs font-semibold text-[#f4f7fb] shadow-2xl sm:text-sm whitespace-nowrap"
        >
          {state.toastMessage}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <footer className="pointer-events-none fixed bottom-3 left-1/2 z-20 flex w-full max-w-[min(920px,calc(100vw-20px))] -translate-x-1/2 flex-col items-center gap-2">
        {/* Collapse / Expand Toggle Handle */}
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0e1422]/90 px-3 py-1 text-[11px] font-semibold text-[#9fb0cc] transition-colors hover:text-[#f4f7fb]"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>展開操作列 (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>收合操作列 (H)</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <>
            {/* PHASE 1: BUILD DOCK */}
            {state.phase === 'build' && (
              <div className="flex w-full flex-col items-center gap-2">
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0e1422]/92 px-2.5 py-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={() => onSetBuildMode('build')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap ${
                      state.buildMode === 'build'
                        ? 'bg-[#2ec4b6] text-[#05211e]'
                        : 'text-[#9fb0cc] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>建造 (B)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetBuildMode('erase')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap ${
                      state.buildMode === 'erase'
                        ? 'bg-red-500 text-white'
                        : 'text-[#9fb0cc] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Hammer className="h-3.5 w-3.5" />
                    <span>拆除 (E)</span>
                  </button>

                  <div className="mx-1 h-4 w-px bg-white/15" />

                  <button
                    type="button"
                    onClick={onRotateBlock}
                    title="旋轉積木 (R)"
                    className="font-mono-tabular inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/[0.08] px-3 text-xs font-semibold text-[#f4f7fb] transition-colors hover:bg-white/15 whitespace-nowrap"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>{state.rotationSteps * 90}°</span>
                  </button>

                  {state.isSandbox && (
                    <>
                      <div className="mx-1 h-4 w-px bg-white/15" />
                      <div className="flex items-center gap-1.5" aria-label="城堡色系">
                        {PALETTE_ORDER.map((pid) => {
                          const pal = PALETTES[pid];
                          const active = state.selectedPalette === pid;
                          return (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => onSelectPalette(pid)}
                              title={pal.label}
                              aria-label={pal.label}
                              className={`h-6 w-6 rounded-full border-2 transition-transform ${
                                active ? 'scale-110 border-[#f5b942]' : 'border-white/25 hover:scale-105'
                              }`}
                              style={{ backgroundColor: pal.swatch }}
                            />
                          );
                        })}
                      </div>
                      <div className="mx-1 h-4 w-px bg-white/15" />
                      <button
                        type="button"
                        onClick={onEnterSandboxDefense}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#38bdf8] px-3.5 text-xs font-extrabold text-[#041d2b] transition-colors hover:bg-[#5ccbfa] whitespace-nowrap"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        <span>建置軍隊守城</span>
                      </button>
                    </>
                  )}
                </div>

                <div className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/15 bg-[#0e1422]/92 p-2 shadow-2xl">
                  {BLOCK_ORDER.map((type) => {
                    const def = BLOCK_TYPES[type];
                    const selected = state.selectedType === type && state.buildMode === 'build';
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => onSelectBlock(type)}
                        className={`flex h-[60px] w-[60px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl border text-center transition-colors sm:h-[64px] sm:w-[66px] ${
                          selected
                            ? 'border-[#f5b942] bg-[#f5b942]/20 text-[#f4f7fb]'
                            : 'border-transparent bg-white/[0.06] text-[#cbd5e1] hover:bg-white/12'
                        }`}
                      >
                        <span className="text-xl leading-none" aria-hidden="true">
                          {def.icon}
                        </span>
                        <span className="text-[11px] font-semibold">{def.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* PHASE 2: ARMY DEPLOYMENT DOCK */}
            {state.phase === 'army' && (
              <div className="flex w-full flex-col items-center gap-2">
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0e1422]/92 px-3 py-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={() => onSetArmyMode('deploy')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap ${
                      state.armyMode === 'deploy'
                        ? 'bg-[#38bdf8] text-[#041d2b]'
                        : 'text-[#9fb0cc] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>部署兵種</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetArmyMode('refund')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap ${
                      state.armyMode === 'refund'
                        ? 'bg-red-500 text-white'
                        : 'text-[#9fb0cc] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>撤回退費</span>
                  </button>

                  <div className="h-4 w-px bg-white/15" />

                  <span className="font-mono-tabular text-xs font-bold text-[#f5b942]">
                    已駐軍 {state.armyCount} 名
                  </span>

                  <span className="text-white/20" aria-hidden="true">
                    ·
                  </span>

                  <span className="font-mono-tabular text-xs font-bold text-red-300">
                    本關敵軍 {state.totalEnemies} 名
                  </span>

                  <span className="hidden text-xs text-[#9fb0cc] lg:inline">
                    {state.hasEnemyCastle
                      ? '· 雙城攻防：打爆敵方光塔、拆光敵城或全殲敵軍任一即勝'
                      : '· 敗北條件：光塔歸零、城堡拆光或軍隊全滅'}
                  </span>

                  {state.isSandbox && (
                    <button
                      type="button"
                      onClick={onBackToSandboxBuild}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-white/[0.08] px-2.5 text-xs font-semibold text-[#f4f7fb] hover:bg-white/15 whitespace-nowrap"
                    >
                      <span>返回改建城堡</span>
                    </button>
                  )}
                </div>

                <div className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/15 bg-[#0e1422]/92 p-2 shadow-2xl">
                  {UNIT_ORDER.map((uid) => {
                    const def = UNIT_DEFS[uid];
                    const selected = state.selectedUnitType === uid && state.armyMode === 'deploy';
                    const unaffordable = state.gold < def.cost;
                    return (
                      <button
                        key={uid}
                        type="button"
                        disabled={unaffordable}
                        onClick={() => onSelectUnit(uid)}
                        className={`flex h-[68px] min-w-[90px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          selected
                            ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-[#f4f7fb]'
                            : 'border-transparent bg-white/[0.06] text-[#f4f7fb] hover:bg-white/12'
                        }`}
                      >
                        <div className="flex items-center gap-1 text-xs font-bold whitespace-nowrap">
                          <span aria-hidden="true">{def.icon}</span>
                          <span>{def.shortLabel}</span>
                        </div>
                        <div className="font-mono-tabular text-xs font-extrabold text-[#f5b942]">
                          {def.cost}G
                        </div>
                        <div className="text-[10px] text-[#9fb0cc] whitespace-nowrap">{def.desc}</div>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={onLaunchAttack}
                    className="inline-flex h-[58px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-br from-red-500 to-red-700 px-4 text-sm font-extrabold text-white shadow-lg transition-transform hover:scale-[1.02] hover:brightness-110 whitespace-nowrap"
                  >
                    <Swords className="h-4 w-4" />
                    <span>進攻！開始守城</span>
                  </button>
                </div>
              </div>
            )}

            {/* PHASE 3: ACTIVE BATTLE DOCK */}
            {state.phase === 'battle' && (
              <div className="pointer-events-auto flex flex-col items-center gap-2 rounded-2xl border border-red-500/45 bg-[#0e1422]/94 px-4 py-2.5 shadow-2xl">
                <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5">
                  <div className="font-mono-tabular flex items-center gap-1.5 text-xs font-bold text-[#f4f7fb] sm:text-sm">
                    <span className="text-sky-300">我方</span>
                    <span className="text-[#9fb0cc]">光塔</span>
                    <span className={state.coreHpPct <= 30 ? 'text-red-400' : 'text-sky-300'}>
                      {state.coreHpPct}%
                    </span>
                    <span className="text-white/20">·</span>
                    <span className="text-[#9fb0cc]">城堡</span>
                    <span className={state.blockCount <= 2 ? 'text-red-400' : 'text-emerald-300'}>
                      {state.blockCount}塊
                    </span>
                    <span className="text-white/20">·</span>
                    <span className="text-[#9fb0cc]">軍隊</span>
                    <span className={state.armyCount <= 1 ? 'text-red-400' : 'text-[#7dd3fc]'}>
                      {state.armyCount}名
                    </span>
                  </div>

                  {state.hasEnemyCastle && (
                    <>
                      <div className="hidden h-4 w-px bg-white/15 sm:block" />
                      <div className="font-mono-tabular flex items-center gap-1.5 text-xs font-bold text-[#f4f7fb] sm:text-sm">
                        <span className="text-red-400">敵方</span>
                        <span className="text-[#9fb0cc]">光塔</span>
                        <span className="text-red-300">{state.enemyCoreHpPct}%</span>
                        <span className="text-white/20">·</span>
                        <span className="text-[#9fb0cc]">城堡</span>
                        <span className="text-orange-300">{state.enemyBlockCount}塊</span>
                      </div>
                    </>
                  )}

                  <div className="hidden h-4 w-px bg-white/15 sm:block" />

                  <div className="font-mono-tabular flex items-center gap-1.5 text-xs font-bold text-[#f4f7fb] sm:text-sm">
                    <span className="text-[#9fb0cc]">殲滅</span>
                    <span className="text-[#f5b942]">
                      {state.kills}/{state.totalEnemies}
                    </span>
                    <span className="text-white/20">·</span>
                    <span className="text-[#9fb0cc]">得分</span>
                    <span className="text-[#f5b942]">{state.roundScore.toLocaleString()}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {state.hasEnemyCastle && (
                    <button
                      type="button"
                      onClick={onToggleArmyOrder}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                        state.armyOrder === 'attack'
                          ? 'bg-gradient-to-r from-red-500 to-orange-500 text-white shadow-md hover:brightness-110'
                          : 'border border-sky-400/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                      }`}
                    >
                      {state.armyOrder === 'attack' ? (
                        <>
                          <Swords className="h-3.5 w-3.5" />
                          <span>全軍進攻中（點擊改為回防）</span>
                        </>
                      ) : (
                        <>
                          <Shield className="h-3.5 w-3.5" />
                          <span>固守城堡中（點擊全軍進攻）</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onToggleBattleSpeed}
                    className="font-mono-tabular inline-flex h-8 items-center gap-1 rounded-lg border border-[#f5b942]/45 bg-[#f5b942]/15 px-3 text-xs font-extrabold text-[#f5b942] transition-colors hover:bg-[#f5b942]/25 whitespace-nowrap"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>{state.battleSpeed}x 倍速</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </footer>
    </>
  );
}
