<script lang="ts">
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Music from '@lucide/svelte/icons/music';
	import Plus from '@lucide/svelte/icons/plus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Square from '@lucide/svelte/icons/square';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { createProject } from '../../project/frames';
	import { createSampleProject } from '../../project/sample';
	import type { Project } from '../../project/types';
	import * as DropdownMenu from '../ui/dropdown-menu';
	import { getEditor, getImporter, getStudio } from './context';

	const editor = getEditor();
	const studio = getStudio();
	const importer = getImporter();
	let imageInput: HTMLInputElement;
	let audioInput: HTMLInputElement;

	/** Copies the chosen files, then resets so the same file can be chosen again. */
	function takeFiles(input: HTMLInputElement): readonly File[] {
		const files = [...(input.files ?? [])];
		input.value = '';
		return files;
	}

	function chooseAudio() {
		const [file] = takeFiles(audioInput);
		if (file) void importer.addAudio(file);
	}

	function addBlankClip() {
		studio.pause();
		editor.addBlankClip();
	}

	function replaceProject(project: Project) {
		studio.pause();
		editor.replaceProject(project);
	}
</script>

<input
	bind:this={imageInput}
	type="file"
	accept="image/*"
	multiple
	class="hidden"
	aria-label="Choose images from the timeline"
	onchange={() => void importer.addFiles(takeFiles(imageInput))}
/>
<input
	bind:this={audioInput}
	type="file"
	accept="audio/*"
	class="hidden"
	aria-label="Choose audio"
	onchange={chooseAudio}
/>

<DropdownMenu.Root>
	<DropdownMenu.Trigger
		class="flex w-12 shrink-0 items-center justify-center rounded-lg border border-dashed bg-card hover:border-foreground disabled:opacity-50"
		aria-label="Add to timeline"
		disabled={importer.isBusy}
	>
		{#if importer.isBusy}<LoaderCircle class="size-5 animate-spin" />{:else}<Plus
				class="size-5"
			/>{/if}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="start" class="w-52">
		<DropdownMenu.Item class="min-h-11" onSelect={addBlankClip}>
			<Square /> Blank frame
		</DropdownMenu.Item>
		<DropdownMenu.Item class="min-h-11" onSelect={() => imageInput.click()}>
			<ImagePlus /> Images
		</DropdownMenu.Item>
		<DropdownMenu.Item class="min-h-11" onSelect={() => audioInput.click()}>
			<Music />
			{editor.project.audio ? 'Replace audio' : 'Audio'}
		</DropdownMenu.Item>
		<DropdownMenu.Separator />
		<DropdownMenu.Item class="min-h-11" onSelect={() => replaceProject(createSampleProject())}>
			<Sparkles /> Try a sample
		</DropdownMenu.Item>
		<DropdownMenu.Item
			class="min-h-11"
			onSelect={() => replaceProject(createProject(editor.project.grid))}
		>
			<RotateCcw /> Start over
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
