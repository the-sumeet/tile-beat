const LOCK_NAME = 'tile-beat-editor';
/** A reload can overlap with the old page for a moment, which is not worth a message. */
const NOTICE_DELAY_MS = 500;

/**
 * Waits until no other tab has the editor open, since tabs would overwrite each other's work.
 * Calls `onWait` if that takes a while. The returned function lets another tab take over, which
 * also happens by itself when this one closes.
 */
export async function acquireTabLock(onWait: () => void): Promise<() => void> {
	// Missing on pages served over plain HTTP, where the editor still works in a single tab.
	if (!('locks' in navigator)) return () => undefined;

	const notice = setTimeout(onWait, NOTICE_DELAY_MS);
	try {
		return await new Promise<() => void>((resolve, reject) => {
			navigator.locks
				.request(LOCK_NAME, () => new Promise<void>((release) => resolve(release)))
				.catch(reject);
		});
	} finally {
		clearTimeout(notice);
	}
}
