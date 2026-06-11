import type { ReplayRecord, Level, RobotState, Position, CellType, Direction } from '../engine/types';
import { positionEquals } from './GameEngine';

const CELL_PADDING = 2;
const GRID_PADDING = 8;

export interface ExportOptions {
  format: 'webm' | 'png' | 'gif';
  fps: number;
  scale: number;
  includeInfo: boolean;
  frameStep: number;
}

export interface ExportProgress {
  current: number;
  total: number;
  stage: 'rendering' | 'encoding' | 'done';
}

type ProgressCallback = (progress: ExportProgress) => void;

class GameCanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private cellSize: number;
  private level: Level;

  constructor(
    ctx: CanvasRenderingContext2D,
    level: Level,
    options: ExportOptions
  ) {
    this.ctx = ctx;
    this.cellSize = Math.floor(50 * options.scale);
    this.level = level;
  }

  getCanvasSize(): { width: number; height: number } {
    return {
      width: this.level.width * this.cellSize + GRID_PADDING * 2,
      height: this.level.height * this.cellSize + GRID_PADDING * 2,
    };
  }

  clear() {
    const { width, height } = this.getCanvasSize();
    this.ctx.clearRect(0, 0, width, height);
  }

  drawBackground() {
    const { width, height } = this.getCanvasSize();
    const gradient = this.ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#e2e8f0');
    gradient.addColorStop(1, '#cbd5e1');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, width, height);

    this.ctx.fillStyle = '#f1f5f9';
    this.ctx.fillRect(
      GRID_PADDING,
      GRID_PADDING,
      this.level.width * this.cellSize,
      this.level.height * this.cellSize
    );
  }

  drawGrid() {
    this.ctx.save();
    this.ctx.translate(GRID_PADDING, GRID_PADDING);

    for (let y = 0; y < this.level.height; y++) {
      for (let x = 0; x < this.level.width; x++) {
        const cellType = this.level.grid[y][x];
        const px = x * this.cellSize;
        const py = y * this.cellSize;

        if ((x + y) % 2 === 0) {
          this.ctx.fillStyle = '#f8fafc';
        } else {
          this.ctx.fillStyle = '#f1f5f9';
        }
        this.ctx.fillRect(px, py, this.cellSize, this.cellSize);

        this.ctx.strokeStyle = 'rgba(203, 213, 225, 0.5)';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(px + 0.5, py + 0.5, this.cellSize - 1, this.cellSize - 1);

        this.drawCell(cellType, px, py);

        if (positionEquals({ x, y }, this.level.start)) {
          this.drawStart(px, py);
        }
        if (positionEquals({ x, y }, this.level.goal)) {
          this.drawGoal(px, py);
        }
      }
    }

    this.ctx.restore();
  }

  private drawCell(type: CellType, px: number, py: number) {
    const cs = this.cellSize;
    switch (type) {
      case 'wall':
        this.drawWall(px, py, cs);
        break;
      case 'pit':
        this.drawPit(px, py, cs);
        break;
    }
  }

  private drawWall(px: number, py: number, cs: number) {
    const pad = CELL_PADDING;
    const gradient = this.ctx.createLinearGradient(px + pad, py + pad, px + cs - pad, py + cs - pad);
    gradient.addColorStop(0, '#4b5563');
    gradient.addColorStop(1, '#1f2937');
    this.ctx.fillStyle = gradient;
    this.roundRect(px + pad, py + pad, cs - pad * 2, cs - pad * 2, 4);
    this.ctx.fill();

    const innerGrad = this.ctx.createLinearGradient(px + pad, py + pad, px + cs - pad, py + cs - pad);
    innerGrad.addColorStop(0, '#6b7280');
    innerGrad.addColorStop(1, '#374151');
    this.ctx.fillStyle = innerGrad;
    const inner = cs * 0.18;
    this.roundRect(px + inner, py + inner, cs - inner * 2, cs - inner * 2, 3);
    this.ctx.fill();
  }

  private drawPit(px: number, py: number, cs: number) {
    const cx = px + cs / 2;
    const cy = py + cs / 2;
    const r = cs * 0.38;

    const gradient = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    gradient.addColorStop(0, '#000000');
    gradient.addColorStop(0.7, '#111827');
    gradient.addColorStop(1, '#1f2937');
    this.ctx.fillStyle = gradient;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, r, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.strokeStyle = '#374151';
    this.ctx.lineWidth = 2;
    this.ctx.stroke();

    this.ctx.fillStyle = '#ef4444';
    this.ctx.font = `bold ${cs * 0.25}px sans-serif`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText('⚠', cx, cy);
  }

  private drawStart(px: number, py: number) {
    const cs = this.cellSize;
    const pad = cs * 0.12;
    this.ctx.strokeStyle = '#3b82f6';
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([4, 4]);
    this.roundRect(px + pad, py + pad, cs - pad * 2, cs - pad * 2, 6);
    this.ctx.stroke();
    this.ctx.setLineDash([]);

    this.ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
    this.roundRect(px + pad, py + pad, cs - pad * 2, cs - pad * 2, 6);
    this.ctx.fill();

    this.ctx.fillStyle = '#3b82f6';
    this.ctx.font = `bold ${cs * 0.32}px sans-serif`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText('起', px + cs / 2, py + cs / 2);
  }

  private drawGoal(px: number, py: number) {
    const cs = this.cellSize;
    const pad = cs * 0.1;
    const gradient = this.ctx.createLinearGradient(px + pad, py + pad, px + cs - pad, py + cs - pad);
    gradient.addColorStop(0, '#86efac');
    gradient.addColorStop(1, '#10b981');
    this.ctx.fillStyle = gradient;
    this.roundRect(px + pad, py + pad, cs - pad * 2, cs - pad * 2, 8);
    this.ctx.fill();

    this.ctx.fillStyle = '#ffffff';
    this.ctx.font = `${cs * 0.4}px sans-serif`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText('🏁', px + cs / 2, py + cs / 2);
  }

  drawStars(collectedIds: Set<string>, robotStars: Position[]) {
    this.ctx.save();
    this.ctx.translate(GRID_PADDING, GRID_PADDING);

    const uncollected = new Set(robotStars.map((s) => `${s.x},${s.y}`));

    for (const star of this.level.stars) {
      const key = `${star.x},${star.y}`;
      const isCollected = collectedIds.has(key) || !uncollected.has(key);
      const px = star.x * this.cellSize;
      const py = star.y * this.cellSize;
      if (!isCollected) {
        this.drawStar(px, py, this.cellSize);
      }
    }

    this.ctx.restore();
  }

  private drawStar(px: number, py: number, cs: number) {
    const cx = px + cs / 2;
    const cy = py + cs / 2;
    const spikes = 5;
    const outerRadius = cs * 0.32;
    const innerRadius = outerRadius * 0.45;

    this.ctx.save();
    this.ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (i === 0) this.ctx.moveTo(x, y);
      else this.ctx.lineTo(x, y);
    }
    this.ctx.closePath();

    const gradient = this.ctx.createRadialGradient(cx - 2, cy - 2, 0, cx, cy, outerRadius);
    gradient.addColorStop(0, '#fef08a');
    gradient.addColorStop(0.5, '#fde047');
    gradient.addColorStop(1, '#eab308');
    this.ctx.fillStyle = gradient;
    this.ctx.fill();

    this.ctx.strokeStyle = '#ca8a04';
    this.ctx.lineWidth = 1.5;
    this.ctx.stroke();

    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    this.ctx.beginPath();
    this.ctx.arc(cx - outerRadius * 0.3, cy - outerRadius * 0.3, outerRadius * 0.15, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.restore();
  }

  drawRobot(robot: RobotState) {
    this.ctx.save();
    this.ctx.translate(GRID_PADDING, GRID_PADDING);

    const cs = this.cellSize;
    const px = robot.position.x * cs;
    const py = robot.position.y * cs;
    const cx = px + cs / 2;
    const cy = py + cs / 2;

    this.ctx.save();
    this.ctx.translate(cx, cy);
    const rotations: Record<Direction, number> = {
      0: -Math.PI / 2,
      1: 0,
      2: Math.PI / 2,
      3: Math.PI,
    };
    this.ctx.rotate(rotations[robot.direction]);

    const bodyW = cs * 0.56;
    const bodyH = cs * 0.38;
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    this.ctx.beginPath();
    this.ctx.ellipse(0, bodyH * 0.35, bodyW * 0.5, bodyH * 0.12, 0, 0, Math.PI * 2);
    this.ctx.fill();

    const bodyGrad = this.ctx.createLinearGradient(-bodyW / 2, -bodyH / 2, bodyW / 2, bodyH / 2);
    bodyGrad.addColorStop(0, '#60a5fa');
    bodyGrad.addColorStop(1, '#2563eb');
    this.ctx.fillStyle = bodyGrad;
    this.roundRect(-bodyW / 2, -bodyH * 0.2, bodyW, bodyH, cs * 0.06);
    this.ctx.fill();

    const headR = cs * 0.22;
    const headGrad = this.ctx.createLinearGradient(-headR, -headR * 1.2, headR, 0);
    headGrad.addColorStop(0, '#93c5fd');
    headGrad.addColorStop(1, '#3b82f6');
    this.ctx.fillStyle = headGrad;
    this.ctx.beginPath();
    this.ctx.arc(0, -bodyH * 0.35, headR, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = '#1e3a8a';
    this.roundRect(-bodyW * 0.28, -bodyH * 0.05, bodyW * 0.56, bodyH * 0.32, cs * 0.03);
    this.ctx.fill();

    const eyeR = cs * 0.05;
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(-headR * 0.4, -bodyH * 0.4, eyeR, 0, Math.PI * 2);
    this.ctx.arc(headR * 0.4, -bodyH * 0.4, eyeR, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = '#1e3a8a';
    this.ctx.beginPath();
    this.ctx.arc(-headR * 0.4 + 1, -bodyH * 0.4, eyeR * 0.5, 0, Math.PI * 2);
    this.ctx.arc(headR * 0.4 + 1, -bodyH * 0.4, eyeR * 0.5, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.strokeStyle = '#fbbf24';
    this.ctx.lineWidth = cs * 0.05;
    this.ctx.lineCap = 'round';
    this.ctx.beginPath();
    this.ctx.moveTo(bodyW * 0.5, 0);
    this.ctx.lineTo(bodyW * 0.5 + cs * 0.1, 0);
    this.ctx.moveTo(bodyW * 0.5 + cs * 0.1, 0);
    this.ctx.lineTo(bodyW * 0.5 + cs * 0.05, -cs * 0.06);
    this.ctx.moveTo(bodyW * 0.5 + cs * 0.1, 0);
    this.ctx.lineTo(bodyW * 0.5 + cs * 0.05, cs * 0.06);
    this.ctx.stroke();

    this.ctx.fillStyle = '#1e40af';
    const wheelW = cs * 0.06;
    const wheelH = cs * 0.12;
    this.roundRect(-bodyW * 0.35, bodyH * 0.1, wheelW, wheelH, 2);
    this.ctx.fill();
    this.roundRect(bodyW * 0.35 - wheelW, bodyH * 0.1, wheelW, wheelH, 2);
    this.ctx.fill();

    this.ctx.restore();
    this.ctx.restore();
  }

  drawInfo(snapshotIndex: number, totalSnapshots: number, stepNum: number, starsCollected: number, totalStars: number) {
    const { width } = this.getCanvasSize();
    const barHeight = Math.floor(40 * (this.cellSize / 50));

    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    this.ctx.fillRect(0, 0, width, barHeight);

    this.ctx.fillStyle = '#ffffff';
    this.ctx.font = `bold ${Math.floor(14 * (this.cellSize / 50))}px sans-serif`;
    this.ctx.textBaseline = 'middle';

    this.ctx.textAlign = 'left';
    const padding = 12;
    this.ctx.fillText(`🎯 步骤 ${stepNum}`, padding, barHeight / 2);

    this.ctx.textAlign = 'center';
    const progress = totalSnapshots > 1 ? (snapshotIndex / (totalSnapshots - 1)) * 100 : 0;
    this.ctx.fillText(`📊 ${snapshotIndex + 1}/${totalSnapshots} (${progress.toFixed(0)}%)`, width / 2, barHeight / 2);

    this.ctx.textAlign = 'right';
    this.ctx.fillStyle = '#fde047';
    this.ctx.fillText(`⭐ ${starsCollected}/${totalStars}`, width - padding, barHeight / 2);
  }

  private roundRect(x: number, y: number, w: number, h: number, r: number) {
    this.ctx.beginPath();
    this.ctx.moveTo(x + r, y);
    this.ctx.lineTo(x + w - r, y);
    this.ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    this.ctx.lineTo(x + w, y + h - r);
    this.ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.ctx.lineTo(x + r, y + h);
    this.ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    this.ctx.lineTo(x, y + r);
    this.ctx.quadraticCurveTo(x, y, x + r, y);
    this.ctx.closePath();
  }
}

export async function exportReplayVideo(
  replay: ReplayRecord,
  options: ExportOptions,
  onProgress?: ProgressCallback
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('无法创建 Canvas 上下文'));
        return;
      }

      const renderer = new GameCanvasRenderer(ctx, replay.levelSnapshot, options);
      const { width, height } = renderer.getCanvasSize();
      const infoH = options.includeInfo ? Math.floor(40 * options.scale) : 0;
      const totalH = height + infoH;
      canvas.width = width;
      canvas.height = totalH;

      const targetFrames: number[] = [];
      for (let i = 0; i < replay.snapshots.length; i += options.frameStep) {
        targetFrames.push(i);
      }
      if (targetFrames[targetFrames.length - 1] !== replay.snapshots.length - 1) {
        targetFrames.push(replay.snapshots.length - 1);
      }

      onProgress?.({
        current: 0,
        total: targetFrames.length,
        stage: 'rendering',
      });

      const stream = (canvas as HTMLCanvasElement & { captureStream?: (fps: number) => MediaStream }).captureStream?.(options.fps);
      if (!stream) {
        reject(new Error('当前浏览器不支持视频录制，请使用导出 PNG 帧的方式'));
        return;
      }

      const mimeTypes = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      let selectedMime = '';
      for (const mime of mimeTypes) {
        if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
          selectedMime = mime;
          break;
        }
      }

      const recorder: MediaRecorder = selectedMime
        ? new MediaRecorder(stream, { mimeType: selectedMime, videoBitsPerSecond: 5_000_000 })
        : new MediaRecorder(stream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        onProgress?.({ current: targetFrames.length, total: targetFrames.length, stage: 'done' });
        resolve(new Blob(chunks, { type: selectedMime || 'video/webm' }));
      };
      recorder.onerror = (e) => reject(e);

      recorder.start();

      const frameInterval = 1000 / options.fps;
      let frameIdx = 0;

      const renderFrame = () => {
        if (frameIdx >= targetFrames.length) {
          setTimeout(() => {
            recorder.stop();
          }, frameInterval);
          return;
        }

        const snapshotIdx = targetFrames[frameIdx];
        const snapshot = replay.snapshots[snapshotIdx];

        ctx.save();
        if (options.includeInfo) {
          ctx.translate(0, infoH);
        }

        renderer.clear();
        renderer.drawBackground();
        renderer.drawGrid();

        const collectedIds = new Set(snapshot.collectedStars.map((p) => `${p.x},${p.y}`));
        renderer.drawStars(collectedIds, snapshot.robot.stars);
        renderer.drawRobot(snapshot.robot);

        ctx.restore();

        if (options.includeInfo) {
          renderer.drawInfo(
            snapshotIdx,
            replay.snapshots.length,
            snapshot.currentStep,
            snapshot.collectedStars.length,
            replay.totalStars
          );
        }

        frameIdx++;
        onProgress?.({
          current: frameIdx,
          total: targetFrames.length,
          stage: 'rendering',
        });

        setTimeout(renderFrame, frameInterval);
      };

      renderFrame();
    } catch (e) {
      reject(e);
    }
  });
}

