import { describe, expect, test } from 'vitest';
import { createFrame } from '../project/frames';
import { MAX_COLS, MAX_ROWS } from '../project/grid';
import { updateTiles } from '../project/tiles';
import { renderFrame } from './render-frame';
import { DEFAULT_SIZE } from '../project/types';

const GRID = { cols: 3, rows: 4, ...DEFAULT_SIZE };
const IMAGE = { width: 200, height: 100 } as ImageBitmap;

/** Records drawing calls along with the fill in effect. */
function recorder() {
	const calls: unknown[][] = [];
	const ctx = {
		fillStyle: '',
		fillRect(...box: number[]) {
			calls.push(['fill', this.fillStyle, ...box]);
		},
		clearRect: (...box: number[]) => calls.push(['clear', '', ...box]),
		drawImage: (...args: unknown[]) => calls.push(['image', ...args])
	};
	return { calls, ctx: ctx as unknown as CanvasRenderingContext2D };
}

describe('renderFrame', () => {
	test('fills the whole output with whole-pixel tiles', () => {
		const { calls, ctx } = recorder();
		renderFrame(ctx, createFrame(GRID), GRID, new Map());

		expect(calls).toHaveLength(12);
		expect(calls[11].slice(2)).toEqual([720, 1440, 360, 480]);
	});

	test('leaves tiles without a colour transparent', () => {
		const { calls, ctx } = recorder();
		renderFrame(ctx, createFrame(GRID), GRID, new Map());

		expect(calls.every(([kind]) => kind === 'clear')).toBe(true);
	});

	test('draws the cropped image, then dims', () => {
		const { calls, ctx } = recorder();
		const crop = { x: 0.5, y: 0, width: 0.5, height: 1 };
		const patch = { assetId: 'run', crop, dim: 0.5 };
		renderFrame(ctx, updateTiles(createFrame(GRID), [0], patch), GRID, new Map([['run', IMAGE]]));

		expect(calls[1]).toEqual(['image', IMAGE, 100, 0, 100, 100, 0, 0, 360, 480]);
		expect(calls[2].slice(0, 2)).toEqual(['fill', 'rgb(0 0 0 / 0.5)']);
	});

	test('shows the background when an image is missing', () => {
		const { calls, ctx } = recorder();
		const frame = updateTiles(createFrame(GRID), [0], {
			assetId: 'gone',
			background: '#112233'
		});
		renderFrame(ctx, frame, GRID, new Map());

		expect(calls[0].slice(0, 2)).toEqual(['fill', '#112233']);
		expect(calls.some(([kind]) => kind === 'image')).toBe(false);
	});

	test.each([
		{ width: 1080, height: 1920 },
		{ width: 108, height: 192 }
	])('covers $width × $height exactly, for every allowed grid', (size) => {
		for (let cols = 1; cols <= MAX_COLS; cols++) {
			for (let rows = 1; rows <= MAX_ROWS; rows++) {
				const { calls, ctx } = recorder();
				renderFrame(ctx, createFrame({ cols, rows }), { cols, rows, ...size }, new Map());
				const boxes = calls.map((call) => call.slice(2) as [number, number, number, number]);

				// One check per grid, as there are hundreds of thousands of tiles in total.
				const misplaced = boxes.filter(([x, y, width, height], i) => {
					const right = i % cols === cols - 1 ? size.width : boxes[i + 1][0];
					const bottom = boxes[i + cols]?.[1] ?? size.height;
					const isWhole = [x, y, width, height].every(Number.isInteger);
					return !isWhole || x + width !== right || y + height !== bottom;
				});
				expect(misplaced).toEqual([]);
			}
		}
	});
});
