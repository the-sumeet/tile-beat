import { toVideoFrame } from '../project/time';
import { FRAME_RATE, MAX_DURATION_MS, type Cue } from '../project/types';

export interface ScheduledFrame {
	/** Seconds from the start of the video. */
	readonly timestamp: number;
	readonly frameId: string;
	/** True when this video frame shows something different from the one before it. */
	readonly isCut: boolean;
}

/** Expands cues into constant-rate video frames, which Instagram handles more reliably. */
export function buildVideoSchedule(cues: readonly Cue[], durationMs: number): ScheduledFrame[] {
	const frameCount = toVideoFrame(durationMs);
	if (!(frameCount > 0) || durationMs > MAX_DURATION_MS) {
		throw new RangeError(`Video duration must be between 0 and ${MAX_DURATION_MS} ms`);
	}

	// Map keeps the last entry per key, so the later of two colliding cues wins.
	const frameIdByStart = new Map(
		cues
			.toSorted((a, b) => a.timeMs - b.timeMs)
			.map((cue) => [toVideoFrame(cue.timeMs), cue.frameId] as const)
	);
	const firstFrameId = frameIdByStart.get(0);
	if (firstFrameId === undefined) {
		throw new Error('The timeline needs a frame at the start');
	}

	let current = firstFrameId;
	return Array.from({ length: frameCount }, (_, index) => {
		const previous = current;
		current = frameIdByStart.get(index) ?? current;
		return {
			timestamp: index / FRAME_RATE,
			frameId: current,
			isCut: index === 0 || current !== previous
		};
	});
}
