import { DEFAULT_DURATION_MS, type Frame, type Grid, type Project, type Tile } from './types';

const EMPTY_TILE: Tile = {
	background: null,
	assetId: null,
	crop: { x: 0, y: 0, width: 1, height: 1 },
	dim: 0
};

export const createFrame = ({ cols, rows }: Pick<Grid, 'cols' | 'rows'>): Frame => ({
	id: crypto.randomUUID(),
	tiles: Array.from({ length: cols * rows }, () => EMPTY_TILE)
});

export function createProject(grid: Grid): Project {
	const frame = createFrame(grid);
	return {
		id: crypto.randomUUID(),
		grid,
		frames: [frame],
		cues: [{ id: crypto.randomUUID(), timeMs: 0, frameId: frame.id }],
		assets: [],
		audio: null,
		durationMs: DEFAULT_DURATION_MS
	};
}

function indexOfFrame(project: Project, frameId: string): number {
	const index = project.frames.findIndex((frame) => frame.id === frameId);
	if (index === -1) throw new Error(`Unknown frame: ${frameId}`);
	return index;
}

export const replaceFrame = (project: Project, frame: Frame): Project => ({
	...project,
	frames: project.frames.with(indexOfFrame(project, frame.id), frame)
});
