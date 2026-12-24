import { coverCrop, spreadCrops, tileAspect } from '../render/crop';
import { createFrame } from './frames';
import type { Asset, Frame, Grid, Rect } from './types';

/** Crops are fractions, so this only absorbs rounding errors. */
const CROP_TOLERANCE = 1e-6;

const isClose = (a: number, b: number): boolean => Math.abs(a - b) < CROP_TOLERANCE;

const isSameCrop = (a: Rect, b: Rect): boolean =>
	isClose(a.x, b.x) &&
	isClose(a.y, b.y) &&
	isClose(a.width, b.width) &&
	isClose(a.height, b.height);

/** Where a tile lies in the frame, as fractions of the frame. */
const placeOf = (index: number, { cols, rows }: Grid): Rect => ({
	x: (index % cols) / cols,
	y: Math.floor(index / cols) / rows,
	width: 1 / cols,
	height: 1 / rows
});

/** The old tile under the middle of a new one. */
function sourceIndex(place: Rect, from: Grid): number {
	const col = Math.floor((place.x + place.width / 2) * from.cols);
	const row = Math.floor((place.y + place.height / 2) * from.rows);
	return row * from.cols + col;
}

/** Centres a span of this length on `middle`, moved if needed to stay between 0 and 1. */
const startWithin = (middle: number, length: number): number =>
	Math.min(1 - length, Math.max(0, middle - length / 2));

/** The part of the image that continues what the old tile showed into the new tile's place. */
function continueCrop(crop: Rect, oldPlace: Rect, newPlace: Rect, aspect: number): Rect {
	const scaleX = crop.width / oldPlace.width;
	const scaleY = crop.height / oldPlace.height;
	const middleX = crop.x + (newPlace.x + newPlace.width / 2 - oldPlace.x) * scaleX;
	const middleY = crop.y + (newPlace.y + newPlace.height / 2 - oldPlace.y) * scaleY;
	const fullWidth = newPlace.width * scaleX;
	const fullHeight = newPlace.height * scaleY;
	// Trims to the new tile's shape, so nothing is stretched, and to the size of the image.
	const width = Math.min(fullWidth, fullHeight * aspect, 1, aspect);
	const height = width / aspect;
	return { x: startWithin(middleX, width), y: startWithin(middleY, height), width, height };
}

/** Re-cuts one image, knowing how it was laid out: spread over the frame, whole, or in pieces. */
function createRecut(asset: Asset, from: Grid, to: Grid) {
	const imageAspect = asset.width / asset.height;
	const everyTile = ({ cols, rows }: Grid) => Array.from({ length: cols * rows }, (_, i) => i);
	const oldSpread = spreadCrops(imageAspect, everyTile(from), from);
	const newSpread = spreadCrops(imageAspect, everyTile(to), to);
	const oldWhole = coverCrop(imageAspect, tileAspect(from));
	const newWhole = coverCrop(imageAspect, tileAspect(to));
	// Crops are fractions of the image, so its own shape is divided out.
	const cropAspect = tileAspect(to) / imageAspect;

	return (crop: Rect, oldIndex: number, newIndex: number): Rect => {
		const spread = oldSpread.get(oldIndex);
		if (spread && isSameCrop(crop, spread)) return newSpread.get(newIndex) ?? newWhole;
		if (isSameCrop(crop, oldWhole)) return newWhole;
		return continueCrop(crop, placeOf(oldIndex, from), placeOf(newIndex, to), cropAspect);
	};
}

const hasSameTiles = (from: Grid, to: Grid): boolean =>
	from.cols === to.cols && from.rows === to.rows && isClose(tileAspect(from), tileAspect(to));

/**
 * Re-cuts a frame to another grid. Each new tile takes its look from the old tile at the same
 * place, and shows the matching part of its image.
 */
export function regridFrame(frame: Frame, from: Grid, to: Grid, assets: readonly Asset[]): Frame {
	if (hasSameTiles(from, to)) return frame;

	const recuts = new Map(assets.map((asset) => [asset.id, createRecut(asset, from, to)]));
	const tiles = createFrame(to).tiles.map((_, i) => {
		const oldIndex = sourceIndex(placeOf(i, to), from);
		const source = frame.tiles[oldIndex];
		const recut = source.assetId === null ? undefined : recuts.get(source.assetId);
		return recut ? { ...source, crop: recut(source.crop, oldIndex, i) } : source;
	});
	return { ...frame, tiles };
}
