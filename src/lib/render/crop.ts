import type { Grid, Rect } from '../project/types';

export const tileAspect = ({ cols, rows, width, height }: Grid): number =>
	width / cols / (height / rows);

/** Largest centred region of an image that fills the target shape. */
export function coverCrop(imageAspect: number, targetAspect: number): Rect {
	if (imageAspect > targetAspect) {
		const width = targetAspect / imageAspect;
		return { x: (1 - width) / 2, y: 0, width, height: 1 };
	}
	const height = imageAspect / targetAspect;
	return { x: 0, y: (1 - height) / 2, width: 1, height };
}

/** Splits one image across the bounding box of the selected tiles. */
export function spreadCrops(
	imageAspect: number,
	indices: readonly number[],
	grid: Grid
): ReadonlyMap<number, Rect> {
	if (indices.length === 0) return new Map();

	const cells = indices.map((index) => ({
		index,
		col: index % grid.cols,
		row: Math.floor(index / grid.cols)
	}));
	const left = Math.min(...cells.map((c) => c.col));
	const top = Math.min(...cells.map((c) => c.row));
	const cols = Math.max(...cells.map((c) => c.col)) - left + 1;
	const rows = Math.max(...cells.map((c) => c.row)) - top + 1;
	const whole = coverCrop(imageAspect, (tileAspect(grid) * cols) / rows);
	const width = whole.width / cols;
	const height = whole.height / rows;

	return new Map(
		cells.map(({ index, col, row }) => [
			index,
			{
				x: whole.x + (col - left) * width,
				y: whole.y + (row - top) * height,
				width,
				height
			}
		])
	);
}
