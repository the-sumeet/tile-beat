<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { onDestroy } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import Redo2 from '@lucide/svelte/icons/redo-2';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import { AudioStudio } from '../../audio/studio.svelte';
	import { Editor } from '../../project/editor.svelte';
	import { Autosave } from '../../storage/autosave.svelte';
	import { Importer } from '../../storage/importer.svelte';
	import * as Alert from '../ui/alert';
	import * as Tabs from '../ui/tabs';
	import * as Tooltip from '../ui/tooltip';
	import TimelinePanel from './TimelinePanel.svelte';
	import { setAutosave, setEditor, setImporter, setStudio } from './context';
	import ExportDialog from './ExportDialog.svelte';
	import GridPicker from './GridPicker.svelte';
	import IconButton from './IconButton.svelte';
	import ImageCollection from './ImageCollection.svelte';
	import Stage from './Stage.svelte';
	import TileInspector from './TileInspector.svelte';

	const TOOLTIP_DELAY_MS = 400;
	const PANELS = ['Timeline', 'Tiles', 'Images'] as const;
	type Panel = (typeof PANELS)[number];

	let panel = $state<Panel>('Timeline');
	const editor = setEditor(new Editor());
	const studio = setStudio(new AudioStudio(editor));
	const autosave = setAutosave(new Autosave(editor, studio));
	const importer = setImporter(new Importer(editor, studio, autosave, () => (panel = 'Images')));
	onDestroy(() => {
		autosave.close();
		void studio.dispose();
	});
	let isReady = $state(false);

	void autosave.open().then(() => (isReady = true));
	$effect(() => {
		if (isReady) return autosave.schedule(editor.project);
	});

	const togglePlay = () => (studio.isPlaying ? studio.pause() : void studio.play());
	let showChanges = $state(false);

	/** Wide screens show every panel at once; smaller ones put them in tabs. */
	const isWide = new MediaQuery('min-width: 1024px');

	/** Text fields undo their own typing, and an open dialog hides what would be undone. */
	const SHORTCUT_OWNERS = 'input:not([type]), input[type=text], input[type=number], [role=dialog]';
	const ownsShortcuts = (target: EventTarget | null) =>
		target instanceof Element && target.closest(SHORTCUT_OWNERS) !== null;

	function handleKeydown(event: KeyboardEvent) {
		if (!isReady || ownsShortcuts(event.target)) return;
		const isIdle = event.target === document.body;
		if (event.key === ' ' && isIdle) {
			event.preventDefault();
			togglePlay();
			return;
		}
		if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return;
		event.preventDefault();
		if (event.shiftKey) editor.redo();
		else editor.undo();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#snippet notice(message: string, dismiss: () => void)}
	<Alert.Root>
		<Alert.Description>{message}</Alert.Description>
		<Alert.Action>
			<IconButton label="Dismiss" variant="ghost" onclick={dismiss}><X /></IconButton>
		</Alert.Action>
	</Alert.Root>
{/snippet}

{#snippet panelContent(name: Panel)}
	{#if name === 'Timeline'}
		<TimelinePanel />
	{:else if name === 'Tiles'}
		<TileInspector bind:showChanges />
	{:else}
		<ImageCollection />
	{/if}
{/snippet}

<Tooltip.Provider delayDuration={TOOLTIP_DELAY_MS}>
	<div class="fixed inset-x-4 top-16 z-50 mx-auto flex max-w-md flex-col gap-2">
		{#if autosave.isWaiting}
			<Alert.Root>
				<Alert.Description>
					Tile Beat is open in another tab. Close that tab to carry on here.
				</Alert.Description>
			</Alert.Root>
		{/if}
		{#if autosave.message}
			{@render notice(autosave.message, () => (autosave.message = ''))}
		{/if}
		{#each importer.errors as error (error)}
			{@render notice(
				error,
				() => (importer.errors = importer.errors.filter((other) => other !== error))
			)}
		{/each}
	</div>

	<div
		inert={!isReady}
		aria-busy={!isReady}
		class="flex h-dvh flex-col overflow-hidden lg:grid lg:grid-cols-[17rem_minmax(0,1fr)_18rem] lg:grid-rows-[auto_minmax(0,1fr)_auto]"
	>
		<header class="flex items-center gap-2 border-b px-4 py-2 lg:col-span-3">
			<h1 class="mr-auto font-semibold max-sm:sr-only">Tile Beat</h1>
			<div class="max-sm:mr-auto"><GridPicker /></div>
			<IconButton
				label="Undo"
				variant="ghost"
				disabled={!editor.canUndo}
				onclick={() => editor.undo()}
			>
				<Undo2 />
			</IconButton>
			<IconButton
				label="Redo"
				variant="ghost"
				disabled={!editor.canRedo}
				onclick={() => editor.redo()}
			>
				<Redo2 />
			</IconButton>
			<IconButton label={studio.isPlaying ? 'Pause' : 'Play'} onclick={togglePlay}>
				{#if studio.isPlaying}<Pause />{:else}<Play />{/if}
			</IconButton>
			<ExportDialog />
		</header>

		<main class="min-h-0 flex-1 p-3 lg:col-start-2 lg:row-start-2">
			<Stage {showChanges} />
		</main>
		<!-- Scrolling panels are positioned, so hidden labels inside them cannot stretch the page. -->
		{#if isWide.current}
			<div
				class="relative col-start-1 row-start-2 overflow-y-auto border-r p-4"
				inert={studio.isPlaying}
			>
				{@render panelContent('Images')}
			</div>
			<div
				class="relative col-start-3 row-start-2 overflow-y-auto border-l p-4"
				inert={studio.isPlaying}
			>
				{@render panelContent('Tiles')}
			</div>
			<div class="relative col-span-3 row-start-3 border-t p-4">
				{@render panelContent('Timeline')}
			</div>
		{:else}
			<Tabs.Root bind:value={panel} class="shrink-0 gap-0 border-t">
				{#each PANELS as name (name)}
					<Tabs.Content
						value={name}
						class="relative h-60 flex-none overflow-y-auto overscroll-contain p-4"
						inert={studio.isPlaying && name !== 'Timeline'}
					>
						{@render panelContent(name)}
					</Tabs.Content>
				{/each}
				<div class="border-t px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
					<Tabs.List class="w-full group-data-horizontal/tabs:h-11" aria-label="Panels">
						{#each PANELS as name (name)}
							<Tabs.Trigger value={name}>{name}</Tabs.Trigger>
						{/each}
					</Tabs.List>
				</div>
			</Tabs.Root>
		{/if}
	</div>
</Tooltip.Provider>
