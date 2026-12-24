import { describe, expect, test } from 'vitest';
import { insertFrames, isBlank, orderedFrames, removeClip, resizeClip, withCues } from './clips';
import { createFrame, createProject } from './frames';
import type { AudioTrack, Frame, Project } from './types';
import { DEFAULT_SIZE } from './types';

const GRID = { cols: 3, rows: 5, ...DEFAULT_SIZE };
const named = (id: string): Frame => ({ ...createFrame(GRID), id });
const audio = (beatsMs: number[], durationMs = 10_000): AudioTrack => ({
	id: 't',
	name: 'a.mp3',
	durationMs,
	trimStartMs: 0,
	beatsMs
});

function project(
	cues: readonly (readonly [number, string])[],
	patch: Partial<Project> = {}
): Project {
	const ids = [...new Set(cues.map(([, id]) => id))];
	return {
		...createProject(GRID),
		frames: ids.map(named),
		cues: cues.map(([timeMs, frameId], i) => ({ id: `c${i}`, timeMs, frameId })),
		...patch
	};
}
const layout = ({ cues }: Project) => cues.map((c) => [Math.round(c.timeMs), c.frameId]);

describe('insertFrames', () => {
	test('appends each frame a second apart when there is no audio', () => {
		const next = insertFrames(project([[0, 'a']]), [named('b'), named('c')]);

		expect(layout(next)).toEqual([
			[0, 'a'],
			[1000, 'b'],
			[2000, 'c']
		]);
	});

	test('appends on the next beat when there is audio', () => {
		const next = insertFrames(project([[0, 'a']], { audio: audio([300, 800]) }), [
			named('b'),
			named('c')
		]);

		expect(layout(next)).toEqual([
			[0, 'a'],
			[300, 'b'],
			[800, 'c']
		]);
	});

	test('makes the video longer when the end is reached', () => {
		const next = insertFrames(
			project(
				[
					[0, 'a'],
					[1000, 'b']
				],
				{ durationMs: 1500 }
			),
			[named('c')]
		);

		expect(layout(next).at(-1)).toEqual([2000, 'c']);
		expect(next.durationMs).toBe(3000);
	});

	test('splits the last clip when the video cannot get longer', () => {
		const start = project(
			[
				[0, 'a'],
				[1000, 'b']
			],
			{ durationMs: 2000, audio: audio([], 2000) }
		);

		expect(layout(insertFrames(start, [named('c')])).at(-1)).toEqual([1500, 'c']);
	});

	test('puts a frame between its source and the next clip', () => {
		const next = insertFrames(
			project([
				[0, 'a'],
				[1000, 'b']
			]),
			[named('copy')],
			'c0'
		);

		expect(layout(next)).toEqual([
			[0, 'a'],
			[500, 'copy'],
			[1000, 'b']
		]);
	});

	test('joins the cycle of a filled timeline without moving any cut', () => {
		const filled = project([
			[0, 'a'],
			[500, 'b'],
			[1000, 'a'],
			[1500, 'b']
		]);

		expect(layout(insertFrames(filled, [named('c')]))).toEqual([
			[0, 'a'],
			[500, 'b'],
			[1000, 'c'],
			[1500, 'a']
		]);
		expect(layout(insertFrames(filled, [named('c')], 'c0'))).toEqual([
			[0, 'a'],
			[500, 'c'],
			[1000, 'b'],
			[1500, 'a']
		]);
	});
});

describe('removeClip', () => {
	test('removes the clip and its frame once nothing else uses it', () => {
		const next = removeClip(
			project([
				[0, 'a'],
				[500, 'b'],
				[900, 'a']
			]),
			'c1'
		);

		expect(layout(next)).toEqual([
			[0, 'a'],
			[900, 'a']
		]);
		expect(next.frames.map((f) => f.id)).toEqual(['a']);
	});

	test('moves the next clip to the start when the first is removed', () => {
		expect(
			layout(
				removeClip(
					project([
						[0, 'a'],
						[500, 'b']
					]),
					'c0'
				)
			)
		).toEqual([[0, 'b']]);
	});

	test('leaves a blank frame when the only clip is removed', () => {
		const next = removeClip(project([[0, 'a']]), 'c0');

		expect(isBlank(next)).toBe(true);
		expect(next.frames[0].id).not.toBe('a');
	});
});

test('frames are ordered by first appearance, with unplaced ones last', () => {
	const start = project([
		[0, 'b'],
		[500, 'a']
	]);
	const frames = [named('x'), named('a'), named('b')];

	expect(orderedFrames({ ...start, frames }).map((f) => f.id)).toEqual(['b', 'a', 'x']);
});

test('withCues drops only frames that lost their last cue', () => {
	const start = project([
		[0, 'a'],
		[500, 'b']
	]);
	const next = withCues({ ...start, frames: [...start.frames, named('unplaced')] }, [
		start.cues[0]
	]);

	expect(next.frames.map((f) => f.id)).toEqual(['a', 'unplaced']);
});

describe('resizeClip', () => {
	const start = project([
		[0, 'a'],
		[1000, 'b'],
		[2000, 'c']
	]);

	test('moves only the cut at the dragged edge', () => {
		expect(layout(resizeClip(start, 'c1', 'start', 600))).toEqual([
			[0, 'a'],
			[600, 'b'],
			[2000, 'c']
		]);
		expect(layout(resizeClip(start, 'c1', 'end', 2500))).toEqual([
			[0, 'a'],
			[1000, 'b'],
			[2500, 'c']
		]);
	});

	test('never swallows a neighbouring clip', () => {
		expect(layout(resizeClip(start, 'c1', 'start', -500))[1][0]).toBeGreaterThan(0);
		expect(layout(resizeClip(start, 'c1', 'start', 9000))[1][0]).toBeLessThan(2000);
		expect(resizeClip(start, 'c1', 'end', 0).cues).toHaveLength(3);
	});

	test('leaves the outer edges of the video alone', () => {
		expect(resizeClip(start, 'c0', 'start', 500)).toBe(start);
		expect(resizeClip(start, 'c2', 'end', 500)).toBe(start);
	});
});

test('extending the video for a new clip does not bring back hidden clips', () => {
	const shortened = project(
		[
			[0, 'a'],
			[1500, 'hidden']
		],
		{ durationMs: 1000 }
	);

	expect(layout(insertFrames(shortened, [named('b')]))).toEqual([
		[0, 'a'],
		[1000, 'b']
	]);
});

test('adding to a repeating timeline that is no longer a cycle leaves other clips alone', () => {
	const uneven = project([
		[0, 'a'],
		[1000, 'c'],
		[1500, 'a'],
		[2000, 'b'],
		[2500, 'c']
	]);

	expect(layout(insertFrames(uneven, [named('copy')], 'c0'))).toEqual([
		[0, 'a'],
		[500, 'copy'],
		[1000, 'c'],
		[1500, 'a'],
		[2000, 'b'],
		[2500, 'c']
	]);
});
