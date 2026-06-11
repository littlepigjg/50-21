import React, { useState } from 'react';
import type { ReplayRecord } from '../engine/types';
import {
  exportReplayVideo,
  exportReplayFrames,
  downloadBlob,
  downloadDataUrlsAsZip,
  shareToSocial,
  type ExportOptions,
  type ExportProgress,
} from '../engine/gifExporter';

interface ExportDialogProps {
  replay: ReplayRecord;
  onClose: () => void;
}

const DEFAULT_OPTIONS: ExportOptions = {
  format: 'webm',
  fps: 10,
  scale: 1.5,
  includeInfo: true,
  frameStep: 1,
};

export const ExportDialog: React.FC<ExportDialogProps> = ({ replay, onClose }) => {
  const [options, setOptions] = useState<ExportOptions>(DEFAULT_OPTIONS);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleProgress = (p: ExportProgress) => {
    setProgress(p);
  };

  const getFilename = () => {
    const date = new Date(replay.createdAt).toISOString().slice(0, 10);
    const level = replay.levelName.replace(/\s+/g, '_');
    return `codebot_${level}_${date}`;
  };

  const handleExport = async () => {
    setIsExporting(true);
    setError(null);
    setProgress(null);

    try {
      const baseName = getFilename();

      if (options.format === 'webm') {
        const blob = await exportReplayVideo(replay, options, handleProgress);
        downloadBlob(blob, `${baseName}.webm`);
        alert('视频导出完成！');
      } else if (options.format === 'png') {
        const urls = await exportReplayFrames(replay, options, handleProgress);
        if (confirm(`将下载 ${urls.length} 张 PNG 图片，是否继续？`)) {
          downloadDataUrlsAsZip(urls, baseName);
        }
      } else {
        const urls = await exportReplayFrames(replay, options, handleProgress);
        if (confirm('GIF 格式需要使用外部工具转换。\n已生成 PNG 帧图片，可直接使用在线工具合成 GIF。\n\n是否下载 PNG 帧？')) {
          downloadDataUrlsAsZip(urls, baseName);
        }
      }
    } catch (e) {
      setError((e as Error).message || '导出失败');
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareWithVideo = async () => {
    setIsExporting(true);
    setError(null);
    setProgress(null);

    try {
      const shareOptions: ExportOptions = { ...options, format: 'webm', fps: 8 };
      const blob = await exportReplayVideo(replay, shareOptions, handleProgress);
      const success = await shareToSocial(replay, blob);
      if (!success) {
        alert('分享功能需要在支持的浏览器中使用，视频已下载到本地');
        downloadBlob(blob, `${getFilename()}.webm`);
      }
    } catch (e) {
      setError((e as Error).message || '分享失败');
      try {
        const success = await shareToSocial(replay);
        if (success) alert('文字内容已分享/复制！');
      } catch {
        // ignore
      }
    } finally {
      setIsExporting(false);
    }
  };

  const estimatedFrames = Math.ceil(replay.snapshots.length / options.frameStep);
  const estimatedDuration = estimatedFrames / options.fps;
  const progressPercent = progress && progress.total > 0 
    ? Math.round((progress.current / progress.total) * 100) 
    : 0;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[70] animate-fadeIn p-4">
      <div className="game-card p-6 max-w-md w-full animate-pop">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
            <span>🎥</span> 导出回放
          </h2>
          <button
            onClick={onClose}
            disabled={isExporting}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
          >
            ×
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            ❌ {error}
          </div>
        )}

        <div className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              导出格式
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'webm', label: '🎬 视频', desc: 'WebM' },
                { value: 'png', label: '🖼️ 图片', desc: 'PNG序列' },
                { value: 'gif', label: '🎞️ GIF', desc: '需转换' },
              ].map((fmt) => (
                <button
                  key={fmt.value}
                  onClick={() =>
                    setOptions((o) => ({ ...o, format: fmt.value as ExportOptions['format'] }))
                  }
                  disabled={isExporting}
                  className={`p-3 rounded-xl border-2 transition-all text-center
                    ${options.format === fmt.value
                      ? 'border-blue-500 bg-blue-50 shadow-sm'
                      : 'border-gray-200 hover:border-gray-300 bg-white'}`}
                >
                  <div className="text-lg mb-1">{fmt.label.split(' ')[0]}</div>
                  <div className={`text-xs font-medium ${options.format === fmt.value ? 'text-blue-700' : 'text-gray-600'}`}>
                    {fmt.label.split(' ')[1]}
                  </div>
                  <div className="text-xs text-gray-400 mt-1">{fmt.desc}</div>
                </button>
              ))}
            </div>
            {options.format === 'gif' && (
              <p className="mt-2 text-xs text-amber-600 bg-amber-50 p-2 rounded-lg">
                💡 提示：GIF 格式先导出为 PNG 图片序列，然后可以使用在线工具（如 ezgif.com）合成 GIF
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              播放帧率: <span className="text-blue-600 font-bold">{options.fps} FPS</span>
            </label>
            <input
              type="range"
              min={4}
              max={30}
              value={options.fps}
              onChange={(e) => setOptions((o) => ({ ...o, fps: parseInt(e.target.value) }))}
              disabled={isExporting}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>慢 (4)</span>
              <span>中 (15)</span>
              <span>快 (30)</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              画面缩放: <span className="text-blue-600 font-bold">{options.scale.toFixed(1)}x</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[1, 1.5, 2, 3].map((s) => (
                <button
                  key={s}
                  onClick={() => setOptions((o) => ({ ...o, scale: s }))}
                  disabled={isExporting}
                  className={`py-2 rounded-lg text-sm font-medium transition-all
                    ${options.scale === s
                      ? 'bg-blue-500 text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              帧步长: <span className="text-blue-600 font-bold">每 {options.frameStep} 帧取 1 帧</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { v: 1, label: '全部' },
                { v: 2, label: '1/2' },
                { v: 5, label: '1/5' },
                { v: 10, label: '1/10' },
              ].map((s) => (
                <button
                  key={s.v}
                  onClick={() => setOptions((o) => ({ ...o, frameStep: s.v }))}
                  disabled={isExporting}
                  className={`py-2 rounded-lg text-sm font-medium transition-all
                    ${options.frameStep === s.v
                      ? 'bg-blue-500 text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
            <input
              type="checkbox"
              checked={options.includeInfo}
              onChange={(e) => setOptions((o) => ({ ...o, includeInfo: e.target.checked }))}
              disabled={isExporting}
              className="w-5 h-5 rounded text-blue-500 focus:ring-blue-500"
            />
            <div>
              <span className="text-sm font-medium text-gray-700">显示信息栏</span>
              <p className="text-xs text-gray-500">顶部显示步数、进度、星星数量</p>
            </div>
          </label>

          <div className="p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl border border-blue-100">
            <div className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
              <span>📊</span> 导出预览
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-white/70 p-2 rounded-lg">
                <span className="text-gray-500 text-xs">总帧数</span>
                <div className="font-bold text-gray-800">{estimatedFrames} 帧</div>
              </div>
              <div className="bg-white/70 p-2 rounded-lg">
                <span className="text-gray-500 text-xs">时长</span>
                <div className="font-bold text-gray-800">约 {estimatedDuration.toFixed(1)} 秒</div>
              </div>
              <div className="bg-white/70 p-2 rounded-lg">
                <span className="text-gray-500 text-xs">原始快照</span>
                <div className="font-bold text-gray-800">{replay.snapshots.length} 个</div>
              </div>
              <div className="bg-white/70 p-2 rounded-lg">
                <span className="text-gray-500 text-xs">执行步数</span>
                <div className="font-bold text-gray-800">{replay.steps} 步</div>
              </div>
            </div>
          </div>
        </div>

        {progress && (
          <div className="mt-5">
            <div className="flex justify-between text-sm text-gray-600 mb-2">
              <span>
                {progress.stage === 'rendering' && '🎨 渲染帧中...'}
                {progress.stage === 'encoding' && '⚡ 编码中...'}
                {progress.stage === 'done' && '✅ 完成！'}
              </span>
              <span className="font-bold text-blue-600">{progressPercent}%</span>
            </div>
            <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="text-xs text-gray-400 mt-1 text-right">
              {progress.current} / {progress.total}
            </div>
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <button
            onClick={onClose}
            disabled={isExporting}
            className="flex-1 btn-secondary"
          >
            取消
          </button>
          <button
            onClick={handleShareWithVideo}
            disabled={isExporting}
            className="btn-secondary flex items-center gap-2"
          >
            📤 分享
          </button>
          <button
            onClick={handleExport}
            disabled={isExporting}
            className="flex-1 btn-success flex items-center justify-center gap-2"
          >
            {isExporting ? (
              <>
                <span className="animate-spin">⏳</span> 导出中...
              </>
            ) : (
              <>
                💾 导出{options.format === 'webm' ? '视频' : options.format === 'png' ? '图片' : 'GIF'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExportDialog;
