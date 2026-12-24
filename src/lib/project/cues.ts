import { fromVideoFrame, toVideoFrame } from './time';
import type { Cue } from './types';

/** Cues are kept sorted by time, with one always at zero. */
type Cues = readonly Cue[];

/** Inserts a cue on a whole video frame, replacing any cue already there. */
function place(cues: Cues, cue: Cue): Cues {
	const videoFrame = toVideoFrame(cue.timeMs);
	return [
		...cues.filter((other) => toVideoFrame(other.timeMs) !== videoFrame),
		{ ...cue, timeMs: fromVideoFrame(videoFrame) }
	].toSorted((a, b) => a.timeMs - b.timeMs);
}

export const cueAt = (cues: Cues, timeMs: number): Cue | undefined =>
	cues.findLast((cue) => cue.timeMs <= timeMs);

export const addCue = (cues: Cues, frameId: string, timeMs: number): Cues =>
	place(cues, { id: crypto.randomUUID(), timeMs: Math.max(0, timeMs), frameId });
