import { DEFAULT_SIZE, type Grid } from './types';

/** Enough rows for square tiles at the most columns in a Reel. */
export const MAX_COLS = 30;
export const MAX_ROWS = 60;
/** Video sides in pixels. The upper limit is the long side of 4K. */
export const MIN_SIDE = 240;
export const MAX_SIDE = 3840;

const clampCount = (value: number, max: number): number =>
	Number.isNaN(value) ? 1 : Math.min(max, Math.max(1, Math.round(value)));

/** H.264 video needs even sides. */
const clampSide = (value: number): number =>
	Number.isNaN(value)
		? MIN_SIDE
		: Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.round(value / 2) * 2));

export const clampGrid = ({ cols, rows, width, height }: Grid): Grid => ({
	cols: clampCount(cols, MAX_COLS),
	rows: clampCount(rows, MAX_ROWS),
	width: clampSide(width),
	height: clampSide(height)
});

/**
 * Picks the row count that brings tiles closest to square, as few sizes divide exactly. A very
 * tall video gets fewer columns, so that its rows stay within the limit.
 */
export function squareGrid(grid: Grid): Grid {
	const ratio = grid.height / grid.width;
	const cols = clampCount(Math.min(grid.cols, Math.floor(MAX_ROWS / ratio)), MAX_COLS);
	return { ...grid, cols, rows: clampCount(cols * ratio, MAX_ROWS) };
}

export const isSameGrid = (a: Grid, b: Grid): boolean =>
	a.cols === b.cols && a.rows === b.rows && a.width === b.width && a.height === b.height;

export const isSquareGrid = (grid: Grid): boolean => isSameGrid(grid, squareGrid(grid));

export const DEFAULT_GRID: Grid = squareGrid({ cols: 3, rows: 1, ...DEFAULT_SIZE });

/** Every tile on a straight line, so that a fast drag leaves no gaps. */
export function tilesBetween(from: number, to: number, cols: number): readonly number[] {
	const [fromCol, fromRow] = [from % cols, Math.floor(from / cols)];
	const [across, down] = [(to % cols) - fromCol, Math.floor(to / cols) - fromRow];
	const steps = Math.max(Math.abs(across), Math.abs(down));
	return Array.from({ length: steps + 1 }, (_, i) => {
		const progress = steps === 0 ? 0 : i / steps;
		const col = fromCol + Math.round(across * progress);
		return (fromRow + Math.round(down * progress)) * cols + col;
	});
}
