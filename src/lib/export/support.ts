import { canEncodeAudio, canEncodeVideo, Quality } from 'mediabunny';
import { DEFAULT_SIZE, FRAME_RATE, type Size } from '../project/types';

const DEFAULT_BITRATE = 8_000_000;
const MIN_BITRATE = 2_000_000;

/** Larger videos get more data, so they stay as sharp. */
export function videoQuality({ width, height }: Size): Quality {
	const scale = (width * height) / (DEFAULT_SIZE.width * DEFAULT_SIZE.height);
	return new Quality({ bitrate: Math.max(MIN_BITRATE, Math.round(DEFAULT_BITRATE * scale)) });
}

export const AUDIO_QUALITY = new Quality({ bitrate: 192_000 });

export class UnsupportedExportError extends Error {
	override name = 'UnsupportedExportError';
}

/** Throws a user-readable error unless this browser can produce H.264 + AAC. */
export async function ensureExportSupport(audio: AudioBuffer | null, size: Size): Promise<void> {
	const canEncode = ({ width, height }: Size) =>
		canEncodeVideo('avc', {
			width,
			height,
			frameRate: FRAME_RATE,
			quality: videoQuality({ width, height })
		});
	if (!(await canEncode(size))) {
		if (await canEncode(DEFAULT_SIZE)) {
			throw new UnsupportedExportError(
				`This device can’t create a ${size.width} × ${size.height} video. Try a smaller size.`
			);
		}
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
