import { describe, expect, test } from 'vitest';
import { buildVideoSchedule } from './schedule';
import type { Cue } from '../project/types';

const cue = (timeMs: number, frameId: string): Cue => ({
	id: `${frameId}@${timeMs}`,
	timeMs,
	frameId
});

describe('buildVideoSchedule', () => {
	test('produces one entry per video frame at a constant rate', () => {
		const schedule = buildVideoSchedule([cue(0, 'a')], 1000);

		expect(schedule).toHaveLength(30);
		expect(schedule[15].timestamp).toBeCloseTo(0.5);
	});

	test('holds a frame until the next cue and marks only the cuts', () => {
		const schedule = buildVideoSchedule([cue(0, 'a'), cue(500, 'b')], 1000);

		expect(schedule[14].frameId).toBe('a');
		expect(schedule[15].frameId).toBe('b');
		expect(schedule.flatMap((s, i) => (s.isCut ? [i] : []))).toEqual([0, 15]);
	});

	test('rounds a cue to its nearest video frame', () => {
		const schedule = buildVideoSchedule([cue(0, 'a'), cue(510, 'b')], 1000);

		expect(schedule.findIndex((s) => s.frameId === 'b')).toBe(15);
	});

	test('keeps the later cue when two land on the same video frame', () => {
		const schedule = buildVideoSchedule([cue(0, 'a'), cue(500, 'b'), cue(505, 'c')], 1000);

		expect(schedule[15].frameId).toBe('c');
	});

	test('accepts unsorted cues without mutating them', () => {
		const cues = Object.freeze([cue(500, 'b'), cue(0, 'a')]);

		expect(buildVideoSchedule(cues, 1000)[0].frameId).toBe('a');
	});

	test('rejects a timeline with nothing at the start', () => {
		expect(() => buildVideoSchedule([cue(500, 'b')], 1000)).toThrow(/start/);
	});

	test.each([0, -1, Number.NaN, 90_001])('rejects invalid duration %s', (durationMs) => {
		expect(() => buildVideoSchedule([cue(0, 'a')], durationMs)).toThrow(/duration/i);
	});
});
