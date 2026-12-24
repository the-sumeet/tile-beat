import { DEFAULT_SIZE, type Project } from './types';

/** Empty tiles used to be saved with this grey instead of being transparent. */
const LEGACY_BACKGROUND = '#18181b';

/** Brings a project saved by an earlier version up to date. */
export const upgradeProject = (project: Project): Project => ({
	...project,
	// Every video was the default size before sizes were saved.
	grid: { ...DEFAULT_SIZE, ...project.grid },
	frames: project.frames.map((frame) => ({
		...frame,
		tiles: frame.tiles.map((tile) =>
			tile.background === LEGACY_BACKGROUND ? { ...tile, background: null } : tile
		)
	}))
});
