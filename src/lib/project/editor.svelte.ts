import { autoFill } from '../timeline/auto-fill';
import type { AssetImages } from '../render/render-frame';
import {
	insertFrames,
	orderedFrames,
	removeClip,
	resizeClip,
	type ClipEdge,
	visibleBeats
} from './clips';
import { cueAt } from './cues';
import { createFrame, createProject, replaceFrame } from './frames';
import { clampGrid, DEFAULT_GRID } from './grid';
import { amend, commit, createHistory, redo, undo, type History } from './history';
import { regridFrame } from './regrid';
import { fromVideoFrame } from './time';
import {
	isSameTile,
	randomImages,
	repeatImage,
	shuffleTiles,
	spreadImage,
	swapTiles,
	updateTiles
} from './tiles';
import {
	MAX_DURATION_MS,
	type Asset,
	type AudioTrack,
	type Cue,
	type Frame,
	type Grid,
	type Project,
	type Tile
} from './types';

const MIN_DURATION_MS = 1000;

export type FillMode = 'repeat' | 'spread';
export type SelectionTool = 'brush' | 'eraser';

export interface ImportedAsset {
	readonly asset: Asset;
	readonly image: ImageBitmap;
}

/**
 * Reactive editor state. The clip under the playhead is the one being shown and edited.
 * All project changes go through the pure functions beside this class.
 */
export class Editor {
	#history = $state.raw(createHistory(createProject(DEFAULT_GRID)));
	#gesture: string | null = null;

	playheadMs = $state(0);
	// Maps here are replaced, never mutated, so plain ones are enough.
	/* eslint-disable svelte/prefer-svelte-reactivity */
	images = $state.raw<AssetImages>(new Map());
	selection = $state.raw<readonly number[]>([]);
	fillMode = $state<FillMode>('spread');
	/** Images ticked for random fill, by id. */
	picked = $state.raw<readonly string[]>([]);
	/** Whether touching a tile selects or deselects it. */
	tool = $state<SelectionTool>('brush');

