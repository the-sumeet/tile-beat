<script lang="ts">
	import WaveSurfer from 'wavesurfer.js';
	import TimelinePlugin from 'wavesurfer.js/plugins/timeline';
	import { computePeaks } from '../../audio/samples';

	interface Props {
		samples: Float32Array | null;
		/** Range to show, in samples. */
		start: number;
		end: number;
		durationMs: number;
		positionMs: number;
	}
	let { samples, start, end, durationMs, positionMs }: Props = $props();

	const PEAKS_PER_SECOND = 100;
	const RULER_HEIGHT = 20;
	const WAVE_HEIGHT = 56;
	const SHORT_VIDEO_MS = 20_000;

	const peaks = $derived.by(() => {
		const count = Math.ceil((durationMs / 1000) * PEAKS_PER_SECOND);
		return samples ? computePeaks(samples, start, end, count) : new Array<number>(count).fill(0);
	});

	/** Draws only. The audio studio owns playback, so no media is loaded here. */
	function mountWaveform(container: HTMLElement) {
		const surfer = WaveSurfer.create({
			container,
			height: WAVE_HEIGHT,
			peaks: [peaks],
			duration: durationMs / 1000,
			normalize: true,
			interact: false,
			hideScrollbar: true,
			cursorWidth: 0,
			barWidth: 2,
			barGap: 1,
			barRadius: 2,
			waveColor: '#52525b',
			progressColor: '#38bdf8',
			plugins: [
				TimelinePlugin.create({
					height: RULER_HEIGHT,
					timeInterval: 1,
					primaryLabelInterval: durationMs <= SHORT_VIDEO_MS ? 2 : 5,
					secondaryLabelInterval: 0,
					formatTimeCallback: (seconds) => `${seconds}s`,
					insertPosition: 'beforebegin',
					style: { fontSize: '10px', color: '#a1a1aa' }
				})
			]
		});
		$effect(() => surfer.setTime(positionMs / 1000));
		return () => surfer.destroy();
	}
</script>

<div {@attach mountWaveform} class="pointer-events-none absolute inset-0" aria-hidden="true"></div>
