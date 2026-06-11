import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import type { ReplayRecord, ReplaySnapshot, PlaybackStatus } from '../engine/types';
import { GameGrid } from './game/GameGrid';
import { ProgramArea } from './blocks/ProgramArea';
import {
  downloadReplay,
  shareReplay,
  formatDate,
  formatDuration,
} from '../engine/replayStorage';
import { ExportDialog } from './ExportDialog';

interface ReplayPlayerProps {
  replay: ReplayRecord;
  onClose: () => void;
}

const SPEED_OPTIONS = [
  { label: '0.25x', value: 2000 },
  { label: '0.5x', value: 1000 },
  { label: '1x', value: 500 },
  { label: '2x', value: 250 },
  { label: '4x', value: 125 },
];

export const ReplayPlayer: React.FC<ReplayPlayerProps> = ({
  replay,
  onClose,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [speed, setSpeed] = useState(500);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const animationRef = useRef<number | null>(null);
  const [showExport, setShowExport] = useState(false);

  const snapshots = replay.snapshots;
  const snapshot = snapshots[currentIndex] || snapshots[0];
  const level = replay.levelSnapshot;

  const cellSize = useMemo(() => {
    const maxWidth = Math.min(window.innerWidth * 0.5, 500);
    const maxHeight = Math.min(window.innerHeight * 0.5, 500);
    const byWidth = Math.floor(maxWidth / level.width);
    const byHeight = Math.floor(maxHeight / level.height);
    return Math.max(36, Math.min(60, Math.min(byWidth, byHeight)));
  }, [level.width, level.height]);

  const currentSnapshot: ReplaySnapshot = useMemo(() => {
    return snapshot || {
      robot: {
        position: level.start,
        direction: level.startDirection,
        stars: level.stars.map((s) => ({ ...s })),
      },
      collectedStars: [],
      currentStep: 0,
      timestamp: 0,
    };
  }, [snapshot, level]);

  const handlePlay = useCallback(() => {
    if (direction === 'forward') {
      if (currentIndex >= snapshots.length - 1) {
        setCurrentIndex(0);
      }
    } else {
      if (currentIndex <= 0) {
        setCurrentIndex(snapshots.length - 1);
      }
    }
    setStatus('playing');
  }, [currentIndex, snapshots.length, direction]);

  const handlePause = useCallback(() => {
    setStatus('paused');
  }, []);

  const handleStop = useCallback(() => {
    setStatus('idle');
    setCurrentIndex(0);
    setDirection('forward');
  }, []);

  const handleStepForward = useCallback(() => {
    setStatus('paused');
    setCurrentIndex((prev) => Math.min(prev + 1, snapshots.length - 1));
  }, [snapshots.length]);

  const handleStepBackward = useCallback(() => {
    setStatus('paused');
    setCurrentIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  const handleFastForward = useCallback(() => {
    setStatus('paused');
    setCurrentIndex((prev) => Math.min(prev + 10, snapshots.length - 1));
  }, [snapshots.length]);

  const handleRewind = useCallback(() => {
    setStatus('paused');
    setCurrentIndex((prev) => Math.max(prev - 10, 0));
  }, [snapshots.length]);

  const handleJumpToStart = useCallback(() => {
    setStatus('paused');
    setCurrentIndex(0);
  }, []);

  const handleJumpToEnd = useCallback(() => {
    setStatus('paused');
    setCurrentIndex(snapshots.length - 1);
  }, [snapshots.length]);

  const handleToggleDirection = useCallback(() => {
    setDirection((prev) => (prev === 'forward' ? 'backward' : 'forward'));
  }, []);

  useEffect(() => {
    if (status !== 'playing') return;

    const tick = () => {
      setCurrentIndex((prev) => {
        if (direction === 'forward') {
          const next = prev + 1;
          if (next >= snapshots.length) {
            setStatus('finished');
            return prev;
          }
          return next;
        } else {
          const next = prev - 1;
          if (next < 0) {
            setStatus('finished');
            return 0;
          }
          return next;
        }
      });
    };

    animationRef.current = window.setTimeout(tick, speed);

    return () => {
      if (animationRef.current) clearTimeout(animationRef.current);
    };
  }, [status, speed, direction, snapshots.length, currentIndex]);

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatus('paused');
    setCurrentIndex(parseInt(e.target.value, 10));
  };

  const handleShare = async () => {
    const success = await shareReplay(replay);
    if (success) {
      alert('回放数据已复制到剪贴板！');
    } else {
      downloadReplay(replay);
    }
  };

  const handleDownload = () => {
    downloadReplay(replay);
  };

  const progressPercent = snapshots.length > 1 
    ? (currentIndex / (snapshots.length - 1)) * 100 
    : 0;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 animate-fadeIn p-2 sm:p-4">
      <div className="game-card w-full max-w-7xl max-h-[95vh] flex flex-col animate-pop overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onClose}
              className="btn-secondary !py-2 !px-3 flex items-center gap-1"
            >
              ✕ 关闭
            </button>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-gray-800 truncate flex items-center gap-2">
                <span>🎬</span> 回放 - {replay.levelName}
              </h2>
              <p className="text-xs text-gray-500 flex items-center gap-3 flex-wrap">
                <span>{formatDate(replay.createdAt)}</span>
                <span>
                  {replay.success ? (
                    <span className="text-green-600">✓ 通关</span>
                  ) : (
                    <span className="text-red-500">✗ 失败</span>
                  )}
                </span>
                <span className="text-yellow-600">
                  ⭐ {replay.starsCollected}/{replay.totalStars}
                </span>
                <span>步数: {replay.steps}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowExport(true)}
              className="btn-secondary !py-2 !px-3 text-sm"
            >
              🎥 导出视频
            </button>
            <button
              onClick={handleShare}
              className="btn-secondary !py-2 !px-3 text-sm"
            >
              📤 分享
            </button>
            <button
              onClick={handleDownload}
              className="btn-secondary !py-2 !px-3 text-sm"
            >
              💾 下载
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7">
              <div className="game-card p-4 h-full bg-gray-50">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-gray-700 flex items-center gap-2">
                    <span>🗺️</span> 游戏地图
                  </h3>
                  <div className="text-sm text-gray-500">
                    快照 {currentIndex + 1} / {snapshots.length}
                  </div>
                </div>
                <div className="flex items-center justify-center py-2">
                  <GameGrid
                    level={level}
                    robotState={currentSnapshot.robot}
                    collectedStars={currentSnapshot.collectedStars}
                    cellSize={cellSize}
                    isAnimating={status === 'playing'}
                  />
                </div>
                <div className="mt-3 flex items-center gap-3 justify-center text-sm">
                  <div className="bg-blue-50 px-3 py-1 rounded-lg">
                    <span className="text-gray-500">执行步数: </span>
                    <span className="font-bold text-blue-600">
                      {currentSnapshot.currentStep}
                    </span>
                  </div>
                  <div className="bg-yellow-50 px-3 py-1 rounded-lg">
                    <span className="text-gray-500">星星: </span>
                    <span className="font-bold text-yellow-600">
                      {currentSnapshot.collectedStars.length}/{level.stars.length}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="game-card p-4 h-full bg-gray-50">
                <h3 className="font-bold text-gray-700 mb-3 flex items-center gap-2">
                  <span>📝</span> 程序指令
                </h3>
                <div className="h-[calc(100%-2rem)] overflow-auto">
                  <ProgramArea
                    blocks={replay.program.main}
                    onBlocksChange={() => {}}
                    highlightedBlockId={currentSnapshot.highlightedBlockId}
                    disabled={true}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-gray-200 bg-gradient-to-b from-gray-50 to-white">
          <div className="mb-4">
            <div className="relative">
              <input
                type="range"
                min={0}
                max={Math.max(0, snapshots.length - 1)}
                value={currentIndex}
                onChange={handleProgressChange}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
                style={{
                  background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${progressPercent}%, #e5e7eb ${progressPercent}%, #e5e7eb 100%)`,
                }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>开始</span>
              <span>{Math.round(progressPercent)}%</span>
              <span>结束</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <button
              onClick={handleJumpToStart}
              className="btn-secondary !py-2 !px-2 sm:!px-3 text-sm"
              title="跳到开始"
            >
              ⏮
            </button>
            <button
              onClick={handleRewind}
              className="btn-secondary !py-2 !px-2 sm:!px-3 text-sm"
              title="后退10步"
            >
              ⏪
            </button>
            <button
              onClick={handleStepBackward}
              className="btn-secondary !py-2 !px-2 sm:!px-3 text-sm"
              title="单步后退"
              disabled={currentIndex <= 0}
            >
              ◀◀
            </button>

            <button
              onClick={handleToggleDirection}
              className={`!py-2 !px-3 text-sm rounded-lg font-medium transition-all
                ${direction === 'backward' 
                  ? 'bg-orange-500 text-white hover:bg-orange-600' 
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              title={`当前方向: ${direction === 'forward' ? '正向播放' : '反向播放'}`}
            >
              {direction === 'forward' ? '▶' : '◀'}
            </button>

            {status === 'playing' ? (
              <button
                onClick={handlePause}
                className="btn-warning !py-3 !px-5 sm:!px-6 font-bold flex items-center gap-1"
              >
                ⏸ 暂停
              </button>
            ) : (
              <button
                onClick={handlePlay}
                className="btn-success !py-3 !px-5 sm:!px-6 font-bold flex items-center gap-1"
              >
                ▶ {status === 'finished' ? '重播' : '播放'}
              </button>
            )}

            <button
              onClick={handleStop}
              className="btn-danger !py-2 !px-2 sm:!px-3 text-sm"
              title="停止并重置"
            >
              ⏹
            </button>

            <button
              onClick={handleStepForward}
              className="btn-secondary !py-2 !px-2 sm:!px-3 text-sm"
              title="单步前进"
              disabled={currentIndex >= snapshots.length - 1}
            >
              ▶▶
            </button>
            <button
              onClick={handleFastForward}
              className="btn-secondary !py-2 !px-2 sm:!px-3 text-sm"
              title="前进10步"
            >
              ⏩
            </button>
            <button
              onClick={handleJumpToEnd}
              className="btn-secondary !py-2 !px-2 sm:!px-3 text-sm"
              title="跳到结束"
            >
              ⏭
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">播放速度:</span>
              <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
                {SPEED_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setSpeed(opt.value)}
                    className={`px-2 sm:px-3 py-1 rounded-md text-xs font-medium transition-all
                      ${speed === opt.value
                        ? 'bg-blue-500 text-white shadow-sm'
                        : 'text-gray-600 hover:bg-gray-200'}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-xs text-gray-400 flex items-center gap-4">
              {replay.duration > 0 && (
                <span>原时长: {formatDuration(replay.duration)}</span>
              )}
              <span>快照数: {snapshots.length}</span>
            </div>
          </div>
        </div>
      </div>

      {showExport && (
        <ExportDialog
          replay={replay}
          onClose={() => setShowExport(false)}
        />
      )}
    </div>
  );
};

export default ReplayPlayer;
