import { expect, test } from 'vitest';
import { createSampleProject } from './sample';

test('the sample cycles through distinct frames that all exist', () => {
	const { frames, cues, durationMs } = createSampleProject();
	const ids = frames.map((frame) => frame.id);

	expect(new Set(frames.map((f) => JSON.stringify(f.tiles))).size).toBe(frames.length);
	expect(cues[0].timeMs).toBe(0);
	expect(cues.every((cue) => ids.includes(cue.frameId) && cue.timeMs < durationMs)).toBe(true);
});
