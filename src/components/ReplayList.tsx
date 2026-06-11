import React, { useState, useEffect } from 'react';
import type { ReplayRecord } from '../engine/types';
import {
  getReplaysByLevel,
  getAllReplays,
  getReplayById,
  deleteReplay,
  clearAllReplays,
  downloadReplay,
  shareReplay,
  formatDate,
  importReplayFromJson,
  saveReplay,
  type ReplayListData,
} from '../engine/replayStorage';
import { ReplayPlayer } from './ReplayPlayer';

interface ReplayListProps {
  levelId?: string;
  levelName?: string;
  onClose: () => void;
  onReplayCountChange?: () => void;
}

type FilterType = 'all' | 'success' | 'failed';

export const ReplayList: React.FC<ReplayListProps> = ({
  levelId,
  levelName,
  onClose,
  onReplayCountChange,
}) => {
  const [replays, setReplays] = useState<ReplayListData[]>([]);
  const [selectedReplay, setSelectedReplay] = useState<ReplayRecord | null>(null);
  const [filter, setFilter] = useState<FilterType>('all');
  const [sortBy, setSortBy] = useState<'date' | 'steps' | 'stars'>('date');
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');

  const loadReplays = () => {
    const list = levelId ? getReplaysByLevel(levelId) : getAllReplays();
    setReplays(list);
  };

  useEffect(() => {
    loadReplays();
  }, [levelId]);

  const filteredAndSortedReplays = React.useMemo(() => {
    let result = [...replays];

    if (filter === 'success') {
      result = result.filter((r) => r.success);
    } else if (filter === 'failed') {
      result = result.filter((r) => !r.success);
    }

    if (sortBy === 'date') {
      result.sort((a, b) => b.createdAt - a.createdAt);
    } else if (sortBy === 'steps') {
      result.sort((a, b) => a.steps - b.steps);
    } else if (sortBy === 'stars') {
      result.sort((a, b) => b.starsCollected - a.starsCollected);
    }

    return result;
  }, [replays, filter, sortBy]);

  const handlePlayReplay = (id: string) => {
    const replay = getReplayById(id);
    if (replay) {
      setSelectedReplay(replay);
    }
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('确定要删除这条回放记录吗？')) {
      deleteReplay(id);
      loadReplays();
      onReplayCountChange?.();
    }
  };

  const handleDownload = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const replay = getReplayById(id);
    if (replay) {
      downloadReplay(replay);
    }
  };

  const handleShare = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const replay = getReplayById(id);
    if (replay) {
      const success = await shareReplay(replay);
      if (success) {
        alert('回放数据已复制到剪贴板！');
      } else {
        downloadReplay(replay);
      }
    }
  };

  const handleClearAll = () => {
    if (confirm('确定要清空所有回放记录吗？此操作不可恢复！')) {
      clearAllReplays();
      loadReplays();
      onReplayCountChange?.();
    }
  };

  const handleImport = () => {
    const replay = importReplayFromJson(importText);
    if (replay) {
      saveReplay(replay);
      loadReplays();
      onReplayCountChange?.();
      setShowImport(false);
      setImportText('');
      alert('回放导入成功！');
    } else {
      alert('导入失败：JSON 格式不正确');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const content = await file.text();
      setImportText(content);
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 animate-fadeIn p-2 sm:p-4">
        <div className="game-card w-full max-w-4xl max-h-[90vh] flex flex-col animate-pop overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <button
                onClick={onClose}
                className="btn-secondary !py-2 !px-3 text-sm"
              >
                ✕ 关闭
              </button>
              <div>
                <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <span>📋</span>
                  {levelId ? `${levelName || levelId} 的回放记录` : '全部回放记录'}
                </h2>
                <p className="text-xs text-gray-500">
                  共 {replays.length} 条记录，显示 {filteredAndSortedReplays.length} 条
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setShowImport(true)}
                className="btn-secondary !py-2 !px-3 text-sm"
              >
                📥 导入
              </button>
              {replays.length > 0 && (
                <button
                  onClick={handleClearAll}
                  className="btn-danger !py-2 !px-3 text-sm"
                >
                  🗑️ 清空
                </button>
              )}
            </div>
          </div>

          <div className="p-4 border-b border-gray-100 bg-gray-50 flex flex-wrap items-center gap-3 justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">筛选:</span>
              {(['all', 'success', 'failed'] as FilterType[]).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition-all
                    ${filter === f
                      ? 'bg-blue-500 text-white'
                      : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'}`}
                >
                  {f === 'all' ? '全部' : f === 'success' ? '✓ 通关' : '✗ 失败'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">排序:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'date' | 'steps' | 'stars')}
                className="px-3 py-1 rounded-lg text-sm border border-gray-200 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="date">时间 (新→旧)</option>
                <option value="steps">步数 (少→多)</option>
                <option value="stars">星星 (多→少)</option>
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4">
            {filteredAndSortedReplays.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 py-12">
                <div className="text-6xl mb-4">🎬</div>
                <p className="text-lg">暂无回放记录</p>
                <p className="text-sm mt-2">
                  {levelId
                    ? '完成关卡后会自动保存回放'
                    : '玩过的关卡会在这里显示回放记录'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredAndSortedReplays.map((replay) => (
                  <div
                    key={replay.id}
                    className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-lg hover:border-blue-300 transition-all cursor-pointer group"
                    onClick={() => handlePlayReplay(replay.id)}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        {replay.success ? (
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-green-100 text-green-600">
                            ✓
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-red-100 text-red-500">
                            ✗
                          </span>
                        )}
                        <div>
                          <div className={`font-bold text-sm ${
                            replay.success ? 'text-green-700' : 'text-red-600'
                          }`}>
                            {replay.success ? '通关成功' : '挑战失败'}
                          </div>
                          {!levelId && (
                            <div className="text-xs text-gray-500 truncate max-w-[150px]">
                              {replay.levelName}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 mb-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-500">星星</span>
                        <span className="font-medium">
                          {Array.from({ length: replay.totalStars }).map((_, i) => (
                            <span
                              key={i}
                              className={i < replay.starsCollected ? 'text-yellow-400' : 'text-gray-300'}
                            >
                              ★
                            </span>
                          ))}
                          <span className="ml-1 text-xs text-gray-600">
                            {replay.starsCollected}/{replay.totalStars}
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-500">步数</span>
                        <span className="font-bold text-blue-600">{replay.steps} 步</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-500">快照</span>
                        <span className="font-medium text-gray-700">{replay.snapshotCount}</span>
                      </div>
                    </div>

                    <div className="text-xs text-gray-400 mb-3 pb-3 border-b border-gray-100">
                      {formatDate(replay.createdAt)}
                    </div>

                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        className="flex-1 btn-success !py-1.5 !px-2 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePlayReplay(replay.id);
                        }}
                      >
                        ▶ 播放
                      </button>
                      <button
                        className="btn-secondary !py-1.5 !px-2 text-xs"
                        onClick={(e) => handleShare(replay.id, e)}
                        title="分享"
                      >
                        📤
                      </button>
                      <button
                        className="btn-secondary !py-1.5 !px-2 text-xs"
                        onClick={(e) => handleDownload(replay.id, e)}
                        title="下载"
                      >
                        💾
                      </button>
                      <button
                        className="btn-danger !py-1.5 !px-2 text-xs"
                        onClick={(e) => handleDelete(replay.id, e)}
                        title="删除"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedReplay && (
        <ReplayPlayer
          replay={selectedReplay}
          onClose={() => setSelectedReplay(null)}
        />
      )}

      {showImport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4 animate-fadeIn">
          <div className="game-card p-6 max-w-lg w-full animate-pop">
            <h2 className="text-xl font-bold text-gray-800 mb-4">📥 导入回放</h2>
            <p className="text-sm text-gray-500 mb-3">
              粘贴回放 JSON 数据，或从 .json 文件读取：
            </p>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              className="w-full h-48 p-3 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 outline-none resize-none"
              placeholder='{"id":"replay-xxx","levelId":"level-1",...}'
            />
            <div className="flex items-center gap-2 mt-3">
              <label className="flex-1">
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <div className="btn-secondary text-center cursor-pointer">
                  📁 选择文件
                </div>
              </label>
            </div>
            <div className="flex gap-3 justify-end mt-6">
              <button
                onClick={() => {
                  setShowImport(false);
                  setImportText('');
                }}
                className="btn-secondary"
              >
                取消
              </button>
              <button
                onClick={handleImport}
                disabled={!importText.trim()}
                className="btn-primary"
              >
                导入
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ReplayList;
