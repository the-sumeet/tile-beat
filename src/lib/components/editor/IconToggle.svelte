<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Toggle } from '../ui/toggle';
	import Tip from './Tip.svelte';

	interface Props {
		/** Read out by screen readers and shown on hover. */
		label: string;
		pressed: boolean;
		variant?: 'default' | 'outline';
		onchange: (pressed: boolean) => void;
		children: Snippet;
	}
	let { label, pressed, variant = 'outline', onchange, children }: Props = $props();
</script>

<Tip {label}>
	{#snippet control(props: Record<string, unknown>)}
		<Toggle
			{...props}
			{variant}
			class="size-10 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
			aria-label={label}
			bind:pressed={() => pressed, onchange}
		>
			{@render children()}
		</Toggle>
	{/snippet}
</Tip>
