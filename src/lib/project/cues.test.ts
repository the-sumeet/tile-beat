import { describe, expect, test } from 'vitest';
import { addCue, cueAt } from './cues';
import type { Cue } from './types';

const START: Cue = { id: 's', timeMs: 0, frameId: 'a' };
const LATER: Cue = { id: 'l', timeMs: 500, frameId: 'b' };
const CUES = [START, LATER];

describe('cues', () => {
	test('a cue becomes active exactly at its time', () => {
		expect(cueAt(CUES, 499.9)?.id).toBe('s');
		expect(cueAt(CUES, 500)?.id).toBe('l');
		expect(cueAt(CUES, 9999)?.id).toBe('l');
	});

	test('adds a cue in time order on a whole video frame', () => {
		const next = addCue(CUES, 'c', 251);

		expect(next.map((c) => c.frameId)).toEqual(['a', 'c', 'b']);
		expect((next[1].timeMs * 30) / 1000).toBeCloseTo(8);
	});

	test('adding on an occupied video frame replaces that cue', () => {
		expect(addCue(CUES, 'c', 505).map((c) => c.frameId)).toEqual(['a', 'c']);
	});
});
