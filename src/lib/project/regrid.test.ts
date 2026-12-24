import { describe, expect, test } from 'vitest';
import { tileAspect } from '../render/crop';
import { createFrame } from './frames';
import { regridFrame } from './regrid';
import { repeatImage, spreadImage, swapTiles, updateTiles } from './tiles';
import type { Asset } from './types';
import { DEFAULT_SIZE } from './types';

const FROM = { cols: 2, rows: 2, ...DEFAULT_SIZE };
const TO = { cols: 4, rows: 4, ...DEFAULT_SIZE };
const ASSET: Asset = { id: 'run', name: 'run.jpg', width: 1080, height: 1920 };
const ALL = [0, 1, 2, 3];

test('re-cuts an image to the new grid and keeps the frame id', () => {
	const frame = spreadImage(createFrame(FROM), ALL, ASSET, FROM);
	const next = regridFrame(frame, FROM, TO, [ASSET]);

	expect(next.id).toBe(frame.id);
	expect(next.tiles).toHaveLength(16);
	expect(next.tiles[15].crop).toEqual({ x: 0.75, y: 0.75, width: 0.25, height: 0.25 });
});

test('carries tile effects over to the same area', () => {
	const next = regridFrame(updateTiles(createFrame(FROM), [1], { dim: 0.5 }), FROM, TO, []);

	expect(next.tiles.flatMap((t, i) => (t.dim > 0 ? [i] : []))).toEqual([2, 3, 6, 7]);
});

test('re-crops an image without stretching it when the video changes shape', () => {
	const square = { ...FROM, width: 1080, height: 1080 };
	const frame = spreadImage(createFrame(FROM), ALL, ASSET, FROM);
	const { crop } = regridFrame(frame, FROM, square, [ASSET]).tiles[0];

	const cropAspect = (crop.width * ASSET.width) / (crop.height * ASSET.height);
	expect(cropAspect).toBeCloseTo(1);
});

describe('tiles that are not one image spread over the frame', () => {
	const SMALLER = { ...FROM, width: 720, height: 1280 };
	const WIDE: Asset = { ...ASSET, width: 1600, height: 900 };

	test('keep showing a whole image each', () => {
		const frame = repeatImage(createFrame(FROM), ALL, WIDE, FROM);

		expect(regridFrame(frame, FROM, SMALLER, [WIDE]).tiles).toEqual(frame.tiles);
		expect(regridFrame(frame, FROM, TO, [WIDE]).tiles[5].crop).toEqual(frame.tiles[0].crop);
	});

	test('keep their shuffled order when only the video size changes', () => {
		const spread = spreadImage(createFrame(FROM), ALL, ASSET, FROM);
		const mixed = swapTiles(spread, 0, 3);

		const crops = regridFrame(mixed, FROM, SMALLER, [ASSET]).tiles.map((t) => t.crop);
		expect(crops).toEqual(mixed.tiles.map((t) => t.crop));
	});

	test('divide an image spread over some of the tiles', () => {
		const frame = spreadImage(createFrame(FROM), [0, 1], ASSET, FROM);
		const { x, y, width, height } = frame.tiles[1].crop;
		const { crop } = regridFrame(frame, FROM, TO, [ASSET]).tiles[7];

		expect(crop.x).toBeCloseTo(x + width / 2);
		expect(crop.y).toBeCloseTo(y + height / 2);
		expect(crop.width).toBeCloseTo(width / 2);
		expect(crop.height).toBeCloseTo(height / 2);
	});

	test.each([
		{ cols: 1, rows: 1, width: 1080, height: 1920 },
		{ cols: 3, rows: 5, width: 1920, height: 1080 },
		{ cols: 7, rows: 2, width: 600, height: 600 }
	])('are never stretched or cut outside the image ($cols × $rows)', (to) => {
		const frame = swapTiles(spreadImage(createFrame(FROM), ALL, WIDE, FROM), 0, 3);

		for (const { crop } of regridFrame(frame, FROM, to, [WIDE]).tiles) {
			const aspect = (crop.width * WIDE.width) / (crop.height * WIDE.height);
			expect(aspect).toBeCloseTo(tileAspect(to), 5);
			expect(Math.min(crop.x, crop.y)).toBeGreaterThanOrEqual(0);
			expect(Math.max(crop.x + crop.width, crop.y + crop.height)).toBeLessThanOrEqual(1 + 1e-9);
		}
	});
});
