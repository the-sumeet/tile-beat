import { describe, expect, test } from 'vitest';
import { commit, createHistory, HISTORY_LIMIT, redo, undo } from './history';

describe('history', () => {
	test('undoes and redoes a change', () => {
		const changed = commit(createHistory('a'), 'b');

		expect(undo(changed).present).toBe('a');
		expect(redo(undo(changed)).present).toBe('b');
	});

	test('a new change discards the redo branch', () => {
		const history = commit(undo(commit(createHistory('a'), 'b')), 'c');

		expect(redo(history).present).toBe('c');
	});

	test('does nothing at either end or when nothing changed', () => {
		const history = createHistory('a');

		expect(undo(history)).toBe(history);
		expect(redo(history)).toBe(history);
		expect(commit(history, 'a')).toBe(history);
	});

	test('caps stored states', () => {
		const history = Array.from({ length: HISTORY_LIMIT + 10 }, (_, i) => i + 1).reduce(
			commit<number>,
			createHistory(0)
		);

		expect(history.past).toHaveLength(HISTORY_LIMIT);
	});
});
