import { canEncodeAudio, canEncodeVideo, Quality } from 'mediabunny';
import { FRAME_RATE, OUTPUT_HEIGHT, OUTPUT_WIDTH } from '../project/types';

export const VIDEO_QUALITY = new Quality({ bitrate: 8_000_000 });
export const AUDIO_QUALITY = new Quality({ bitrate: 192_000 });

export class UnsupportedExportError extends Error {
	override name = 'UnsupportedExportError';
}

/** Throws a user-readable error unless this browser can produce H.264 + AAC. */
export async function ensureExportSupport(audio: AudioBuffer | null): Promise<void> {
	const canEncodeH264 = await canEncodeVideo('avc', {
		width: OUTPUT_WIDTH,
		height: OUTPUT_HEIGHT,
		frameRate: FRAME_RATE,
		quality: VIDEO_QUALITY
	});
	if (!canEncodeH264) {
		throw new UnsupportedExportError(
			'This browser can’t create Instagram-ready video. Try the latest Chrome or Safari.'
		);
	}
	if (!audio) return;

	const canEncodeAac = await canEncodeAudio('aac', {
		numberOfChannels: audio.numberOfChannels,
		sampleRate: audio.sampleRate,
		quality: AUDIO_QUALITY
	});
	if (canEncodeAac) return;

	// The software encoder is large, so load it only where it is needed.
	const { registerAacEncoder } = await import('@mediabunny/aac-encoder');
	registerAacEncoder();
}
