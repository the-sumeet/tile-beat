import { describe, expect, test } from 'vitest';
import { computePeaks, mixToMono, sliceSamples } from './samples';

describe('samples', () => {
	test('averages channels', () => {
		expect([...mixToMono([Float32Array.of(1, 0), Float32Array.of(0, 0.5)])]).toEqual([0.5, 0.25]);
	});

	test('reports the loudest sample in each bucket', () => {
		expect(computePeaks(Float32Array.of(0, -1, 0.5, 0.25), 0, 4, 2)).toEqual([1, 0.5]);
	});

	test('treats buckets past the end as silent', () => {
		expect(computePeaks(Float32Array.of(1, 1), 0, 4, 2)).toEqual([1, 0]);
	});

	test('slices a range and pads it with silence', () => {
		expect([...sliceSamples(Float32Array.of(1, 2, 3), 1, 4)]).toEqual([2, 3, 0, 0]);
	});
});
