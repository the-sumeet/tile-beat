export interface Point {
	readonly x: number;
	readonly y: number;
}

interface PinchOptions {
	readonly getZoom: () => number;
	/** Asks for a new zoom. Whatever was at `from` should end up at `to`. */
	readonly onzoom: (zoom: number, from: Point, to: Point) => void;
	/** Called when a second finger lands. */
	readonly onstart?: () => void;
}

const WHEEL_STEP = 200;

const distance = ([a, b]: TouchList): number =>
	Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

const middle = ([a, b]: TouchList): Point => ({
	x: (a.clientX + b.clientX) / 2,
	y: (a.clientY + b.clientY) / 2
});

/** Zooms with two fingers, a trackpad pinch, or Ctrl/Cmd and scroll. */
export function pinchZoom({ getZoom, onzoom, onstart }: PinchOptions) {
	return (node: HTMLElement) => {
		let pinch: { distance: number; zoom: number; middle: Point } | null = null;

		const start = ({ touches }: TouchEvent) => {
			if (touches.length !== 2) return;
			onstart?.();
			pinch = { distance: distance(touches), zoom: getZoom(), middle: middle(touches) };
		};
		const move = (event: TouchEvent) => {
			const { touches } = event;
			if (!pinch || touches.length !== 2) return;
			event.preventDefault();
			const to = middle(touches);
			onzoom((pinch.zoom * distance(touches)) / pinch.distance, pinch.middle, to);
			pinch = { ...pinch, middle: to };
		};
		const end = () => (pinch = null);
		const wheel = (event: WheelEvent) => {
			if (!event.ctrlKey && !event.metaKey) return;
			event.preventDefault();
			const at = { x: event.clientX, y: event.clientY };
			onzoom(getZoom() * Math.exp(-event.deltaY / WHEEL_STEP), at, at);
		};

		// Registered by hand because they must be able to cancel the browser's own zoom.
		const controller = new AbortController();
		const options = { passive: false, signal: controller.signal };
		node.addEventListener('touchstart', start, options);
		node.addEventListener('touchmove', move, options);
		node.addEventListener('touchend', end, options);
		node.addEventListener('touchcancel', end, options);
		node.addEventListener('wheel', wheel, options);
		return () => controller.abort();
	};
}
