export const FRAME_RATE = 30;
export const MAX_DURATION_MS = 90_000;
export const DEFAULT_DURATION_MS = 15_000;

/** Pixels. */
export interface Size {
	readonly width: number;
	readonly height: number;
}

/** The size Instagram uses for Reels. */
export const DEFAULT_SIZE: Size = { width: 1080, height: 1920 };

/** How the video is divided into tiles, and its size. */
export interface Grid extends Size {
	readonly cols: number;
	readonly rows: number;
}

/** A region of an image, as fractions of its width and height. */
export interface Rect {
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}

export interface Asset {
	readonly id: string;
	readonly name: string;
	readonly width: number;
	readonly height: number;
}

export interface Tile {
	/** Shows behind the image. Null is transparent, which a video shows as black. */
	readonly background: string | null;
	readonly assetId: string | null;
	readonly crop: Rect;
	/** 0 is untouched, 1 is black. */
	readonly dim: number;
}

/** A complete grid state. Tiles are stored row by row. */
export interface Frame {
	readonly id: string;
	readonly tiles: readonly Tile[];
}

/** Places a frame on the timeline. It stays on screen until the next cue. */
export interface Cue {
	readonly id: string;
	readonly timeMs: number;
	readonly frameId: string;
}

export interface AudioTrack {
	readonly id: string;
	readonly name: string;
	readonly durationMs: number;
	/** Where in the track the video starts. */
	readonly trimStartMs: number;
	/** Beat times within the whole track, not the trimmed range. */
	readonly beatsMs: readonly number[];
	/** How readily beats are detected, from 0 to 1. Missing in older saves, like the two below. */
	readonly sensitivity?: number;
	/** Beats the user marked, and ones they removed, so detecting again keeps both. */
	readonly addedBeatsMs?: readonly number[];
	readonly removedBeatsMs?: readonly number[];
}

export interface Project {
	readonly id: string;
	readonly grid: Grid;
	readonly frames: readonly Frame[];
	readonly cues: readonly Cue[];
	readonly assets: readonly Asset[];
	readonly audio: AudioTrack | null;
	readonly durationMs: number;
}
