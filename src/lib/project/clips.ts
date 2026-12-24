import { addCue } from './cues';
import { createFrame } from './frames';
import { fromVideoFrame, toVideoFrame } from './time';
import { MAX_DURATION_MS, type Cue, type Frame, type Project } from './types';

/** A clip is a cue seen by the user: a frame that lasts until the next cue. */
const DEFAULT_CLIP_MS = 1000;
const MIN_SPLIT_MS = fromVideoFrame(2);

/** Beats inside the video, measured from its start. */
export function visibleBeats({ audio, durationMs }: Project): readonly number[] {
	if (!audio) return [];
	return audio.beatsMs
		.map((beat) => beat - audio.trimStartMs)
		.filter((beat) => beat >= 0 && beat < durationMs);
}

export const isBlank = ({ frames }: Project): boolean =>
	frames.length === 1 &&
	frames[0].tiles.every(
		(tile) => tile.assetId === null && tile.background === null && tile.dim === 0
	);

/** Frames by first appearance on the timeline, with any that are not placed at the end. */
export function orderedFrames({ frames, cues }: Project): readonly Frame[] {
	const position = (frame: Frame): number => {
		const index = cues.findIndex((cue) => cue.frameId === frame.id);
		return index === -1 ? cues.length : index;
	};
	return frames.toSorted((a, b) => position(a) - position(b));
}

/** Whether the clips are the same frames over and over in one order, as "Fill beats" makes them. */
function isCycle({ cues }: Project): boolean {
	const count = new Set(cues.map((cue) => cue.frameId)).size;
	return count < cues.length && cues.every((cue, i) => cue.frameId === cues[i % count].frameId);
}

/** Changes the cues, dropping frames that were on the timeline and no longer are. */
export function withCues(project: Project, cues: readonly Cue[]): Project {
	const kept = new Set(cues.map((cue) => cue.frameId));
	const lost = new Set(project.cues.map((cue) => cue.frameId).filter((id) => !kept.has(id)));
	return { ...project, cues, frames: project.frames.filter((frame) => !lost.has(frame.id)) };
}

interface Slot {
	readonly timeMs: number;
	readonly durationMs: number;
}

/** Finds where a new clip goes after `anchor`, or null when there is no room. */
function findSlot(project: Project, anchor: Cue): Slot | null {
	const { cues, audio, durationMs } = project;
	const end = cues.find((cue) => cue.timeMs > anchor.timeMs && cue.timeMs < durationMs)?.timeMs;
	const endMs = end ?? durationMs;
	const beat = visibleBeats(project).find(
		(time) => time >= anchor.timeMs + MIN_SPLIT_MS && time <= endMs - MIN_SPLIT_MS
	);
	if (beat !== undefined) return { timeMs: beat, durationMs };

	if (end === undefined) {
		const timeMs = anchor.timeMs + DEFAULT_CLIP_MS;
		if (timeMs < durationMs) return { timeMs, durationMs };
		const longest = Math.min(
			MAX_DURATION_MS,
			audio ? audio.durationMs - audio.trimStartMs : Infinity
		);
		if (timeMs + DEFAULT_CLIP_MS <= longest) {
			return { timeMs, durationMs: timeMs + DEFAULT_CLIP_MS };
		}
	}
	const hasRoom = endMs - anchor.timeMs >= 2 * MIN_SPLIT_MS;
	return hasRoom ? { timeMs: (anchor.timeMs + endMs) / 2, durationMs } : null;
}

function placeAfter(project: Project, frame: Frame, anchorId: string | null): Project {
	const next = { ...project, frames: [...project.frames, frame] };
	const anchor =
		project.cues.find((cue) => cue.id === anchorId) ??
		project.cues.findLast((cue) => cue.timeMs < project.durationMs);
	const slot = anchor && findSlot(project, anchor);
	if (!slot) return next;
	const isLonger = slot.durationMs > project.durationMs;
	const kept = isLonger
		? project.cues.filter((cue) => cue.timeMs < project.durationMs)
		: project.cues;
	const cues = addCue(kept, frame.id, slot.timeMs);
	return { ...withCues(next, cues), durationMs: slot.durationMs };
}

/**
 * Adds frames to the timeline, after a given clip or at the end. When the clips are a repeating
 * cycle, new frames join it and every cut stays where it is. Frames that do not fit stay in the
 * project without a clip.
 */
export function insertFrames(
	project: Project,
	added: readonly Frame[],
	afterCueId: string | null = null
): Project {
	if (!isCycle(project)) {
		return added.reduce((next, frame) => placeAfter(next, frame, afterCueId), project);
	}
	const order = orderedFrames(project);
	const source = project.cues.find((cue) => cue.id === afterCueId)?.frameId;
	const index = source ? order.findIndex((frame) => frame.id === source) + 1 : order.length;
	const frames = order.toSpliced(index, 0, ...added);
	const cues = project.cues.map((cue, i) => ({ ...cue, frameId: frames[i % frames.length].id }));
	return { ...project, frames, cues };
}

/** The timeline always starts with a clip, so removing the first one pulls the next forward. */
export function removeClip(project: Project, cueId: string): Project {
	const removed = project.cues.find((cue) => cue.id === cueId);
	if (!removed) return project;
	const [first, ...rest] = project.cues.filter((cue) => cue !== removed);
	if (first) return withCues(project, [{ ...first, timeMs: 0 }, ...rest]);

	const blank = createFrame(project.grid);
	const next = withCues(project, [{ ...removed, frameId: blank.id }]);
	return { ...next, frames: [blank, ...next.frames] };
}

export type ClipEdge = 'start' | 'end';

/**
 * Drags one edge of a clip. Only that cut moves, so later cuts stay on their beats, and it stops
 * before the clips on either side disappear.
 */
export function resizeClip(
	project: Project,
	cueId: string,
	edge: ClipEdge,
	timeMs: number
): Project {
	const { cues, durationMs } = project;
	const index = cues.findIndex((cue) => cue.id === cueId) + (edge === 'end' ? 1 : 0);
	const cut = cues.at(index);
	if (index < 1 || !cut || cut.timeMs >= durationMs) return project;

	const min = cues[index - 1].timeMs + MIN_SPLIT_MS;
	const max = Math.min(cues.at(index + 1)?.timeMs ?? durationMs, durationMs) - MIN_SPLIT_MS;
	if (max < min) return project;
	const clamped = Math.min(max, Math.max(min, timeMs));
	const moved = fromVideoFrame(toVideoFrame(clamped));
	return moved === cut.timeMs
		? project
		: { ...project, cues: cues.with(index, { ...cut, timeMs: moved }) };
}
