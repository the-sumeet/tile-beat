import { describe, expect, test } from 'vitest';
import { coverCrop, spreadCrops } from './crop';
import { DEFAULT_SIZE } from '../project/types';

const GRID = { cols: 3, rows: 4, ...DEFAULT_SIZE };

describe('coverCrop', () => {
	test('trims the sides of an image that is too wide', () => {
		expect(coverCrop(2, 1)).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 });
	});

	test('trims the top and bottom of an image that is too tall', () => {
		expect(coverCrop(0.5, 1)).toEqual({ x: 0, y: 0.25, width: 1, height: 0.5 });
	});
});

describe('spreadCrops', () => {
	test('covers the image without gaps between neighbouring tiles', () => {
		const crops = spreadCrops(9 / 16, [0, 1, 3, 4], GRID);
		const [a, b, c] = [crops.get(0)!, crops.get(1)!, crops.get(3)!];

		expect(a.x + a.width).toBeCloseTo(b.x);
		expect(a.y + a.height).toBeCloseTo(c.y);
	});

	test('uses the whole image when it matches the full canvas', () => {
		const crops = spreadCrops(
			9 / 16,
			Array.from({ length: 12 }, (_, i) => i),
			GRID
		);
		const last = crops.get(11)!;

		expect(crops.get(0)).toMatchObject({ x: 0, y: 0 });
		expect(last.x + last.width).toBeCloseTo(1);
		expect(last.y + last.height).toBeCloseTo(1);
	});

	test('returns crops only for selected tiles in a gappy selection', () => {
		expect([...spreadCrops(1, [0, 4], GRID).keys()]).toEqual([0, 4]);
	});

	test('returns nothing for an empty selection', () => {
		expect(spreadCrops(1, [], GRID).size).toBe(0);
	});
});
