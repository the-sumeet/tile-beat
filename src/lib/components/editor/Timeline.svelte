<script lang="ts">
	import { fromVideoFrame } from '../../project/time';
	import { orderedFrames, type ClipEdge } from '../../project/clips';
	import { MAX_DURATION_MS, type Cue } from '../../project/types';
	import { snapTime } from '../../timeline/snap';
	import { getEditor, getStudio } from './context';
	import FrameCanvas from './FrameCanvas.svelte';
	import { pinchZoom } from './pinch';
	import ResizeHandle from './ResizeHandle.svelte';
	import Waveform from './Waveform.svelte';

	let { isSnapping }: { isSnapping: boolean } = $props();

	const STANDARD_ZOOM = 80;
	const MIN_ZOOM = 10;
	const MAX_ZOOM = 240;
	/** Room after the video, so its end can be dragged out. */
	const TAIL_PX = 160;
	const SNAP_PX = 10;
	const SIDE_PADDING_PX = 12;
	const THUMB_WIDTH = 108;
	/** The waveform is drawn in whole steps, so it is not rebuilt on every move of the end. */
	const WAVEFORM_STEP_MS = 15_000;
	const editor = getEditor();
	const studio = getStudio();

	const project = $derived(editor.project);
	let zoom = $state(STANDARD_ZOOM);
	const pxPerMs = $derived(zoom / 1000);
	const width = $derived(project.durationMs * pxPerMs);
	let track: HTMLElement;
	let scroller: HTMLElement;
	let viewWidth = $state(0);

	const samplesPerMs = $derived((studio.media?.buffer.sampleRate ?? 0) / 1000);
	/** Each placed frame, drawn as a clip that lasts until the next one. */
	const clips = $derived.by(() => {
		const frames = orderedFrames(project);
		const placed = project.cues.filter((cue) => cue.timeMs < project.durationMs);
		return placed.map((cue, i) => {
			const endMs = placed[i + 1]?.timeMs ?? project.durationMs;
			const index = frames.findIndex((frame) => frame.id === cue.frameId);
			return {
				cue,
				endMs,
				lengthMs: endMs - cue.timeMs,
				frame: frames[index],
				number: index + 1
			};
		});
	});

	const waveformMs = $derived(Math.ceil(project.durationMs / WAVEFORM_STEP_MS) * WAVEFORM_STEP_MS);
	const currentClip = $derived(clips.find(({ cue }) => cue.id === editor.currentCue.id));
	/** Beats and the end of the track, including any past the current end of the video. */
	const snapPoints = $derived.by(() => {
		if (!project.audio) return [];
		const { beatsMs, trimStartMs, durationMs } = project.audio;
		return [...beatsMs, durationMs].map((time) => time - trimStartMs);
	});

	/** Turns the page when the playhead runs out of view. */
	$effect(() => {
		if (!studio.isPlaying) return;
		const x = studio.positionMs * pxPerMs;
		const isVisible = x >= scroller.scrollLeft && x <= scroller.scrollLeft + viewWidth;
		if (!isVisible) scroller.scrollLeft = x - SIDE_PADDING_PX;
	});

	const clampZoom = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
	const timeAt = (clientX: number) => (clientX - track.getBoundingClientRect().left) / pxPerMs;

	let isScrubbing = false;

	/** Scrolls when a drag goes past either side of the view. */
	function followPointer(clientX: number) {
		const view = scroller.getBoundingClientRect();
		scroller.scrollLeft += Math.max(0, clientX - view.right) + Math.min(0, clientX - view.left);
	}

	function scrub(event: PointerEvent) {
		if (!isScrubbing) return;
		followPointer(event.clientX);
		studio.seek(timeAt(event.clientX));
	}

	function startScrub(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (event.button !== 0) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		isScrubbing = true;
		scrub(event);
	}

	const stopScrub = () => (isScrubbing = false);

	/** On touch screens a drag here scrolls, so only the playhead itself scrubs. */
	function startScrubWithMouse(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (event.pointerType !== 'touch') startScrub(event);
	}

	function stepPlayhead(event: KeyboardEvent) {
		const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (direction === undefined) return;
		event.preventDefault();
		studio.seek(studio.positionMs + direction * fromVideoFrame(1));
	}

	const snap = (timeMs: number) =>
		isSnapping ? snapTime(timeMs, snapPoints, SNAP_PX / pxPerMs) : timeMs;

	function resizeCurrent(edge: ClipEdge, timeMs: number, gesture?: string) {
		studio.pause();
		editor.resizeClip(editor.currentCue.id, edge, timeMs, gesture);
	}

	function resizeVideo(timeMs: number, gesture?: string) {
		studio.pause();
		editor.setDuration(timeMs, gesture);
	}

	function handleKey(event: KeyboardEvent, cue: Cue) {
		if (event.key === 'Delete' || event.key === 'Backspace') editor.removeClip(cue.id);
		else if (event.key === 'ArrowLeft')
			editor.resizeClip(cue.id, 'start', cue.timeMs - fromVideoFrame(1));
		else if (event.key === 'ArrowRight')
			editor.resizeClip(cue.id, 'start', cue.timeMs + fromVideoFrame(1));
		else return;
		event.preventDefault();
	}

	const zoomWithPinch = pinchZoom({
		getZoom: () => zoom,
		onzoom: (next) => (zoom = clampZoom(next))
	});
</script>

