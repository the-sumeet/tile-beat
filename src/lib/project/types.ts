export const OUTPUT_WIDTH = 1080;
export const OUTPUT_HEIGHT = 1920;
export const FRAME_RATE = 30;
export const MAX_DURATION_MS = 90_000;
export const DEFAULT_DURATION_MS = 15_000;

/** Places a frame on the timeline. It stays on screen until the next cue. */
export interface Cue {
	readonly id: string;
	readonly timeMs: number;
	readonly frameId: string;
}
