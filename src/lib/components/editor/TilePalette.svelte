<script lang="ts">
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import Brush from '@lucide/svelte/icons/brush';
	import Dices from '@lucide/svelte/icons/dices';
	import Eraser from '@lucide/svelte/icons/eraser';
	import Grid2x2Check from '@lucide/svelte/icons/grid-2x2-check';
	import ImageOff from '@lucide/svelte/icons/image-off';
	import Maximize from '@lucide/svelte/icons/maximize';
	import Shuffle from '@lucide/svelte/icons/shuffle';
	import SquareDashed from '@lucide/svelte/icons/square-dashed';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import { Separator } from '../ui/separator';
	import { getEditor, getImporter, getStudio } from './context';
	import IconButton from './IconButton.svelte';
	import IconToggle from './IconToggle.svelte';

	interface Props {
		canZoomIn: boolean;
		canZoomOut: boolean;
		onzoomin: () => void;
		onzoomout: () => void;
		onfit: () => void;
	}
	let { canZoomIn, canZoomOut, onzoomin, onzoomout, onfit }: Props = $props();

	const editor = getEditor();
	const importer = getImporter();
	const studio = getStudio();
	const count = $derived(editor.selection.length);
	const hasImage = $derived(
		editor.targets.some((i) => editor.currentFrame.tiles[i].assetId !== null)
	);

	/** Goes back to the brush, as there is nothing left to erase. */
	function clearSelection() {
		editor.clearSelection();
		editor.tool = 'brush';
	}
</script>

<!-- Everything that acts on tiles lives here: choose them, change them, look closer. -->
<div
	class="flex shrink-0 [scrollbar-width:none] flex-col gap-1 overflow-y-auto lg:gap-2 [@media(max-height:700px)]:[&_button]:size-9"
	role="toolbar"
	aria-label="Tile tools"
	aria-orientation="vertical"
>
	<div class="grid grid-cols-2 gap-0.5 lg:gap-1" role="group" aria-label="Select">
		<IconToggle
			label="Brush"
			variant="default"
			pressed={editor.tool === 'brush'}
			onchange={() => (editor.tool = 'brush')}
		>
			<Brush />
		</IconToggle>
		<IconToggle
			label="Eraser"
			variant="default"
			pressed={editor.tool === 'eraser'}
			onchange={() => (editor.tool = 'eraser')}
		>
			<Eraser />
		</IconToggle>
		<IconButton label="Select all tiles" variant="ghost" onclick={() => editor.selectAll()}>
			<Grid2x2Check />
		</IconButton>
		<IconButton
			label="Clear selection"
			variant="ghost"
			disabled={count === 0}
			onclick={clearSelection}
		>
			<SquareDashed />
		</IconButton>
	</div>
	<Separator />
	<div
		class="grid grid-cols-2 gap-0.5 lg:gap-1"
		role="group"
		aria-label="Change"
		inert={studio.isPlaying}
	>
		<IconButton
			label="Fill randomly"
			variant="ghost"
			disabled={importer.isBusy || editor.project.assets.length === 0}
			onclick={() => editor.fillRandomly()}
		>
			<Dices />
		</IconButton>
		<IconButton
			label="Shuffle"
			variant="ghost"
			disabled={count === 1}
			onclick={() => editor.shuffle()}
		>
			<Shuffle />
		</IconButton>
		<IconButton
			label="Swap"
			variant="ghost"
			disabled={count !== 2}
			onclick={() => editor.swapSelected()}
		>
			<ArrowLeftRight />
		</IconButton>
		<IconButton
			label="Remove image"
			variant="ghost"
			disabled={!hasImage}
			onclick={() => editor.patchTiles({ assetId: null })}
		>
			<ImageOff />
		</IconButton>
	</div>
	<Separator />
	<div class="grid grid-cols-2 gap-0.5 lg:gap-1" role="group" aria-label="Zoom">
		<IconButton label="Zoom in" variant="ghost" disabled={!canZoomIn} onclick={onzoomin}>
			<ZoomIn />
		</IconButton>
		<IconButton label="Zoom out" variant="ghost" disabled={!canZoomOut} onclick={onzoomout}>
			<ZoomOut />
		</IconButton>
		<IconButton label="Fit canvas" variant="ghost" disabled={!canZoomOut} onclick={onfit}>
			<Maximize />
		</IconButton>
	</div>
</div>
