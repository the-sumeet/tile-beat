import type { Frame, Grid, Tile } from '../project/types';

export type AssetImages = ReadonlyMap<string, ImageBitmap>;

interface Box {
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}

function drawTile(
	ctx: CanvasRenderingContext2D,
	tile: Tile,
	{ x, y, width, height }: Box,
	images: AssetImages
): void {
	if (tile.background === null) {
		ctx.clearRect(x, y, width, height);
	} else {
		ctx.fillStyle = tile.background;
		ctx.fillRect(x, y, width, height);
	}

	const image = tile.assetId === null ? undefined : images.get(tile.assetId);
	if (image) {
		const { crop } = tile;
		ctx.drawImage(
			image,
			crop.x * image.width,
			crop.y * image.height,
			crop.width * image.width,
			crop.height * image.height,
			x,
			y,
			width,
			height
		);
	}
	if (tile.dim > 0) {
		ctx.fillStyle = `rgb(0 0 0 / ${tile.dim})`;
		ctx.fillRect(x, y, width, height);
	}
}

/** Whole-pixel start and length of one tile. Neighbours share an edge, so no seams show. */
function span(index: number, count: number, total: number): readonly [number, number] {
	const start = Math.round((index * total) / count);
	return [start, Math.round(((index + 1) * total) / count) - start];
}

/** Draws a frame at the grid's size. Pass a grid with a smaller size for a thumbnail. */
export function renderFrame(
	ctx: CanvasRenderingContext2D,
	frame: Frame,
	{ cols, rows, width: totalWidth, height: totalHeight }: Grid,
	images: AssetImages
): void {
	for (const [i, tile] of frame.tiles.entries()) {
		const [x, width] = span(i % cols, cols, totalWidth);
		const [y, height] = span(Math.floor(i / cols), rows, totalHeight);
		drawTile(ctx, tile, { x, y, width, height }, images);
	}
}
