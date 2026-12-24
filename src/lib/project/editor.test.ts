import { describe, expect, test } from 'vitest';
import { Editor, type ImportedAsset } from './editor.svelte';
import type { AudioTrack } from './types';

const image = (id: string): ImportedAsset => ({
	asset: { id, name: `${id}.jpg`, width: 1080, height: 1920 },
	image: {} as ImageBitmap
});
const TRACK: AudioTrack = {
	id: 't',
	name: 'a.mp3',
	durationMs: 4000,
	trimStartMs: 1000,
	beatsMs: [500, 1500, 2500]
};
const assetIds = (editor: Editor) =>
	editor.project.cues.map(
		({ frameId }) => editor.project.frames.find((f) => f.id === frameId)?.tiles[0].assetId
	);

/** Two clips, showing images a and b. */
function twoClips(): Editor {
	const editor = new Editor();
	editor.addAssets([image('a'), image('b')]);
	editor.fillWith(image('a').asset);
	editor.addBlankClip();
	editor.fillWith(image('b').asset);
	editor.playheadMs = 0;
	return editor;
}

test('adding images fills the collection and leaves the timeline alone', () => {
	const editor = new Editor();
	const { frames, cues } = editor.project;
	editor.addAssets([image('a'), image('b')]);

	expect(editor.project.assets.map(({ id }) => id)).toEqual(['a', 'b']);
	expect(editor.project.frames).toBe(frames);
	expect(editor.project.cues).toBe(cues);
});

describe('clips', () => {
	test('the playhead decides which frame is edited', () => {
		const editor = twoClips();
		editor.playheadMs = 1500;
		editor.patchTiles({ dim: 0.5 });

		expect(editor.project.frames.map((f) => f.tiles[0].dim)).toEqual([0, 0.5]);
	});

	test('duplicating places the copy after its source and moves to it', () => {
		const editor = twoClips();
		editor.duplicateClip();

		expect(assetIds(editor)).toEqual(['a', 'a', 'b']);
		expect(editor.playheadMs).toBeCloseTo(500);
	});

	test('a blank clip starts empty and becomes the current one', () => {
		const editor = twoClips();
		editor.addBlankClip();

		expect(assetIds(editor)).toEqual(['a', null, 'b']);
		expect(editor.currentFrame.tiles[0].assetId).toBeNull();
	});

	test('resizing keeps the same clip under the playhead', () => {
		const editor = twoClips();
		const [first, second] = editor.project.cues;
		editor.playheadMs = 900;
		editor.resizeClip(first.id, 'end', 400);
		expect(editor.currentFrame.tiles[0].assetId).toBe('a');

		editor.resizeClip(second.id, 'start', 3000);
		expect(editor.currentFrame.tiles[0].assetId).toBe('b');
		expect(editor.playheadMs).toBeCloseTo(3000);
	});

	test('shortening the video hides clips, and lengthening it brings them back', () => {
		const editor = twoClips();
		const { cues } = editor.project;
		editor.playheadMs = 5000;
		editor.setDuration(1000);
		expect(editor.currentFrame.tiles[0].assetId).toBe('a');

		editor.setDuration(5000);
		expect(editor.project.cues).toBe(cues);
	});

	test('deleting the current clip can be undone', () => {
		const editor = twoClips();
		editor.removeClip();
		expect(assetIds(editor)).toEqual(['b']);

		editor.undo();
		expect(assetIds(editor)).toEqual(['a', 'b']);
		editor.redo();
		expect(assetIds(editor)).toEqual(['b']);
	});

	test('filling cycles clips in timeline order, as one undo step', () => {
		const editor = twoClips();
		editor.setAudio(TRACK);
		editor.fillBeats(1);
		expect(assetIds(editor)).toEqual(['a', 'b', 'a']);

		editor.undo();
		expect(assetIds(editor)).toEqual(['a', 'b']);
	});

	test('counts frames that have no room on the timeline', () => {
		const editor = twoClips();
		editor.addBlankClip();
		editor.addBlankClip();
		editor.setAudio(TRACK);
		editor.fillBeats(1);

		expect(editor.unplacedCount).toBe(1);
	});

	test('marks tiles that differ from the clip before', () => {
		const editor = new Editor();
		expect(editor.changedTiles).toEqual([]);
		editor.duplicateClip();
		editor.setSelected([3], true);
		editor.patchTiles({ dim: 0.5 });

		expect(editor.changedTiles).toEqual([3]);
	});
});

