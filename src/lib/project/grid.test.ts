import { describe, expect, test } from 'vitest';
import {
	clampGrid,
	isSquareGrid,
	MAX_COLS,
	MAX_ROWS,
	MAX_SIDE,
	MIN_SIDE,
	squareGrid,
	tilesBetween
} from './grid';
import { DEFAULT_SIZE } from './types';

const grid = (cols: number, rows: number, width = 1080, height = 1920) => ({
	cols,
	rows,
	width,
	height
});

describe('squareGrid', () => {
	test.each([
		[1, 1080, 1920, 2],
		[3, 1080, 1920, 5],
		[4, 1080, 1920, 7],
		[9, 1080, 1920, 16],
		[30, 1080, 1920, 53],
		[4, 1080, 1080, 4],
		[4, 1920, 1080, 2],
		[1, 1920, 1080, 1]
	])('%i columns in %i × %i need %i rows', (cols, width, height, rows) => {
		expect(squareGrid(grid(cols, 1, width, height))).toEqual(grid(cols, rows, width, height));
	});

	test('uses fewer columns when a tall video would need too many rows', () => {
		const { cols, rows } = squareGrid(grid(MAX_COLS, 1, 500, 2000));

		expect({ cols, rows }).toEqual({ cols: 15, rows: MAX_ROWS });
	});
});

test('recognises the closest-to-square grid for the video shape', () => {
	expect(isSquareGrid(grid(4, 7))).toBe(true);
	expect(isSquareGrid(grid(3, 4))).toBe(false);
	expect(isSquareGrid(grid(4, 7, 1080, 1080))).toBe(false);
});

describe('video size', () => {
	test.each([
		[1281, 721, 1282, 722],
		[1, 99_999, MIN_SIDE, MAX_SIDE],
		[Number.NaN, 1080, MIN_SIDE, 1080]
	])('turns %d × %d into %d × %d', (width, height, expectedWidth, expectedHeight) => {
		expect(clampGrid(grid(3, 5, width, height))).toEqual(grid(3, 5, expectedWidth, expectedHeight));
	});
});

describe('clampGrid', () => {
	test.each([
		[
			{ cols: 0, rows: -3 },
			{ cols: 1, rows: 1 }
		],
		[
			{ cols: 4.6, rows: 7.2 },
			{ cols: 5, rows: 7 }
		],
		[
			{ cols: 999, rows: 999 },
			{ cols: MAX_COLS, rows: MAX_ROWS }
		],
		[
			{ cols: Number.NaN, rows: Number.NaN },
			{ cols: 1, rows: 1 }
		]
	])('turns %o into %o', (input, expected) => {
		expect(clampGrid({ ...input, ...DEFAULT_SIZE })).toEqual({ ...expected, ...DEFAULT_SIZE });
	});
});

describe('tilesBetween', () => {
	test('includes every tile along a straight or diagonal path', () => {
		expect(tilesBetween(0, 3, 4)).toEqual([0, 1, 2, 3]);
		expect(tilesBetween(0, 10, 4)).toEqual([0, 5, 10]);
		expect(tilesBetween(12, 0, 4)).toEqual([12, 8, 4, 0]);
	});

	test('never jumps further than a neighbouring tile', () => {
		const path = tilesBetween(1, 58, 10);
		const steps = path.slice(1).map((tile, i) => {
			const previous = path[i];
			return Math.max(
				Math.abs((tile % 10) - (previous % 10)),
				Math.abs(Math.floor(tile / 10) - Math.floor(previous / 10))
			);
		});

		expect(new Set(steps)).toEqual(new Set([1]));
	});

	test('is a single tile when the pointer has not left it', () => {
		expect(tilesBetween(7, 7, 4)).toEqual([7]);
	});
});
