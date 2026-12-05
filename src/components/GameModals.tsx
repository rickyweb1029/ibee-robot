import { useEffect, useState } from 'react';
import {
  BlueprintChoice,
  BlueprintViews,
  BuiltModalData,
  LEVELS,
  ResultModalData,
} from '../game/types';

interface DrawCardModalProps {
  open: boolean;
  stageNumber: number;
  stageIdx: number;
  totalEnemies: number;
  choices: BlueprintChoice[];
  showingBackView: boolean;
  blueprintViews: BlueprintViews;
  onPickCard: (bp: BlueprintChoice) => BlueprintViews;
  onToggleAngle: () => void;
  onStartMission: () => void;
}

export function DrawCardModal({
  open,
  stageNumber,
  stageIdx,
  totalEnemies,
  choices,
  showingBackView,
  blueprintViews,
  onPickCard,
  onToggleAngle,
  onStartMission,
}: DrawCardModalProps) {
  const [flippedIdx, setFlippedIdx] = useState<number | null>(null);
  const [pickedBp, setPickedBp] = useState<BlueprintChoice | null>(null);
  const [cardBackImg, setCardBackImg] = useState<string>('');
  const [showRevealed, setShowRevealed] = useState(false);

  useEffect(() => {
    if (open) {
      setFlippedIdx(null);
      setPickedBp(null);
      setCardBackImg('');
      setShowRevealed(false);
    }
  }, [open, stageNumber, stageIdx, choices]);

  if (!open) return null;

  const stageObj = LEVELS[stageIdx] ?? LEVELS[0];
  const revealedImg = showingBackView ? blueprintViews.backImg : blueprintViews.frontImg;

  const handleCardClick = (bp: BlueprintChoice, idx: number) => {
    if (flippedIdx !== null) return;
    setFlippedIdx(idx);
    setPickedBp(bp);
    const views = onPickCard(bp);
    setCardBackImg(views.frontImg);
    window.setTimeout(() => {
      setShowRevealed(true);
    }, 580);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a14]/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="draw-modal-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-[560px] flex-col items-center gap-4 overflow-y-auto rounded-2xl border border-white/15 bg-[#121a2d] p-6 text-center shadow-2xl">
        <div className="font-mono-tabular text-xs font-semibold tracking-wide text-[#f5b942]">
          第 {stageNumber} 關 · 本關敵軍 {totalEnemies} 名（逐關遞增）
        </div>
        <h1 id="draw-modal-title" className="text-2xl font-extrabold text-[#f4f7fb] text-balance">
          請抽取本關任務參考圖
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-[#9fb0cc]">
          限時 <strong className="font-mono-tabular text-[#f4f7fb]">{stageObj.timeLimit} 秒</strong>{' '}
          依參考圖蓋好城堡，接著建置軍隊迎戰{' '}
          <strong className="font-mono-tabular text-red-300">{totalEnemies} 名</strong>{' '}
          敵軍。
          {stageNumber >= 2
            ? '本關敵軍設有城堡與生命光塔，我軍可發動進攻，擊破敵方光塔、拆光敵城或全殲敵軍任一即勝！'
            : '守住生命光塔、城堡與軍隊即可過關！'}
        </p>

        {!showRevealed ? (
          <div className="my-1 grid w-full grid-cols-3 gap-3">
            {choices.map((bp, idx) => {
              const isFlipped = flippedIdx === idx;
              return (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => handleCardClick(bp, idx)}
                  disabled={flippedIdx !== null && !isFlipped}
                  className="card-perspective h-[156px] w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5b942] disabled:cursor-default disabled:opacity-55 sm:h-[170px]"
                >
                  <div className={`card-inner-3d ${isFlipped ? 'is-flipped' : ''}`}>
                    <div className="card-face-3d flex flex-col items-center justify-center rounded-xl border border-[#f5b942]/45 bg-gradient-to-br from-[#1d2a48] to-[#111829] p-3 transition-colors hover:border-[#f5b942]">
                      <span className="mb-1.5 text-3xl" aria-hidden="true">
                        📜
                      </span>
                      <span className="text-xs font-bold text-[#f5b942]">神秘藍圖 #{idx + 1}</span>
                      <span className="mt-1 text-[11px] text-[#9fb0cc]">點擊抽取</span>
                    </div>
                    <div className="card-face-3d card-face-back-3d flex flex-col items-center justify-between overflow-hidden rounded-xl border border-[#f5b942] bg-[#162038] p-2">
                      {cardBackImg ? (
                        <img
                          src={cardBackImg}
                          alt={bp.name}
                          referrerPolicy="no-referrer"
                          className="h-[104px] w-full rounded-lg object-cover sm:h-[118px]"
                        />
                      ) : (
                        <div className="flex h-[104px] w-full items-center justify-center rounded-lg bg-[#0d1424] text-xs text-[#9fb0cc]">
                          繪製藍圖中
                        </div>
                      )}
                      <span className="truncate text-xs font-bold text-[#f4f7fb]">{bp.name}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          pickedBp && (
            <div className="flex w-full flex-col items-center gap-3.5">
              <div className="w-full max-w-[340px] overflow-hidden rounded-xl border-2 border-[#f5b942] bg-[#0e1526] aspect-[4/3]">
                {revealedImg ? (
                  <img
                    src={revealedImg}
                    alt={`${pickedBp.name} 參考圖`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sm text-[#9fb0cc]">
                    {pickedBp.name}
                  </div>
                )}
              </div>
              <div className="text-lg font-extrabold text-[#f4f7fb]">{pickedBp.name}</div>
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#9fb0cc]">
                <span className="font-mono-tabular">積木數 {pickedBp.blocks.length} 塊</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">建造限時 {stageObj.timeLimit} 秒</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-red-300">來襲敵軍 {totalEnemies} 名</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onToggleAngle}
                  className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-semibold text-[#f4f7fb] transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
                >
                  {showingBackView ? '查看正面角度' : '查看背面角度'}
                </button>
                <button
                  type="button"
                  onClick={onStartMission}
                  className="rounded-xl bg-[#f5b942] px-6 py-2.5 text-sm font-extrabold text-[#1a1102] transition-transform hover:-translate-y-0.5 hover:bg-[#f7c55f] whitespace-nowrap shrink-0"
                >
                  開始限時蓋城堡
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}

interface ZoomBlueprintModalProps {
  open: boolean;
  title: string;
  imgSrc: string;
  showingBackView: boolean;
  onToggleAngle: () => void;
  onClose: () => void;
}

export function ZoomBlueprintModal({
  open,
  title,
  imgSrc,
  showingBackView,
  onToggleAngle,
  onClose,
}: ZoomBlueprintModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a14]/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zoom-modal-title"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-[480px] flex-col items-center gap-4 rounded-2xl border border-white/15 bg-[#121a2d] p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="zoom-modal-title" className="text-xl font-extrabold text-[#f4f7fb]">
          {title}（{showingBackView ? '背面視角' : '正面視角'}）
        </h2>
        <div className="w-full overflow-hidden rounded-xl border-2 border-[#f5b942] bg-[#0e1526] aspect-[4/3]">
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={`${title} 放大參考圖`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-[#9fb0cc]">
              參考圖載入中
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleAngle}
            className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-semibold text-[#f4f7fb] transition-colors hover:bg-white/15 whitespace-nowrap"
          >
            切換正／背面
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#f5b942] px-6 py-2.5 text-sm font-extrabold text-[#1a1102] transition-colors hover:bg-[#f7c55f] whitespace-nowrap"
          >
            繼續組裝
          </button>
        </div>
      </div>
    </div>
  );
}

interface BuiltTransitionModalProps {
  data: BuiltModalData | null;
  onEnterArmy: () => void;
}

export function BuiltTransitionModal({ data, onEnterArmy }: BuiltTransitionModalProps) {
  if (!data) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a14]/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="built-modal-title"
    >
      <div className="flex w-full max-w-[440px] flex-col items-center gap-4 rounded-2xl border border-white/15 bg-[#121a2d] p-6 text-center shadow-2xl">
        <div className="text-4xl" aria-hidden="true">
          🏰
        </div>
        <h2 id="built-modal-title" className="text-2xl font-extrabold text-[#f4f7fb]">
          城堡組裝完成！
        </h2>
        <p className="text-sm leading-relaxed text-[#9fb0cc]">
          敵軍斥候正在逼近！你獲得了基礎軍費與剩餘時間加速獎勵，現在請點擊城堡高塔或地面部署你的防守軍隊。
        </p>
        <div className="grid w-full grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/[0.06] p-3">
            <div className="font-mono-tabular text-xl font-extrabold text-[#f5b942]">
              +{data.bonusGold}G
            </div>
            <div className="mt-1 text-xs text-[#9fb0cc]">剩餘時間軍費獎勵</div>
          </div>
          <div className="rounded-xl bg-white/[0.06] p-3">
            <div className="font-mono-tabular text-xl font-extrabold text-[#38bdf8]">
              {data.totalGold}G
            </div>
            <div className="mt-1 text-xs text-[#9fb0cc]">總可用軍費</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onEnterArmy}
          className="mt-1 rounded-xl bg-[#f5b942] px-6 py-3 text-sm font-extrabold text-[#1a1102] transition-transform hover:-translate-y-0.5 hover:bg-[#f7c55f] whitespace-nowrap"
        >
          開始建置軍隊
        </button>
      </div>
    </div>
  );
}

interface ResultModalProps {
  data: ResultModalData | null;
  onRedeploy: () => void;
  onRetry: () => void;
  onNextStage: () => void;
}

export function ResultModal({ data, onRedeploy, onRetry, onNextStage }: ResultModalProps) {
  if (!data) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a14]/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-modal-title"
    >
      <div className="flex w-full max-w-[480px] flex-col items-center gap-4 rounded-2xl border border-white/15 bg-[#121a2d] p-6 text-center shadow-2xl">
        <div className="text-4xl tracking-widest" aria-hidden="true">
          {data.stars}
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <h2 id="result-modal-title" className="text-2xl font-extrabold text-[#f4f7fb] text-balance">
            {data.title}
          </h2>
          {data.defeatReason && (
            <p className="text-xs font-bold text-red-300">{data.defeatReason}</p>
          )}
          {data.victoryReason && (
            <p className="text-xs font-bold text-emerald-300">{data.victoryReason}</p>
          )}
        </div>
        <p className="text-sm leading-relaxed text-[#9fb0cc]">{data.subtitle}</p>

        {/* Round Score Summary */}
        <div
          className={`w-full rounded-xl border px-4 py-3 ${
            data.kind === 'victory'
              ? 'border-[#f5b942]/40 bg-[#f5b942]/10'
              : 'border-white/12 bg-white/[0.05]'
          }`}
        >
          <div className="text-[11px] font-semibold tracking-wide text-[#9fb0cc]">本局計分</div>
          <div className="font-mono-tabular mt-0.5 text-3xl font-black text-[#f5b942]">
            {data.score.toLocaleString()}
            <span className="ml-1 text-sm font-bold text-[#f4f7fb]">分</span>
          </div>
          {data.scoreBreakdown && (
            <div className="font-mono-tabular mt-1.5 text-[11px] leading-relaxed text-[#cbd5e1]">
              {data.scoreBreakdown}
            </div>
          )}
        </div>

        <div className="grid w-full grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-white/[0.06] p-3">
            <div className="font-mono-tabular text-base font-extrabold text-[#f5b942] sm:text-lg">
              {data.stat1Val}
            </div>
            <div className="mt-1 text-[11px] text-[#9fb0cc]">{data.stat1Lbl}</div>
          </div>
          <div className="rounded-xl bg-white/[0.06] p-3">
            <div className="font-mono-tabular text-base font-extrabold text-[#f5b942] sm:text-lg">
              {data.stat2Val}
            </div>
            <div className="mt-1 text-[11px] text-[#9fb0cc]">{data.stat2Lbl}</div>
          </div>
          <div className="rounded-xl bg-white/[0.06] p-3">
            <div className="font-mono-tabular text-base font-extrabold text-[#f5b942] sm:text-lg">
              {data.stat3Val}
            </div>
            <div className="mt-1 text-[11px] text-[#9fb0cc]">{data.stat3Lbl}</div>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
          {data.canRedeploy && (
            <button
              type="button"
              onClick={onRedeploy}
              className="rounded-xl bg-[#38bdf8] px-5 py-2.5 text-sm font-extrabold text-[#041d2b] transition-colors hover:bg-[#5ccbfa] whitespace-nowrap"
            >
              重新佈陣軍隊
            </button>
          )}
          <button
            type="button"
            onClick={onRetry}
            className="rounded-xl border border-white/15 bg-white/10 px-5 py-2.5 text-sm font-semibold text-[#f4f7fb] transition-colors hover:bg-white/15 whitespace-nowrap"
          >
            重玩本關
          </button>
          {data.canNextStage && (
            <button
              type="button"
              onClick={onNextStage}
              className="rounded-xl bg-[#f5b942] px-6 py-2.5 text-sm font-extrabold text-[#1a1102] transition-colors hover:bg-[#f7c55f] whitespace-nowrap"
            >
              {data.nextStageLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
