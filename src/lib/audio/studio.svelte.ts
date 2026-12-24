import type { Editor } from '../project/editor.svelte';
import type { AudioTrack } from '../project/types';
import { mergeBeats } from '../timeline/beats';
import { analyseInWorker } from './analyse';
import { channelsOf, decodeAudio } from './decode';
import { pickBeats, type Onsets } from './detect-beats';
import { mixToMono } from './samples';

const DEFAULT_SENSITIVITY = 0.5;

interface Media {
	readonly buffer: AudioBuffer;
	readonly mono: Float32Array;
	readonly onsets: Onsets;
}

interface Playback {
	readonly source: AudioBufferSourceNode | null;
	/** Context time, in seconds, that corresponds to the start of the video. */
	readonly origin: number;
	readonly track: AudioTrack | null;
}

/** Owns decoded audio and playback. The audio clock is the only source of time. */
export class AudioStudio {
	#editor: Editor;
	#context: AudioContext | null = null;
	#playback: Playback | null = null;
	/** Counts plays and pauses, so a play that is still starting knows it is out of date. */
	#turn = 0;
	/** Keyed by track, so undoing a replaced track still finds its audio. */
	#media = $state.raw<Readonly<Record<string, Media>>>({});

	isPlaying = $state(false);

	constructor(editor: Editor) {
		this.#editor = editor;
	}

	get positionMs(): number {
		return this.#editor.playheadMs;
	}
	set positionMs(timeMs: number) {
		this.#editor.playheadMs = timeMs;
	}

	get sensitivity(): number {
		return this.#editor.project.audio?.sensitivity ?? DEFAULT_SENSITIVITY;
	}

	get media(): Media | null {
		const { audio } = this.#editor.project;
		return (audio && this.#media[audio.id]) ?? null;
	}

	#getContext(): AudioContext {
		this.#context ??= new AudioContext();
		return this.#context;
	}

	async #decode(id: string, file: File): Promise<Media> {
		const buffer = await decodeAudio(file, this.#getContext());
		const mono = mixToMono(channelsOf(buffer));
		const onsets = await analyseInWorker({ samples: mono, sampleRate: buffer.sampleRate });
		const media = { buffer, mono, onsets };
		this.#media = { ...this.#media, [id]: media };
		return media;
	}

	/** Reloads audio for a track that is already in the project. */
	async restore(id: string, file: File): Promise<void> {
		await this.#decode(id, file);
	}

	/** Returns the new track's id. */
	async importFile(file: File): Promise<string> {
		this.pause();
		const id = crypto.randomUUID();
		const { buffer, onsets } = await this.#decode(id, file);
		this.seek(0);
		this.#editor.setAudio({
			id,
			name: file.name,
			durationMs: buffer.duration * 1000,
			trimStartMs: 0,
			beatsMs: pickBeats(onsets, DEFAULT_SENSITIVITY),
			sensitivity: DEFAULT_SENSITIVITY
		});
		return id;
	}

	setSensitivity(sensitivity: number): void {
		const { audio } = this.#editor.project;
		if (!this.media || !audio) return;
		const beatsMs = mergeBeats(pickBeats(this.media.onsets, sensitivity), audio);
		this.#editor.patchAudio({ beatsMs, sensitivity }, 'sensitivity');
	}

	seek(timeMs: number): void {
		this.pause();
		this.positionMs = Math.min(Math.max(0, timeMs), this.#editor.lastMs);
	}

	async play(): Promise<void> {
		if (this.isPlaying) return;
		const { audio } = this.#editor.project;
		if (this.positionMs >= this.#editor.lastMs) this.positionMs = 0;
		this.isPlaying = true;
		const turn = ++this.#turn;
		const context = this.#getContext();
		try {
			await context.resume();
		} catch (error) {
			console.error('Could not start playback', error);
			if (turn === this.#turn) this.pause();
			return;
		}
		if (turn !== this.#turn) return;

		const startAt = context.currentTime;
		this.#playback = {
			source:
				this.media && audio ? this.#startSource(context, this.media.buffer, audio, startAt) : null,
			origin: startAt - this.positionMs / 1000,
			track: audio
		};
		this.#tick();
	}

	#startSource(
		context: AudioContext,
		buffer: AudioBuffer,
		{ trimStartMs }: AudioTrack,
		startAt: number
	): AudioBufferSourceNode {
		const source = context.createBufferSource();
		source.buffer = buffer;
		source.connect(context.destination);
		// The browser ends the sound by itself, as `#tick` does not run in a hidden tab.
		const remainingMs = this.#editor.project.durationMs - this.positionMs;
		source.start(startAt, (trimStartMs + this.positionMs) / 1000, remainingMs / 1000);
		return source;
	}

	#tick = (): void => {
		if (!this.#context || !this.#playback) return;
		const { audio, durationMs } = this.#editor.project;
		const { origin, track } = this.#playback;
		if (audio?.id !== track?.id || audio?.trimStartMs !== track?.trimStartMs) {
			this.pause();
			return;
		}
		// Sound leaves the speaker slightly after it is scheduled.
		const heardAt = this.#context.currentTime - (this.#context.outputLatency || 0);
		const positionMs = Math.max(this.positionMs, (heardAt - origin) * 1000);
		if (positionMs >= durationMs) {
			this.pause();
			this.positionMs = 0;
			return;
		}
		this.positionMs = positionMs;
		requestAnimationFrame(this.#tick);
	};

	pause(): void {
		this.#turn++;
		this.#playback?.source?.stop();
		this.#playback = null;
		this.isPlaying = false;
	}

	async dispose(): Promise<void> {
		this.pause();
		await this.#context?.close();
		this.#context = null;
	}
}
