<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Tooltip from '../ui/tooltip';

	interface Props {
		label: string;
		/** The control to describe. It must spread the given props. */
		control: Snippet<[Record<string, unknown>]>;
	}
	let { label, control }: Props = $props();
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props }: { props: Record<string, unknown> })}
			{@render control(props)}
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content>{label}</Tooltip.Content>
</Tooltip.Root>