describe('tiles', () => {
	test('edits apply to selected tiles, or to all when none are selected', () => {
		const editor = new Editor();
		editor.patchTiles({ dim: 0.5 });
		expect(editor.currentFrame.tiles.every((t) => t.dim === 0.5)).toBe(true);

		editor.setSelected([2], true);
		editor.patchTiles({ dim: 0 });
		expect(editor.currentFrame.tiles.flatMap((t, i) => (t.dim > 0 ? [] : [i]))).toEqual([2]);
	});

	test('a continuous drag becomes one undo step', () => {
		const editor = new Editor();
		editor.patchTiles({ dim: 0.1 }, 'dim');
		editor.patchTiles({ dim: 0.2 }, 'dim');
		editor.endGesture();
		editor.patchTiles({ dim: 0.9 }, 'dim');

		editor.undo();
		expect(editor.currentFrame.tiles[0].dim).toBe(0.2);
		editor.undo();
		expect(editor.currentFrame.tiles[0].dim).toBe(0);
	});

	test('fills tiles by spreading or repeating an image', () => {
		const editor = new Editor();
		const { asset } = image('a');
		editor.addAssets([image('a')]);
		editor.fillWith(asset);
		expect(editor.currentFrame.tiles[0].crop).not.toEqual(editor.currentFrame.tiles[1].crop);

		editor.fillMode = 'repeat';
		editor.fillWith(asset);
		expect(editor.currentFrame.tiles[0].crop).toEqual(editor.currentFrame.tiles[1].crop);
	});

	test('swaps only when exactly two tiles are selected', () => {
		const editor = new Editor();
		editor.setSelected([0], true);
		editor.patchTiles({ background: '#111111' });
		editor.swapSelected();
		expect(editor.currentFrame.tiles[0].background).toBe('#111111');

		editor.setSelected([1], true);
		editor.swapSelected();
		expect(editor.currentFrame.tiles[1].background).toBe('#111111');
	});
});

describe('project', () => {
	test('changing the grid keeps every clip and clears the selection', () => {
		const editor = twoClips();
		editor.setSelected([1], true);
		editor.setGrid({ ...editor.project.grid, cols: 4, rows: 6 });

		expect(assetIds(editor)).toEqual(['a', 'b']);
		expect(editor.currentFrame.tiles).toHaveLength(24);
		expect(editor.selection).toEqual([]);
	});

	test('undoing a grid change drops selected tiles that no longer exist', () => {
		const editor = new Editor();
		editor.setGrid({ ...editor.project.grid, cols: 9, rows: 16 });
		editor.selectAll();
		editor.undo();

		expect(editor.selection).toHaveLength(15);
	});

	test('adding a short track shortens the video and shifts beats by the trim', () => {
		const editor = new Editor();
		editor.setAudio(TRACK);

		expect(editor.project.durationMs).toBe(4000);
		expect(editor.timelineBeats).toEqual([500, 1500]);
	});

	test('keeps the duration within limits and ignores an empty field', () => {
		const editor = new Editor();
		editor.setDuration(999_999);
		expect(editor.project.durationMs).toBe(90_000);
		editor.setDuration(Number.NaN);
		expect(editor.project.durationMs).toBe(90_000);
	});

	test('loading a project clears undo history, while replacing one can be undone', () => {
		const editor = new Editor();
		const other = new Editor().project;
		editor.replaceProject(other);
		expect(editor.canUndo).toBe(true);

		editor.load(other, new Map());
		expect(editor.canUndo).toBe(false);
		expect(editor.canRedo).toBe(false);
	});
});

describe('random fill', () => {
	const withImages = () => {
		const editor = new Editor();
		const asset = (id: string) => ({ id, name: `${id}.png`, width: 100, height: 100 });
		const image = {} as ImageBitmap;
		editor.addAssets(['a', 'b', 'c'].map((id) => ({ asset: asset(id), image })));
		return editor;
	};
	const used = (editor: Editor) => new Set(editor.currentFrame.tiles.map((t) => t.assetId));

	test('draws from all images when none are picked', () => {
		const editor = withImages();
		editor.fillRandomly();

		expect(used(editor)).toEqual(new Set(['a', 'b', 'c']));
	});

	test('draws only from picked images, and unpicking puts one back', () => {
		const editor = withImages();
		editor.setPicked('a', true);
		editor.setPicked('b', true);
		editor.setPicked('b', false);
		editor.fillRandomly();

		expect(used(editor)).toEqual(new Set(['a']));
	});

	test('unpicking everything goes back to all images', () => {
		const editor = withImages();
		editor.setPicked('a', true);
		editor.clearPicked();

		expect(editor.randomPool).toHaveLength(3);
	});

	test('ignores picked images that are no longer in the project', () => {
		const editor = withImages();
		editor.setPicked('a', true);
		editor.undo();
		expect(editor.randomPool).toEqual([]);
	});
});

test('undo brings the playhead back inside the video', () => {
	const editor = new Editor();
	editor.setDuration(30_000);
	editor.playheadMs = 25_000;
	editor.undo();

	expect(editor.playheadMs).toBe(editor.lastMs);
});

test('only tiles that look different count as changed', () => {
	const editor = new Editor();
	editor.duplicateClip();
	editor.setSelected([0], true);
	editor.patchTiles({ dim: 0.5 });
	editor.setGrid({ ...editor.project.grid, width: 720, height: 1280 });
	expect(editor.changedTiles).toEqual([0]);

	editor.setSelected([0], true);
	editor.patchTiles({ dim: 0 });
	expect(editor.changedTiles).toEqual([]);
});

test('lengthening the video leaves the start of the song alone', () => {
	const editor = new Editor();
	editor.setAudio(TRACK);
	editor.setDuration(20_000);

	expect(editor.project.audio?.trimStartMs).toBe(TRACK.trimStartMs);
});
