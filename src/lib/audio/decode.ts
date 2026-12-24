import { sliceSamples } from './samples';

const MAX_AUDIO_MS = 10 * 60_000;
const MAX_FILE_BYTES = 150_000_000;

export class AudioImportError extends Error {
	override name = 'AudioImportError';
}

export const channelsOf = (buffer: AudioBuffer): Float32Array[] =>
	Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));

export async function decodeAudio(file: File, context: BaseAudioContext): Promise<AudioBuffer> {
	if (file.size > MAX_FILE_BYTES) {
		throw new AudioImportError(`${file.name} is larger than 150 MB.`);
	}
	const bytes = await file.arrayBuffer();
	const buffer = await context.decodeAudioData(bytes).catch((cause: unknown) => {
		throw new AudioImportError(`Couldn’t open ${file.name}. Try an MP3, M4A or WAV file.`, {
			cause
		});
	});
	if (buffer.duration * 1000 > MAX_AUDIO_MS) {
		throw new AudioImportError(`${file.name} is longer than 10 minutes.`);
	}
	return buffer;
}

/** Copies the exported range, padding with silence if the track ends early. */
export function trimAudio(buffer: AudioBuffer, startMs: number, durationMs: number): AudioBuffer {
	const { sampleRate, numberOfChannels } = buffer;
	const start = Math.round((startMs * sampleRate) / 1000);
	const length = Math.round((durationMs * sampleRate) / 1000);
	const trimmed = new AudioBuffer({ length, numberOfChannels, sampleRate });
	for (const [i, samples] of channelsOf(buffer).entries()) {
		trimmed.copyToChannel(sliceSamples(samples, start, length), i);
	}
	return trimmed;
}
