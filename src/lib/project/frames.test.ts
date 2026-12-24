import { describe, expect, test } from 'vitest';
import { createProject, replaceFrame } from './frames';
import { DEFAULT_SIZE } from './types';

describe('project frames', () => {
	test('starts with one frame placed at zero', () => {
		const project = createProject({ cols: 3, rows: 4, ...DEFAULT_SIZE });

		expect(project.frames[0].tiles).toHaveLength(12);
		expect(project.cues).toMatchObject([{ timeMs: 0, frameId: project.frames[0].id }]);
	});

	test('replaces a frame by id', () => {
		const project = createProject({ cols: 3, rows: 4, ...DEFAULT_SIZE });
		const edited = { ...project.frames[0], tiles: [] };

		expect(replaceFrame(project, edited).frames[0]).toBe(edited);
	});

	test('rejects an unknown frame', () => {
		expect(() =>
			replaceFrame(createProject({ cols: 3, rows: 4, ...DEFAULT_SIZE }), { id: 'nope', tiles: [] })
		).toThrow(/nope/);
	});
});
