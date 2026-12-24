import { describe, expect, test } from 'vitest';
import { analyseOnsets, pickBeats } from './detect-beats';

const RATE = 44_100;
const TOLERANCE_MS = 30;

/** Decaying clicks over a quiet hum, starting at 250 ms. */
function clickTrack(bpm: number, seconds: number): Float32Array {
	const period = 60 / bpm;
	return Float32Array.from({ length: RATE * seconds }, (_, i) => {
		const t = i / RATE;
		const sinceClick = (t - 0.25 + period) % period;
		const click = t >= 0.25 ? Math.exp(-sinceClick * 60) * Math.sin(2 * Math.PI * 900 * t) : 0;
		return 0.7 * click + 0.02 * Math.sin(2 * Math.PI * 110 * t);
	});
}

describe('beat detection', () => {
	test.each([90, 120, 174])('finds every click at %i BPM', (bpm) => {
		const beats = pickBeats(analyseOnsets(clickTrack(bpm, 8), RATE), 0.5);
		const expected = Array.from(
			{ length: Math.floor((7.75 * bpm) / 60) },
			(_, i) => 250 + (i * 60_000) / bpm
		);

		for (const time of expected) {
			const nearest = Math.min(...beats.map((beat) => Math.abs(beat - time)));
			expect(nearest).toBeLessThanOrEqual(TOLERANCE_MS);
		}
		expect(beats.length).toBeLessThanOrEqual(expected.length + 1);
	});

	test('finds nothing in silence or in a clip shorter than one window', () => {
		expect(pickBeats(analyseOnsets(new Float32Array(RATE), RATE), 1)).toEqual([]);
		expect(pickBeats(analyseOnsets(new Float32Array(10), RATE), 1)).toEqual([]);
	});

	test('higher sensitivity never finds fewer beats', () => {
		const samples = clickTrack(120, 6).map((v, i) => (Math.floor(i / RATE) % 2 ? v * 0.1 : v));
		const onsets = analyseOnsets(samples, RATE);

		expect(pickBeats(onsets, 1).length).toBeGreaterThanOrEqual(pickBeats(onsets, 0).length);
	});
});
