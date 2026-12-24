import { describe, expect, test } from 'vitest';
import { autoFill } from './auto-fill';
import { mergeBeats, toggleBeat } from './beats';
import { snapTime } from './snap';

describe('snapTime', () => {
	test('jumps to the nearest beat within range', () => {
		expect(snapTime(480, [0, 500, 1000], 50)).toBe(500);
	});

	test('leaves the time alone when no beat is close', () => {
		expect(snapTime(700, [0, 500, 1000], 50)).toBe(700);
		expect(snapTime(700, [], 50)).toBe(700);
	});
});

describe('toggleBeat', () => {
	test('adds a beat in order, and removes one that is already close', () => {
		expect(toggleBeat({ beatsMs: [100, 900] }, 500).beatsMs).toEqual([100, 500, 900]);
		expect(toggleBeat({ beatsMs: [100, 500, 900] }, 510).beatsMs).toEqual([100, 900]);
	});

	test('beats marked or removed by hand survive a new detection', () => {
		const added = toggleBeat({ beatsMs: [100, 900] }, 500);
		const edited = toggleBeat(added, 900);

		expect(mergeBeats([110, 300, 905], edited)).toEqual([110, 300, 500]);
	});

	test('marking and removing the same beat leaves only detected ones', () => {
		const added = toggleBeat({ beatsMs: [100] }, 500);

		expect(mergeBeats([100, 900], toggleBeat(added, 500))).toEqual([100, 900]);
	});

	test('a detected beat next to a marked one is not doubled', () => {
		const marked = toggleBeat({ beatsMs: [] }, 500);

		expect(mergeBeats([480, 900], marked)).toEqual([500, 900]);
	});
});

describe('autoFill', () => {
	const summary = (cues: ReturnType<typeof autoFill>) =>
		cues.map((c) => [Math.round(c.timeMs), c.frameId]);

	test('cycles frames across beats', () => {
		expect(summary(autoFill(['a', 'b'], [500, 1000, 1500], 1, 2000))).toEqual([
			[0, 'a'],
			[500, 'b'],
			[1000, 'a'],
			[1500, 'b']
		]);
	});

	test('uses every second beat when asked', () => {
		const cues = autoFill(['a', 'b'], [500, 1000, 1500, 2000], 2, 3000);

		expect(summary(cues)).toEqual([
			[0, 'a'],
			[500, 'b'],
			[1500, 'a']
		]);
	});

	test('ignores beats outside the video and does not double up at zero', () => {
		expect(summary(autoFill(['a', 'b'], [-200, 0, 500, 5000], 1, 1000))).toEqual([
			[0, 'a'],
			[500, 'b']
		]);
	});

	test('rejects an empty frame list', () => {
		expect(() => autoFill([], [500], 1, 1000)).toThrow(/frame/);
	});
});
