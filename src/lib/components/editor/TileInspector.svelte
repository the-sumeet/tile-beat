<script lang="ts">
	import DropletOff from '@lucide/svelte/icons/droplet-off';
	import { Label } from '../ui/label';
	import CheckField from './CheckField.svelte';
	import IconButton from './IconButton.svelte';
	import SliderField from './SliderField.svelte';
	import { getEditor } from './context';

	let { showChanges = $bindable(false) }: { showChanges?: boolean } = $props();

	/** What transparent areas look like in the exported video. */
	const VIDEO_BLACK = '#000000';
	const colourId = $props.id();
	const editor = getEditor();
	const first = $derived(editor.currentFrame.tiles[editor.targets[0]]);
	const count = $derived(editor.selection.length);
	const heading = $derived(
		count === 0 ? 'Editing all tiles' : `Editing ${count} ${count === 1 ? 'tile' : 'tiles'}`
	);
	const endGesture = () => editor.endGesture();
</script>

<section class="flex flex-col gap-4 text-sm" aria-label="Tile settings">
	<h2 class="font-medium">{heading}</h2>

	{#if editor.repeatCount > 1}
		<p class="text-muted-foreground">
			This frame repeats {editor.repeatCount} times. Changes show in all of them.
		</p>
	{/if}

	<div class="flex flex-wrap gap-x-4">
		<CheckField
			label="Show changes"
			title="Outline tiles that differ from the last clip"
			bind:checked={showChanges}
		/>
	</div>

	<div class="flex items-center justify-between gap-3">
		<Label for={colourId}>Colour</Label>
		<div class="flex items-center gap-1">
			{#if first.background !== null}
				<IconButton
					label="Clear colour"
					variant="ghost"
					onclick={() => editor.patchTiles({ background: null })}
				>
					<DropletOff />
				</IconButton>
			{/if}
			<input
				id={colourId}
				type="color"
				class="h-10 w-16 rounded-md border border-input bg-transparent p-1"
				value={first.background ?? VIDEO_BLACK}
				oninput={(e) => editor.patchTiles({ background: e.currentTarget.value }, 'colour')}
				onchange={endGesture}
			/>
		</div>
	</div>
	{#if first.background === null}
		<p class="text-muted-foreground">No colour set. See-through areas export as black.</p>
	{/if}
	<SliderField
		label="Dim"
		value={first.dim}
		max={1}
		step={0.05}
		onchange={(dim: number) => editor.patchTiles({ dim }, 'dim')}
		onrelease={endGesture}
	/>
</section>