<div
	bind:this={scroller}
	data-testid="timeline"
	bind:clientWidth={viewWidth}
	class="min-w-0 flex-1 [scrollbar-width:thin] overflow-x-auto overflow-y-hidden rounded-lg border bg-card"
	{@attach zoomWithPinch}
>
	<div
		class="relative ml-3 h-36"
		bind:this={track}
		style:width="{width}px"
		style:margin-right="{TAIL_PX}px"
	>
		<div class="absolute inset-0 overflow-hidden">
			<div class="relative h-full" style:width="{waveformMs * pxPerMs}px">
				<Waveform
					samples={studio.media?.mono ?? null}
					start={(project.audio?.trimStartMs ?? 0) * samplesPerMs}
					end={((project.audio?.trimStartMs ?? 0) + waveformMs) * samplesPerMs}
					durationMs={waveformMs}
					positionMs={studio.positionMs}
				/>
			</div>
		</div>
		{#each editor.timelineBeats as beat (beat)}
			<span
				class="pointer-events-none absolute top-5 h-15 w-px bg-amber-300/25"
				style:left="{beat * pxPerMs}px"
			>
				<span class="absolute top-0 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-amber-300"
				></span>
			</span>
		{/each}
		<div
			class="absolute inset-x-0 top-0 h-20 cursor-pointer"
			role="presentation"
			onpointerdown={startScrubWithMouse}
			onpointermove={scrub}
			onpointerup={stopScrub}
			onpointercancel={stopScrub}
			onclick={(event) => studio.seek(timeAt(event.clientX))}
		></div>
		<ol aria-label="Placed frames">
			{#each clips as { cue, lengthMs, frame, number } (cue.id)}
				<li>
					<button
						type="button"
						class={[
							'absolute top-20 h-14 overflow-hidden rounded-md border-r-2 border-card bg-secondary',
							'aria-pressed:z-10 aria-pressed:outline-2 aria-pressed:-outline-offset-2 aria-pressed:outline-sky-400'
						]}
						style:left="{cue.timeMs * pxPerMs}px"
						style:width="{lengthMs * pxPerMs}px"
						aria-pressed={editor.currentCue.id === cue.id}
						aria-label="Frame {number} at {(cue.timeMs / 1000).toFixed(2)} seconds"
						onclick={() => studio.seek(cue.timeMs)}
						onfocus={() => studio.seek(cue.timeMs)}
						onkeydown={(event) => handleKey(event, cue)}
					>
						<FrameCanvas
							{frame}
							width={THUMB_WIDTH}
							label=""
							class="pointer-events-none h-full w-full object-cover"
						/>
						<span
							class="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-[10px] leading-4 text-white"
						>
							{number}
						</span>
					</button>
				</li>
			{/each}
		</ol>
		{#if currentClip && !studio.isPlaying}
			{#if currentClip.cue.timeMs > 0}
				<ResizeHandle
					label="Clip start"
					timeMs={currentClip.cue.timeMs}
					maxMs={project.durationMs}
					leftPx={currentClip.cue.timeMs * pxPerMs}
					{timeAt}
					ondrag={(timeMs: number, clientX: number) => {
						followPointer(clientX);
						resizeCurrent('start', snap(timeMs), 'resize-start');
					}}
					onstep={(timeMs: number) => resizeCurrent('start', timeMs)}
					onrelease={() => editor.endGesture()}
				/>
			{/if}
			{#if currentClip.endMs < project.durationMs}
				<ResizeHandle
					label="Clip end"
					timeMs={currentClip.endMs}
					maxMs={project.durationMs}
					leftPx={currentClip.endMs * pxPerMs}
					{timeAt}
					ondrag={(timeMs: number, clientX: number) => {
						followPointer(clientX);
						resizeCurrent('end', snap(timeMs), 'resize-end');
					}}
					onstep={(timeMs: number) => resizeCurrent('end', timeMs)}
					onrelease={() => editor.endGesture()}
				/>
			{/if}
		{/if}
		<ResizeHandle
			label="Video end"
			timeMs={project.durationMs}
			maxMs={MAX_DURATION_MS}
			leftPx={width}
			{timeAt}
			ondrag={(timeMs: number, clientX: number) => {
				followPointer(clientX);
				resizeVideo(snap(timeMs), 'resize-video');
			}}
			onstep={(timeMs: number) => resizeVideo(timeMs)}
			onrelease={() => editor.endGesture()}
		/>
		<div
			class="pointer-events-none absolute top-0 z-20 h-full w-0.5 -translate-x-1/2 bg-white"
			style:left="{studio.positionMs * pxPerMs}px"
		>
			<div
				class="group pointer-events-auto absolute top-0 left-1/2 flex h-7 w-11 -translate-x-1/2 cursor-ew-resize touch-none justify-center outline-none"
				role="slider"
				tabindex="0"
				aria-label="Playhead"
				aria-valuemin={0}
				aria-valuemax={project.durationMs / 1000}
				aria-valuenow={studio.positionMs / 1000}
				aria-valuetext="{(studio.positionMs / 1000).toFixed(2)} seconds"
				onpointerdown={startScrub}
				onpointermove={scrub}
				onpointerup={stopScrub}
				onpointercancel={stopScrub}
				onkeydown={stepPlayhead}
			>
				<span
					class="h-4 w-3 rounded-t-sm rounded-b-full bg-white ring-sky-400 group-focus-visible:ring-2"
				></span>
			</div>
		</div>
	</div>
</div>
