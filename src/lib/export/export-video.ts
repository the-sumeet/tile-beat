import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output } from 'mediabunny';
import { FRAME_RATE, OUTPUT_HEIGHT, OUTPUT_WIDTH, type Cue } from '../project/types';
import { buildVideoSchedule, type ScheduledFrame } from './schedule';
import { AUDIO_QUALITY, ensureExportSupport, VIDEO_QUALITY } from './support';

export interface ExportOptions {
	readonly cues: readonly Cue[];
	readonly durationMs: number;
	/** Already trimmed to the exported range. */
	readonly audio: AudioBuffer | null;
	readonly drawFrame: (ctx: CanvasRenderingContext2D, frameId: string) => void;
	readonly onProgress?: (fraction: number) => void;
	readonly signal?: AbortSignal;
}

function createCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
	const canvas = document.createElement('canvas');
	canvas.width = OUTPUT_WIDTH;
	canvas.height = OUTPUT_HEIGHT;
	const ctx = canvas.getContext('2d', { alpha: false });
	if (!ctx) throw new Error('Could not create a canvas for export');
	return { canvas, ctx };
}

async function encodeVideo(
	source: CanvasSource,
	ctx: CanvasRenderingContext2D,
	schedule: readonly ScheduledFrame[],
	{ drawFrame, onProgress, signal }: ExportOptions
): Promise<void> {
	for (const [index, { timestamp, frameId, isCut }] of schedule.entries()) {
		signal?.throwIfAborted();
		if (isCut) drawFrame(ctx, frameId);
		await source.add(timestamp, 1 / FRAME_RATE, { keyFrame: isCut });
		onProgress?.((index + 1) / schedule.length);
	}
	source.close();
}

async function encodeAudio(source: AudioBufferSource, audio: AudioBuffer): Promise<void> {
	await source.add(audio);
	source.close();
}

/** Encodes the timeline as an MP4. Rejects with the signal's reason when aborted. */
export async function exportVideo(options: ExportOptions): Promise<Blob> {
	const { cues, durationMs, audio, signal } = options;
	const schedule = buildVideoSchedule(cues, durationMs);
	await ensureExportSupport(audio);
	signal?.throwIfAborted();

	const { canvas, ctx } = createCanvas();
	const target = new BufferTarget();
	const output = new Output({ format: new Mp4OutputFormat(), target });
	const videoSource = new CanvasSource(canvas, { codec: 'avc', quality: VIDEO_QUALITY });
	output.addVideoTrack(videoSource, { frameRate: FRAME_RATE });
	const audioSource = audio && new AudioBufferSource({ codec: 'aac', quality: AUDIO_QUALITY });
	if (audioSource) output.addAudioTrack(audioSource);

	try {
		await output.start();
		await Promise.all([
			encodeVideo(videoSource, ctx, schedule, options),
			audio && audioSource ? encodeAudio(audioSource, audio) : undefined
		]);
		signal?.throwIfAborted();
		await output.finalize();
	} catch (error) {
		await output.cancel().catch((cancelError: unknown) => {
			console.error('Could not clean up after a failed export', cancelError);
		});
		throw error;
	}

	if (!target.buffer) throw new Error('The export finished without producing a file');
	return new Blob([target.buffer], { type: 'video/mp4' });
}
