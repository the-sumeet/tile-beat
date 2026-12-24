import type { AudioStudio } from '../audio/studio.svelte';
import type { Editor } from '../project/editor.svelte';
import { upgradeProject } from '../project/legacy';
import type { Asset, Project } from '../project/types';
import { loadFile, loadProject, pruneFiles, saveFile, saveProject } from './db';
import { decodeImage } from './import-image';
import { acquireTabLock } from './tab-lock';

const SAVE_DELAY_MS = 400;

/** Keeps the project on this device. Failures are reported but never block editing. */
export class Autosave {
	#editor: Editor;
	#studio: AudioStudio;
	#releaseTab: (() => void) | null = null;
	/** What was on screen after opening. Saving it could only lose work, so changes come first. */
	#opened: Project | null = null;
	#hasChanged = false;
	message = $state('');
	/** True while another tab has the editor open. */
	isWaiting = $state(false);

	constructor(editor: Editor, studio: AudioStudio) {
		this.#editor = editor;
		this.#studio = studio;
	}

	async #guard(action: () => Promise<void>, message: string): Promise<void> {
		try {
			await action();
		} catch (error) {
			console.error(message, error);
			this.message = message;
		}
	}

	/** Saves after a short pause. Returns a function that cancels the pending save. */
	schedule(project: Project): (() => void) | undefined {
		this.#hasChanged ||= project !== this.#opened;
		if (!this.#hasChanged) return undefined;
		const timer = setTimeout(() => {
			void this.#guard(
				() => saveProject(project),
				'Your changes aren’t being saved on this device. Export before you close the page.'
			);
		}, SAVE_DELAY_MS);
		return () => clearTimeout(timer);
	}

	keepFile(id: string, file: File): Promise<void> {
		return this.#guard(
			() => saveFile(id, file),
			`${file.name} couldn’t be saved on this device. You’ll need to add it again next time.`
		);
	}

	/** Opens the last project once no other tab is using it. */
	async open(): Promise<void> {
		await this.#guard(async () => {
			this.#releaseTab = await acquireTabLock(() => (this.isWaiting = true));
		}, 'Close other Tile Beat tabs, or they may overwrite this one.');
		this.isWaiting = false;
		await this.#restore();
		this.#opened = this.#editor.project;
	}

	/** Lets another tab open the project. */
	close(): void {
		this.#releaseTab?.();
	}

	/** An image that no longer opens is reported and left out, keeping the rest of the project. */
	async #loadImage({ id, name }: Asset): Promise<ImageBitmap | null> {
		try {
			const file = await loadFile(id);
			if (file) return await decodeImage(file);
			this.message = `${name} is missing. Add it again.`;
		} catch (error) {
			console.error('Could not open a stored image', error);
			this.message = `${name} couldn’t be opened. Reload to try again, or add it again.`;
		}
		return null;
	}

	#restore(): Promise<void> {
		return this.#guard(async () => {
			const project = await loadProject();
			if (!project) return;
			// Filled once here and then only read.
			// eslint-disable-next-line svelte/prefer-svelte-reactivity
			const images = new Map<string, ImageBitmap>();
			for (const asset of project.assets) {
				const image = await this.#loadImage(asset);
				if (image) images.set(asset.id, image);
			}
			this.#editor.load(upgradeProject(project), images);
			const audioFile = project.audio && (await loadFile(project.audio.id));
			if (project.audio && audioFile) await this.#studio.restore(project.audio.id, audioFile);
			else if (project.audio) this.message = `${project.audio.name} is missing. Add it again.`;
			const audioIds = project.audio ? [project.audio.id] : [];
			await pruneFiles([...project.assets.map(({ id }) => id), ...audioIds]);
		}, 'Some of your last project couldn’t be restored. Reload to try again: new changes replace it.');
	}
}
