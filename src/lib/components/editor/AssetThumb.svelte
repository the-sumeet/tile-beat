<script lang="ts">
	let { image }: { image: ImageBitmap | undefined } = $props();
	const SIZE = 160;

	function draw(canvas: HTMLCanvasElement) {
		const ctx = canvas.getContext('2d');
		if (!ctx || !image) return;
		canvas.width = SIZE;
		canvas.height = SIZE;
		const side = Math.min(image.width, image.height);
		const left = (image.width - side) / 2;
		const top = (image.height - side) / 2;
		ctx.drawImage(image, left, top, side, side, 0, 0, SIZE, SIZE);
	}
</script>

<canvas {@attach draw} class="h-full w-full" aria-hidden="true"></canvas>