	get project(): Project {
		return this.#history.present;
	}
	get canUndo(): boolean {
		return this.#history.past.length > 0;
	}
	get canRedo(): boolean {
		return this.#history.future.length > 0;
	}
	get currentCue(): Cue {
		const { cues } = this.project;
		return cueAt(cues, this.playheadMs) ?? cues[0];
	}
	get currentFrame(): Frame {
		return this.#frameOf(this.currentCue);
	}
	#frameOf(cue: Cue): Frame {
		const { frames } = this.project;
		return frames.find((frame) => frame.id === cue.frameId) ?? frames[0];
	}
	/** Selected tiles, or every tile when nothing is selected. */
	get targets(): readonly number[] {
		return this.selection.length > 0 ? this.selection : this.currentFrame.tiles.map((_, i) => i);
	}
	/** Picked images, or every image when none are picked. */
	get randomPool(): readonly Asset[] {
		const { assets } = this.project;
		const picked = assets.filter(({ id }) => this.picked.includes(id));
		return picked.length > 0 ? picked : assets;
	}
	/** Tiles that differ from the clip before the current one. */
	get changedTiles(): readonly number[] {
		const { cues } = this.project;
		const index = cues.indexOf(this.currentCue);
		if (index < 1) return [];
		const previous = this.#frameOf(cues[index - 1]);
		return this.currentFrame.tiles.flatMap((tile, i) =>
			isSameTile(tile, previous.tiles[i]) ? [] : [i]
		);
	}
	/** How many clips show the current frame. Editing it changes all of them. */
	get repeatCount(): number {
		return this.project.cues.filter((cue) => cue.frameId === this.currentCue.frameId).length;
	}
	get timelineBeats(): readonly number[] {
		return visibleBeats(this.project);
	}
	/** Frames that did not fit on the visible timeline. */
	get unplacedCount(): number {
		const { cues, frames, durationMs } = this.project;
		const placed = new Set(cues.filter((c) => c.timeMs < durationMs).map((c) => c.frameId));
		return frames.filter((frame) => !placed.has(frame.id)).length;
	}

	/** Changes sharing a gesture name merge into one undo step until `endGesture`. */
	#apply(next: Project, gesture: string | null = null): void {
		if (next === this.project) return;
		const continues = gesture !== null && gesture === this.#gesture;
		this.#history = continues ? amend(this.#history, next) : commit(this.#history, next);
		this.#gesture = gesture;
	}
	#editFrame(edit: (frame: Frame) => Frame, gesture?: string): void {
		this.#apply(replaceFrame(this.project, edit(this.currentFrame)), gesture);
	}
	endGesture(): void {
		this.#gesture = null;
	}
	undo(): void {
		this.#travel(undo(this.#history));
	}
	redo(): void {
		this.#travel(redo(this.#history));
	}
	#travel(history: History<Project>): void {
		this.endGesture();
		this.#history = history;
		const count = this.currentFrame.tiles.length;
		this.selection = this.selection.filter((i) => i < count);
		this.playheadMs = Math.min(this.playheadMs, this.lastMs);
	}

	setSelected(indices: readonly number[], isSelected: boolean): void {
		const changed = indices.filter((i) => this.selection.includes(i) !== isSelected);
		if (changed.length === 0) return;
		this.selection = isSelected
			? [...this.selection, ...changed]
			: this.selection.filter((i) => !changed.includes(i));
	}
	selectAll(): void {
		this.selection = this.currentFrame.tiles.map((_, i) => i);
	}
	clearSelection(): void {
		this.selection = [];
	}

	patchTiles(patch: Partial<Tile>, gesture?: string): void {
		this.#editFrame((frame) => updateTiles(frame, this.targets, patch), gesture);
	}
	fillWith(asset: Asset): void {
		const fill = this.fillMode === 'spread' ? spreadImage : repeatImage;
		this.#editFrame((frame) => fill(frame, this.targets, asset, this.project.grid));
	}
	setPicked(assetId: string, isPicked: boolean): void {
		const others = this.picked.filter((id) => id !== assetId);
		this.picked = isPicked ? [...others, assetId] : others;
	}
	clearPicked(): void {
		this.picked = [];
	}
	/** Gives each target tile its own image from the random pool. */
	fillRandomly(): void {
		const { grid } = this.project;
		this.#editFrame((frame) => randomImages(frame, this.targets, this.randomPool, grid));
	}
	shuffle(): void {
		this.#editFrame((frame) => shuffleTiles(frame, this.targets));
	}
	swapSelected(): void {
		if (this.selection.length !== 2) return;
		const [a, b] = this.selection;
		this.#editFrame((frame) => swapTiles(frame, a, b));
	}

	/** Adds images to the collection. Frames and the timeline stay as they are. */
	addAssets(imported: readonly ImportedAsset[]): void {
		if (imported.length === 0) return;
		this.images = new Map([
			...this.images,
			...imported.map(({ asset, image }) => [asset.id, image] as const)
		]);
		const assets = [...this.project.assets, ...imported.map(({ asset }) => asset)];
		this.#apply({ ...this.project, assets });
	}

	/** Moves to the next clip showing this frame, or the first one. */
	#goToFrame(frameId: string): void {
		const matches = this.project.cues.filter((cue) => cue.frameId === frameId);
		const cue = matches.find(({ timeMs }) => timeMs > this.playheadMs) ?? matches.at(0);
		if (cue) this.playheadMs = cue.timeMs;
	}
	/** Places a frame after the current clip and moves to it. */
	#insertClip(frame: Frame): void {
		this.#apply(insertFrames(this.project, [frame], this.currentCue.id));
		this.#goToFrame(frame.id);
	}
	duplicateClip(): void {
		this.#insertClip({ ...this.currentFrame, id: crypto.randomUUID() });
	}
	addBlankClip(): void {
		this.#insertClip(createFrame(this.project.grid));
	}
	removeClip(cueId: string = this.currentCue.id): void {
		this.#apply(removeClip(this.project, cueId));
	}
	resizeClip(cueId: string, edge: ClipEdge, timeMs: number, gesture?: string): void {
		this.#apply(resizeClip(this.project, cueId, edge, timeMs), gesture);
		// Keep the same clip under the playhead, so it stays selected and visible.
		const { cues, durationMs } = this.project;
		const index = cues.findIndex((cue) => cue.id === cueId);
		const endMs = Math.min(cues.at(index + 1)?.timeMs ?? durationMs, durationMs);
		const latest = endMs - fromVideoFrame(1);
		this.playheadMs = edge === 'start' ? cues[index].timeMs : Math.min(this.playheadMs, latest);
	}
	/** Cycles the clips over the beats, in the order they appear now. */
	fillBeats(every: number): void {
		const frames = orderedFrames(this.project);
		const ids = frames.map((frame) => frame.id);
		const cues = autoFill(ids, this.timelineBeats, every, this.project.durationMs);
		this.#apply({ ...this.project, frames, cues });
	}

	setAudio(audio: AudioTrack): void {
		const durationMs = Math.min(this.project.durationMs, audio.durationMs);
		this.#apply({ ...this.project, audio, durationMs });
	}
	patchAudio(patch: Partial<AudioTrack>, gesture?: string): void {
		const { audio } = this.project;
		if (audio) this.#apply({ ...this.project, audio: { ...audio, ...patch } }, gesture);
	}
	/** The last moment that still shows a picture. */
	get lastMs(): number {
		return this.project.durationMs - fromVideoFrame(1);
	}
	/** Clips past the end are hidden rather than removed, so lengthening brings them back. */
	setDuration(durationMs: number, gesture?: string): void {
		if (!Number.isFinite(durationMs)) return;
		const clamped = Math.min(MAX_DURATION_MS, Math.max(MIN_DURATION_MS, durationMs));
		this.#apply({ ...this.project, durationMs: clamped }, gesture);
		this.playheadMs = Math.min(this.playheadMs, this.lastMs);
	}
	/** Re-cuts every clip to the new grid and video size. */
	setGrid(size: Grid): void {
		const { grid, frames, assets } = this.project;
		const next = clampGrid(size);
		this.#apply({
			...this.project,
			grid: next,
			frames: frames.map((frame) => regridFrame(frame, grid, next, assets))
		});
		this.clearSelection();
	}

	/** Replaces everything, including undo history. */
	load(project: Project, images: AssetImages): void {
		this.#history = createHistory(project);
		this.images = images;
		this.clearSelection();
		this.playheadMs = 0;
	}
	/** Swaps in another project as one undoable step. */
	replaceProject(project: Project): void {
		this.#apply(project);
		this.clearSelection();
		this.playheadMs = 0;
	}
}
