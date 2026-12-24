import { describe, expect, test } from 'vitest';
import { createFrame } from './frames';
import {
	randomImages,
	repeatImage,
	shuffleTiles,
	spreadImage,
	swapTiles,
	updateTiles
} from './tiles';
import type { Asset } from './types';
import { DEFAULT_SIZE } from './types';

const GRID = { cols: 3, rows: 4, ...DEFAULT_SIZE };
const ASSET: Asset = { id: 'run', name: 'run.jpg', width: 1080, height: 1920 };
const numbered = () => {
	const frame = createFrame(GRID);
	return { ...frame, tiles: frame.tiles.map((t, i) => ({ ...t, background: `#${i}` })) };
};
const colours = (frame: { tiles: readonly { background: string | null }[] }) =>
	frame.tiles.map((t) => t.background);

describe('tile operations', () => {
	test('updates only selected tiles and leaves the original untouched', () => {
		const before = createFrame(GRID);
		const after = updateTiles(before, [1], { dim: 0.5 });

		expect(after.tiles[1].dim).toBe(0.5);
		expect(before.tiles[1].dim).toBe(0);
		expect(after.tiles[0]).toBe(before.tiles[0]);
	});

	test('repeat gives every tile the same crop, spread gives each its own', () => {
		const repeated = repeatImage(createFrame(GRID), [0, 1], ASSET, GRID);
		const spread = spreadImage(createFrame(GRID), [0, 1], ASSET, GRID);

		expect(repeated.tiles[0].crop).toEqual(repeated.tiles[1].crop);
		expect(spread.tiles[0].crop).not.toEqual(spread.tiles[1].crop);
		expect(spread.tiles[2].assetId).toBeNull();
	});

	test('swaps two tiles', () => {
		expect(colours(swapTiles(numbered(), 0, 2)).slice(0, 3)).toEqual(['#2', '#1', '#0']);
	});

	test('shuffles only selected tiles and keeps their contents', () => {
		const shuffled = colours(shuffleTiles(numbered(), [0, 1, 2], () => 0));

		expect(shuffled.slice(0, 3)).not.toEqual(['#0', '#1', '#2']);
		expect(shuffled.slice(0, 3).toSorted()).toEqual(['#0', '#1', '#2']);
		expect(shuffled.slice(3)).toEqual(colours(numbered()).slice(3));
	});
});

describe('random images', () => {
	const pool = ['a', 'b', 'c'].map((id): Asset => ({ ...ASSET, id }));
	const ids = (frame: { tiles: readonly { assetId: string | null }[] }) =>
		frame.tiles.map((t) => t.assetId);

	test('fills only the given tiles, each with a whole image', () => {
		const filled = randomImages(createFrame(GRID), [0, 5], pool, GRID);
		const whole = repeatImage(createFrame(GRID), [0], ASSET, GRID).tiles[0].crop;

		expect(ids(filled).flatMap((id, i) => (id === null ? [] : [i]))).toEqual([0, 5]);
		expect(filled.tiles[5].crop).toEqual(whole);
	});

	test('uses every image before repeating one', () => {
		const filled = ids(randomImages(createFrame(GRID), [0, 1, 2, 3, 4, 5], pool, GRID));

		expect(filled.slice(0, 3).toSorted()).toEqual(['a', 'b', 'c']);
		expect(filled.slice(3, 6).toSorted()).toEqual(['a', 'b', 'c']);
	});

	test.each([0, 0.5, 0.99])('changes a single tile every time (random = %d)', (value) => {
		const before = repeatImage(createFrame(GRID), [0], pool[1], GRID);

		expect(randomImages(before, [0], pool, GRID, () => value).tiles[0].assetId).not.toBe('b');
	});

	test('does nothing without images', () => {
		const frame = createFrame(GRID);

		expect(randomImages(frame, [0], [], GRID)).toBe(frame);
	});
});
