import { coverCrop, spreadCrops, tileAspect } from '../render/crop';
import type { Asset, Frame, Grid, Rect, Tile } from './types';

const mapTiles = (frame: Frame, update: (tile: Tile, index: number) => Tile): Frame => ({
	...frame,
	tiles: frame.tiles.map(update)
});

const isSameRect = (a: Rect, b: Rect): boolean =>
	a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** Whether two tiles look the same. */
export const isSameTile = (a: Tile, b: Tile): boolean =>
	a === b ||
	(a.background === b.background &&
		a.dim === b.dim &&
		a.assetId === b.assetId &&
		(a.assetId === null || isSameRect(a.crop, b.crop)));

export function updateTiles(frame: Frame, indices: readonly number[], patch: Partial<Tile>): Frame {
	const selected = new Set(indices);
	return mapTiles(frame, (tile, i) => (selected.has(i) ? { ...tile, ...patch } : tile));
}

/** Shows the same image in every selected tile. */
export function repeatImage(
	frame: Frame,
	indices: readonly number[],
	asset: Asset,
	grid: Grid
): Frame {
	const crop = coverCrop(asset.width / asset.height, tileAspect(grid));
	return updateTiles(frame, indices, { assetId: asset.id, crop });
}

/** Shows one image across all selected tiles. */
export function spreadImage(
	frame: Frame,
	indices: readonly number[],
	asset: Asset,
	grid: Grid
): Frame {
	const crops = spreadCrops(asset.width / asset.height, indices, grid);
	return mapTiles(frame, (tile, i) => {
		const crop = crops.get(i);
		return crop ? { ...tile, assetId: asset.id, crop } : tile;
	});
}

/** Moves tile contents: each key receives the tile currently at its value. */
function rearrange(frame: Frame, sourceByTarget: ReadonlyMap<number, number>): Frame {
	return mapTiles(frame, (tile, i) => frame.tiles[sourceByTarget.get(i) ?? i] ?? tile);
}

export const swapTiles = (frame: Frame, a: number, b: number): Frame =>
	rearrange(
		frame,
		new Map([
			[a, b],
			[b, a]
		])
	);

function shuffled<T>(items: readonly T[], random: () => number): readonly T[] {
	return items.reduceRight<readonly T[]>((order, _, i) => {
		const j = Math.floor(random() * (i + 1));
		return order.with(i, order[j]).with(j, order[i]);
	}, items);
}

export function shuffleTiles(
	frame: Frame,
	indices: readonly number[],
	random: () => number = Math.random
): Frame {
	const sources = shuffled(indices, random);
	return rearrange(frame, new Map(indices.map((target, i) => [target, sources[i]])));
}

/**
 * Puts one whole image in each given tile. Images are dealt like cards, so all are used before
 * any repeats, and a tile gets a different image from the one it has whenever possible.
 */
export function randomImages(
	frame: Frame,
	indices: readonly number[],
	pool: readonly Asset[],
	grid: Grid,
	random: () => number = Math.random
): Frame {
	if (pool.length === 0) return frame;
	let deck: readonly Asset[] = [];
	const dealt = new Map<number, Asset>();
	for (const index of indices) {
		if (deck.length === 0) deck = shuffled(pool, random);
		const card = deck.find(({ id }) => id !== frame.tiles[index].assetId) ?? deck[0];
		deck = deck.filter((asset) => asset !== card);
		dealt.set(index, card);
	}
	return mapTiles(frame, (tile, i) => {
		const asset = dealt.get(i);
		if (!asset) return tile;
		const crop = coverCrop(asset.width / asset.height, tileAspect(grid));
		return { ...tile, assetId: asset.id, crop };
	});
}