export async function exportReplayFrames(
  replay: ReplayRecord,
  options: ExportOptions,
  onProgress?: ProgressCallback
): Promise<string[]> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法创建 Canvas 上下文');
  }

  const renderer = new GameCanvasRenderer(ctx, replay.levelSnapshot, options);
  const { width, height } = renderer.getCanvasSize();
  const infoH = options.includeInfo ? Math.floor(40 * options.scale) : 0;
  canvas.width = width;
  canvas.height = height + infoH;

  const targetFrames: number[] = [];
  for (let i = 0; i < replay.snapshots.length; i += options.frameStep) {
    targetFrames.push(i);
  }
  if (targetFrames[targetFrames.length - 1] !== replay.snapshots.length - 1) {
    targetFrames.push(replay.snapshots.length - 1);
  }

  const dataUrls: string[] = [];

  onProgress?.({ current: 0, total: targetFrames.length, stage: 'rendering' });

  for (let fi = 0; fi < targetFrames.length; fi++) {
    const snapshotIdx = targetFrames[fi];
    const snapshot = replay.snapshots[snapshotIdx];

    ctx.save();
    if (options.includeInfo) {
      ctx.translate(0, infoH);
    }

    renderer.clear();
    renderer.drawBackground();
    renderer.drawGrid();

    const collectedIds = new Set(snapshot.collectedStars.map((p) => `${p.x},${p.y}`));
    renderer.drawStars(collectedIds, snapshot.robot.stars);
    renderer.drawRobot(snapshot.robot);

    ctx.restore();

    if (options.includeInfo) {
      renderer.drawInfo(
        snapshotIdx,
        replay.snapshots.length,
        snapshot.currentStep,
        snapshot.collectedStars.length,
        replay.totalStars
      );
    }

    dataUrls.push(canvas.toDataURL('image/png'));

    onProgress?.({
      current: fi + 1,
      total: targetFrames.length,
      stage: fi === targetFrames.length - 1 ? 'done' : 'rendering',
    });

    if (fi % 5 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  return dataUrls;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadDataUrlsAsZip(dataUrls: string[], baseName: string) {
  const zip = async () => {
    const a = document.createElement('a');
    for (let i = 0; i < dataUrls.length; i++) {
      setTimeout(() => {
        a.href = dataUrls[i];
        a.download = `${baseName}_${String(i + 1).padStart(4, '0')}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }, i * 150);
    }
  };
  zip();
}

export function generateShareText(replay: ReplayRecord): string {
  const emoji = replay.success ? '🎉' : '💪';
  const stars = '⭐'.repeat(replay.starsCollected) + '☆'.repeat(replay.totalStars - replay.starsCollected);
  return [
    `${emoji} 编程机器人 - ${replay.levelName}`,
    replay.success ? '✅ 成功通关！' : '❌ 差点成功...',
    `${stars} (${replay.starsCollected}/${replay.totalStars})`,
    `⏱️ 执行步数: ${replay.steps} 步`,
    `📊 共 ${replay.snapshots.length} 个状态快照`,
    '快来一起挑战吧！',
  ].join('\n');
}

export async function shareToSocial(replay: ReplayRecord, videoBlob?: Blob): Promise<boolean> {
  const text = generateShareText(replay);

  try {
    if (navigator.share) {
      const files: File[] = [];
      if (videoBlob) {
        files.push(new File([videoBlob], 'replay.webm', { type: 'video/webm' }));
      }

      const shareData: ShareData = {
        title: `编程机器人 - ${replay.levelName}`,
        text,
      };

      if (files.length > 0 && 'files' in (navigator as any)) {
        (shareData as any).files = files;
      }

      await navigator.share(shareData);
      return true;
    }
  } catch (e) {
    console.log('系统分享取消或失败，尝试复制到剪贴板');
  }

  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      alert('分享内容已复制到剪贴板！\n\n' + text);
      return true;
    }
  } catch {
    // ignore
  }

  return false;
}
