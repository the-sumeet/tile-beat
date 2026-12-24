<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '../../utils';
	import { Button } from '../ui/button';
	import Tip from './Tip.svelte';

	interface Props {
		/** Read out by screen readers and shown on hover. */
		label: string;
		onclick: () => void;
		variant?: 'default' | 'outline' | 'ghost';
		disabled?: boolean;
		class?: string;
		children: Snippet;
	}
	let {
		label,
		onclick,
		variant = 'outline',
		disabled = false,
		class: className,
		children
	}: Props = $props();
</script>

<Tip {label}>
	{#snippet control(props: Record<string, unknown>)}
		<Button
			{...props}
			{variant}
			{disabled}
			size="icon"
			class={cn('size-10', className)}
			aria-label={label}
			{onclick}
		>
			{@render children()}
		</Button>
	{/snippet}
</Tip>
