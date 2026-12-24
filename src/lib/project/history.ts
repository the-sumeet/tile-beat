export const HISTORY_LIMIT = 100;

export interface History<T> {
	readonly past: readonly T[];
	readonly present: T;
	readonly future: readonly T[];
}

export const createHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] });

export function commit<T>(history: History<T>, next: T): History<T> {
	if (next === history.present) return history;
	return {
		past: [...history.past, history.present].slice(-HISTORY_LIMIT),
		present: next,
		future: []
	};
}

export function undo<T>(history: History<T>): History<T> {
	if (history.past.length === 0) return history;
	return {
		past: history.past.slice(0, -1),
		present: history.past[history.past.length - 1],
		future: [history.present, ...history.future]
	};
}

export function redo<T>(history: History<T>): History<T> {
	if (history.future.length === 0) return history;
	const [present, ...future] = history.future;
	return { past: [...history.past, history.present], present, future };
}

/** Replaces the current state without adding an undo step. */
export const amend = <T>(history: History<T>, present: T): History<T> => ({ ...history, present });
