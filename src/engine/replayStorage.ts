import type { ExecutionStep } from './GameEngine';
import { v4 as uuidv4 } from 'uuid';
import type { Level, Program, ReplayRecord, ReplaySnapshot } from './types';

const REPLAY_KEY = 'coderobot_replays_v1';
const MAX_REPLAYS = 50;

export interface ReplayListData {
  id: string;
  levelId: string;
  levelName: string;
  success: boolean;
  totalStars: number;
  starsCollected: number;
  steps: number;
  createdAt: number;
  duration: number;
  snapshotCount: number;
}

function loadAllReplays(): ReplayRecord[] {
  try {
    const data = localStorage.getItem(REPLAY_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveAllReplays(replays: ReplayRecord[]): void {
  try {
    localStorage.setItem(REPLAY_KEY, JSON.stringify(replays));
  } catch (e) {
    console.error('Failed to save replays:', e);
  }
}

export function createReplayFromExecution(
  level: Level,
  program: Program,
  executionSteps: ExecutionStep[],
  success: boolean,
  duration: number = 0
): ReplayRecord {
  const snapshots: ReplaySnapshot[] = executionSteps.map((step, index) => ({
    robot: JSON.parse(JSON.stringify(step.state.robot)),
    collectedStars: JSON.parse(JSON.stringify(step.state.collectedStars)),
    currentStep: step.state.currentStep,
    highlightedBlockId: step.state.highlightedBlockId,
    blockId: step.blockId,
    timestamp: index,
  }));

  const finalState = executionSteps[executionSteps.length - 1]?.state;
  const starsCollected = level.stars.length - (finalState?.robot.stars.length ?? level.stars.length);

  return {
    id: `replay-${uuidv4().slice(0, 12)}`,
    levelId: level.id,
    levelName: level.name,
    levelSnapshot: JSON.parse(JSON.stringify(level)),
    program: JSON.parse(JSON.stringify(program)),
    snapshots,
    success,
    totalStars: level.stars.length,
    starsCollected,
    steps: finalState?.currentStep ?? 0,
    createdAt: Date.now(),
    duration,
  };
}

export function saveReplay(replay: ReplayRecord): ReplayRecord {
  const replays = loadAllReplays();
  replays.unshift(replay);

  if (replays.length > MAX_REPLAYS) {
    replays.length = MAX_REPLAYS;
  }

  saveAllReplays(replays);
  return replay;
}

export function getReplayById(id: string): ReplayRecord | null {
  const replays = loadAllReplays();
  return replays.find((r) => r.id === id) || null;
}

export function getReplaysByLevel(levelId: string): ReplayListData[] {
  const replays = loadAllReplays();
  return replays
    .filter((r) => r.levelId === levelId)
    .map(toListData);
}

export function getAllReplays(): ReplayListData[] {
  return loadAllReplays().map(toListData);
}

export function deleteReplay(id: string): void {
  const replays = loadAllReplays().filter((r) => r.id !== id);
  saveAllReplays(replays);
}

export function deleteReplaysByLevel(levelId: string): void {
  const replays = loadAllReplays().filter((r) => r.levelId !== levelId);
  saveAllReplays(replays);
}

export function clearAllReplays(): void {
  saveAllReplays([]);
}

export function exportReplayToJson(replay: ReplayRecord): string {
  return JSON.stringify(replay, null, 2);
}

export function importReplayFromJson(json: string): ReplayRecord | null {
  try {
    const data = JSON.parse(json);
    if (
      data.id &&
      data.levelId &&
      data.levelSnapshot &&
      data.program &&
      Array.isArray(data.snapshots)
    ) {
      return data as ReplayRecord;
    }
    return null;
  } catch {
    return null;
  }
}

export function downloadReplay(replay: ReplayRecord): void {
  const json = exportReplayToJson(replay);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `replay_${replay.levelName.replace(/\s+/g, '_')}_${new Date(replay.createdAt).toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function shareReplay(replay: ReplayRecord): Promise<boolean> {
  const json = exportReplayToJson(replay);
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(json);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function toListData(r: ReplayRecord): ReplayListData {
  return {
    id: r.id,
    levelId: r.levelId,
    levelName: r.levelName,
    success: r.success,
    totalStars: r.totalStars,
    starsCollected: r.starsCollected,
    steps: r.steps,
    createdAt: r.createdAt,
    duration: r.duration,
    snapshotCount: r.snapshots.length,
  };
}

export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
