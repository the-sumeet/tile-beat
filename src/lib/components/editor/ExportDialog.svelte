<script lang="ts">
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import VolumeX from '@lucide/svelte/icons/volume-x';
	import X from '@lucide/svelte/icons/x';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Download from '@lucide/svelte/icons/download';
	import { trimAudio } from '../../audio/decode';
	import { exportVideo } from '../../export/export-video';
	import { renderFrame } from '../../render/render-frame';
	import { Button } from '../ui/button';
	import { Progress } from '../ui/progress';
	import * as Dialog from '../ui/dialog';
	import IconButton from './IconButton.svelte';
	import { getEditor, getStudio } from './context';

	const FILE_NAME = 'tile-beat.mp4';
	const editor = getEditor();
	const studio = getStudio();

	let isOpen = $state(false);
	let progress = $state(0);
	let error = $state('');
	let result = $state.raw<{ file: File; url: string; aspect: number } | null>(null);
	let isSongMissing = $state(false);
	let controller = $state.raw<AbortController | null>(null);
	const canShare = $derived(result !== null && navigator.canShare?.({ files: [result.file] }));

	function reset() {
		controller?.abort();
		controller = null;
		if (result) URL.revokeObjectURL(result.url);
		result = null;
		error = '';
		isSongMissing = false;
		progress = 0;
	}

	async function start({ isSilent = false } = {}) {
		reset();
		studio.pause();
		if (editor.project.audio && !studio.media && !isSilent) {
			isSongMissing = true;
			error = `${editor.project.audio.name} is missing, so the video would have no sound. Add it again from the timeline.`;
			return;
		}
		const current = new AbortController();
		controller = current;
		// Snapshots, so edits made elsewhere cannot change a running export.
		const { project, images } = editor;
		const { media } = studio;
		try {
			const blob = await exportVideo({
				size: project.grid,
				cues: project.cues,
				durationMs: project.durationMs,
				audio:
					media && project.audio
						? trimAudio(media.buffer, project.audio.trimStartMs, project.durationMs)
						: null,
				drawFrame: (ctx, frameId) => {
					const frame = project.frames.find((f) => f.id === frameId);
					if (!frame) throw new Error('A frame on the timeline is missing');
					renderFrame(ctx, frame, project.grid, images);
				},
				onProgress: (fraction) => (progress = fraction),
				signal: current.signal
			});
			// Cancelling is too late to stop the last step, so drop its result here.
			if (current.signal.aborted) return;
			const file = new File([blob], FILE_NAME, { type: blob.type });
			const aspect = project.grid.width / project.grid.height;
			result = { file, url: URL.createObjectURL(blob), aspect };
		} catch (cause) {
			if (current.signal.aborted) return;
			console.error('Export failed', cause);
			error = cause instanceof Error ? cause.message : 'The export failed. Please try again.';
		} finally {
			if (controller === current) controller = null;
		}
	}

	async function share() {
		if (!result) return;
		try {
			await navigator.share({ files: [result.file] });
		} catch (cause) {
			if (cause instanceof DOMException && cause.name === 'AbortError') return;
			console.error('Share failed', cause);
			error = 'Sharing didn’t work. Download the video instead.';
		}
	}

	function setOpen(open: boolean) {
		isOpen = open;
		if (open) void start();
		else reset();
	}
</script>

<IconButton variant="default" label="Export" onclick={() => setOpen(true)}><Download /></IconButton>

<Dialog.Root bind:open={() => isOpen, setOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>
				{result ? 'Your video is ready' : error ? 'Export stopped' : 'Exporting'}
			</Dialog.Title>
			<Dialog.Description>
				{result
					? 'Instagram may mute music you don’t have rights to use.'
					: 'Keep this page open until it finishes.'}
			</Dialog.Description>
		</Dialog.Header>
		{#if error}<p role="alert" class="text-sm text-destructive">{error}</p>{/if}
		{#if result}
			<!-- Sized before the video loads, so the buttons below do not move during a click. -->
			<video
				class="mx-auto w-[min(100%,calc(50dvh*var(--aspect)))]"
				style:--aspect={result.aspect}
				style:aspect-ratio={result.aspect}
				src={result.url}
				controls
				playsinline
			>
				<track kind="captions" />
			</video>
		{:else if controller}
			<Progress value={progress * 100} aria-label="Export progress" />
		{/if}
		<Dialog.Footer>
			{#if result}
				{#if canShare}<Button variant="outline" onclick={share}><Share2 /> Share</Button>{/if}
				<Button href={result.url} download={FILE_NAME}><Download /> Download</Button>
			{:else if error}
				{#if isSongMissing}
					<Button variant="outline" onclick={() => start({ isSilent: true })}>
						<VolumeX /> Export without sound
					</Button>
				{:else}
					<Button onclick={() => start()}><RotateCw /> Try again</Button>
				{/if}
			{:else}
				<Button variant="outline" onclick={() => setOpen(false)}><X /> Cancel</Button>
			{/if}
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
