<script lang="ts">
	import Drum from '@lucide/svelte/icons/drum';
	import WandSparkles from '@lucide/svelte/icons/wand-sparkles';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Copy from '@lucide/svelte/icons/copy';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { isBlank } from '../../project/clips';
	import { fromVideoFrame } from '../../project/time';
	import { toggleBeat } from '../../timeline/beats';
	import * as Select from '../ui/select';
	import AddMenu from './AddMenu.svelte';
	import { getEditor, getImporter, getStudio } from './context';
	import CheckField from './CheckField.svelte';
	import IconButton from './IconButton.svelte';
	import SliderField from './SliderField.svelte';
	import Timeline from './Timeline.svelte';

	const editor = getEditor();
	const studio = getStudio();
	const importer = getImporter();
	const BEAT_STEPS = ['1', '2', '4'] as const;
	const stepLabel = (step: string) => (step === '1' ? 'every beat' : `every ${step} beats`);
	const TRIM_STEP_MS = 100;

	let every = $state<string>('1');
	let isSnapping = $state(true);

	const audio = $derived(editor.project.audio);
	/** The latest start that still fills the video, in whole steps. */
	const latestStartMs = $derived.by(() => {
		const spareMs = audio ? audio.durationMs - editor.project.durationMs : 0;
		return Math.max(0, Math.floor(spareMs / TRIM_STEP_MS) * TRIM_STEP_MS);
	});
	/** A video made longer keeps its song in place, so the start can be past the latest one. */
	const maxStartMs = $derived(Math.max(latestStartMs, audio?.trimStartMs ?? 0));
	const canMove = $derived(editor.currentCue.timeMs > 0);
	const hint = $derived.by(() => {
		if (importer.isBusy) return 'Adding…';
		if (isBlank(editor.project) && !audio)
			return 'Fill the tiles with images, then press + to add audio or frames.';
		const { unplacedCount } = editor;
		if (unplacedCount > 0) {
			const frames = unplacedCount === 1 ? '1 frame doesn’t' : `${unplacedCount} frames don’t`;
			return `${frames} fit. Drag the end of the video out, then fill the beats.`;
		}
		if (!audio) return '';
		if (editor.timelineBeats.length === 0) return 'No beats found here. Raise the sensitivity.';
		return `${editor.timelineBeats.length} beats found`;
	});
	const endGesture = () => editor.endGesture();

	function nudge(direction: 1 | -1) {
		const { id, timeMs } = editor.currentCue;
		studio.pause();
		editor.resizeClip(id, 'start', timeMs + direction * fromVideoFrame(1));
	}

	function edit(action: () => void) {
		studio.pause();
		action();
	}

	function markBeat() {
		if (!audio) return;
		const time = audio.trimStartMs + editor.playheadMs;
		editor.patchAudio(toggleBeat(audio, time));
	}

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		const files = [...(event.dataTransfer?.files ?? [])];
		if (files.length > 0) void importer.addFiles(files);
	}
</script>

<section
	class="flex flex-col gap-3 text-sm"
	aria-label="Timeline"
	ondragover={(event) => event.preventDefault()}
	ondrop={handleDrop}
>
	<div class="flex flex-wrap items-center gap-2 max-lg:order-1">
		<IconButton
			variant="default"
			label="Fill beats"
			disabled={editor.timelineBeats.length === 0}
			onclick={() => edit(() => editor.fillBeats(Number(every)))}
		>
			<WandSparkles />
		</IconButton>
		<Select.Root type="single" bind:value={every}>
			<Select.Trigger class="data-[size=default]:h-10" aria-label="Fill">
				{stepLabel(every)}
			</Select.Trigger>
			<Select.Content>
				{#each BEAT_STEPS as step (step)}
					<Select.Item value={step} label={stepLabel(step)} />
				{/each}
			</Select.Content>
		</Select.Root>
		<IconButton label="Duplicate" onclick={() => edit(() => editor.duplicateClip())}>
			<Copy />
		</IconButton>
		<IconButton
			label="Delete clip"
			disabled={isBlank(editor.project)}
			onclick={() => edit(() => editor.removeClip())}
		>
			<Trash2 />
		</IconButton>
		<IconButton label="Nudge earlier" disabled={!canMove} onclick={() => nudge(-1)}>
			<ChevronLeft />
		</IconButton>
		<IconButton label="Nudge later" disabled={!canMove} onclick={() => nudge(1)}>
			<ChevronRight />
		</IconButton>
		<p class="text-muted-foreground" role="status">{hint}</p>
		<p class="ml-auto text-muted-foreground tabular-nums">
			{(editor.playheadMs / 1000).toFixed(1)} / {(editor.project.durationMs / 1000).toFixed(1)} s
		</p>
	</div>

	<div class="flex gap-2">
		<AddMenu />
		<Timeline {isSnapping} />
	</div>

	{#if audio}
		<div class="flex flex-wrap items-center gap-x-6 gap-y-1 max-lg:order-2">
			<span class="max-w-40 truncate text-muted-foreground" title={audio.name}>{audio.name}</span>
			<SliderField
				label="Start at"
				text="Start at {(audio.trimStartMs / 1000).toFixed(1)} s"
				value={audio.trimStartMs}
				max={Math.max(TRIM_STEP_MS, maxStartMs)}
				step={TRIM_STEP_MS}
				disabled={maxStartMs < TRIM_STEP_MS}
				onchange={(trimStartMs: number) => editor.patchAudio({ trimStartMs }, 'trim')}
				onrelease={endGesture}
			/>
			<SliderField
				label="Sensitivity"
				value={studio.sensitivity}
				max={1}
				step={0.05}
				onchange={(value: number) => studio.setSensitivity(value)}
				onrelease={endGesture}
			/>
			<IconButton label="Mark beat" onclick={markBeat}><Drum /></IconButton>
			<CheckField label="Snap to beats" bind:checked={isSnapping} />
		</div>
	{/if}
</section>
