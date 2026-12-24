import { expect, test } from 'vitest';
import { createProject } from './frames';
import { upgradeProject } from './legacy';
import { updateTiles } from './tiles';
import { DEFAULT_SIZE, type Grid } from './types';

test('old default grey becomes transparent, and chosen colours stay', () => {
	const project = createProject({ cols: 1, rows: 2, ...DEFAULT_SIZE });
	const [frame] = project.frames;
	const grey = updateTiles(frame, [0], { background: '#18181b' });
	const saved = { ...project, frames: [updateTiles(grey, [1], { background: '#ff0000' })] };

	const backgrounds = upgradeProject(saved).frames[0].tiles.map((t) => t.background);

	expect(backgrounds).toEqual([null, '#ff0000']);
});

test('projects saved before sizes existed open at the default size', () => {
	const project = createProject({ cols: 3, rows: 4, ...DEFAULT_SIZE });
	const saved = { ...project, grid: { cols: 3, rows: 4 } as Grid };

	expect(upgradeProject(saved).grid).toEqual({ cols: 3, rows: 4, width: 1080, height: 1920 });
});
