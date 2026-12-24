import { autoFill } from '../timeline/auto-fill';
import { createFrame, createProject } from './frames';
import { DEFAULT_GRID, squareGrid } from './grid';
import { updateTiles } from './tiles';
import { type Frame, type Project } from './types';

const PALETTE = ['#0f766e', '#f59e0b', '#e4e4e7', '#1e3a8a'] as const;
const COLS = 4;
const FRAME_COUNT = 4;
const STEP_MS = 500;
const DURATION_MS = 8000;

/** Colour-only frames that show the idea before any photos are added. */
export function createSampleProject(): Project {
	const grid = squareGrid({ ...DEFAULT_GRID, cols: COLS });
	const frames = Array.from({ length: FRAME_COUNT }, (_, step) =>
		createFrame(grid).tiles.reduce<Frame>((frame, _tile, i) => {
			const diagonal = (i % grid.cols) + Math.floor(i / grid.cols) + step;
			return updateTiles(frame, [i], { background: PALETTE[diagonal % PALETTE.length] });
		}, createFrame(grid))
	);
	const beats = Array.from({ length: DURATION_MS / STEP_MS }, (_, i) => i * STEP_MS);
	const ids = frames.map((frame) => frame.id);
	return {
		...createProject(grid),
		frames,
		cues: autoFill(ids, beats, 1, DURATION_MS),
		durationMs: DURATION_MS
	};
}
