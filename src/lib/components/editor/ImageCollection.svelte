<script lang="ts">
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import ListX from '@lucide/svelte/icons/list-x';
	import type { FillMode } from '../../project/editor.svelte';
	import { Button } from '../ui/button';
	import { Checkbox } from '../ui/checkbox';
	import { Label } from '../ui/label';
	import * as RadioGroup from '../ui/radio-group';
	import AssetThumb from './AssetThumb.svelte';
	import IconButton from './IconButton.svelte';
	import { getEditor, getImporter } from './context';

	const id = $props.id();
	const editor = getEditor();
	const importer = getImporter();
	const MODES: readonly { value: FillMode; label: string }[] = [
		{ value: 'spread', label: 'Spread across tiles' },
		{ value: 'repeat', label: 'Repeat in each' }
	];
	let input: HTMLInputElement;

	const target = $derived.by(() => {
		const count = editor.selection.length;
		if (count === 0) return 'all tiles';
		return count === 1 ? '1 tile' : `${count} tiles`;
	});

	const hasImages = $derived(editor.project.assets.length > 0);
	const hasPicked = $derived(editor.project.assets.some(({ id }) => editor.picked.includes(id)));
	const pool = $derived.by(() => {
		const count = editor.randomPool.length;
		const noun = count === 1 ? 'image' : 'images';
		if (hasPicked) return `${count} checked ${noun}`;
		return count === 1 ? 'your 1 image' : `all ${count} images`;
	});

	function addChosen() {
		const files = [...(input.files ?? [])];
		input.value = '';
		void importer.addFiles(files);
	}

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		const files = [...(event.dataTransfer?.files ?? [])];
		if (files.length > 0) void importer.addFiles(files);
	}
</script>

<section
	class="flex h-full flex-col gap-2 text-sm lg:gap-3"
	aria-label="Images"
	ondragover={(event) => event.preventDefault()}
	ondrop={handleDrop}
>
	<input
		bind:this={input}
		type="file"
		accept="image/*"
		multiple
		class="hidden"
		aria-label="Choose images"
		onchange={addChosen}
	/>
	<!-- Everything but the images stays put. On phones it fits one row, to leave them room. -->
	<div class="flex shrink-0 flex-wrap items-center gap-2">
		<Button
			variant="outline"
			class={['h-11 lg:flex-1', hasImages ? 'max-sm:w-11' : 'flex-1']}
			disabled={importer.isBusy}
			onclick={() => input.click()}
		>
			<ImagePlus />
			<span class={{ 'max-sm:sr-only': hasImages }}>
				{importer.isBusy ? 'Adding…' : 'Add images'}
			</span>
		</Button>
		{#if hasImages}
			<IconButton
				label="Uncheck all images"
				class="size-11"
				disabled={!hasPicked}
				onclick={() => editor.clearPicked()}
			>
				<ListX />
			</IconButton>
			<RadioGroup.Root
				class="flex w-auto flex-col gap-0 sm:flex-row sm:gap-4 lg:basis-full lg:flex-col lg:gap-0"
				aria-label="How an image fills several tiles"
				bind:value={() => editor.fillMode, (value) => (editor.fillMode = value)}
			>
				{#each MODES as { value, label } (value)}
					<div class="flex min-h-6 items-center gap-2 lg:min-h-8">
						<RadioGroup.Item {value} id="{id}-{value}" />
						<Label for="{id}-{value}">{label}</Label>
					</div>
				{/each}
			</RadioGroup.Root>
		{/if}
	</div>

	{#if hasImages}
		<p class="shrink-0 text-muted-foreground">Filling {target}. Dice uses {pool}.</p>
		<ul
			class="relative -m-1 grid min-h-20 flex-1 auto-rows-max grid-cols-4 gap-2 overflow-y-auto overscroll-contain p-1 sm:grid-cols-6 lg:grid-cols-3"
		>
			{#each editor.project.assets as asset (asset.id)}
				<li class="relative">
					<button
						type="button"
						class="block aspect-square w-full overflow-hidden rounded-md border hover:border-foreground"
						aria-label="Fill with {asset.name}"
						disabled={importer.isBusy}
						onclick={() => editor.fillWith(asset)}
					>
						<AssetThumb image={editor.images.get(asset.id)} />
					</button>
					<!-- The touch area stays inside this image, so it cannot catch taps on the next one. -->
					<Checkbox
						class="absolute top-1 right-1 size-5 bg-background/80 after:-top-1 after:-right-1 after:-bottom-2 after:-left-2 dark:bg-background/80"
						aria-label="Pick {asset.name}"
						bind:checked={
							() => editor.picked.includes(asset.id),
							(isPicked) => editor.setPicked(asset.id, isPicked)
						}
					/>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted-foreground">
			Add run photos or images shared from Strava. They stay on this device.
		</p>
	{/if}
</section>
