import type { AudioStudio } from '../audio/studio.svelte';
import type { Editor, ImportedAsset } from '../project/editor.svelte';
import type { Autosave } from './autosave.svelte';
import { importImage } from './import-image';

/** Turns chosen or dropped files into project content, collecting any problems to show. */
export class Importer {
	#editor: Editor;
	#studio: AudioStudio;
	#autosave: Autosave;
	#onImages: () => void;
	isBusy = $state(false);
	errors = $state.raw<readonly string[]>([]);

	constructor(
		editor: Editor,
		studio: AudioStudio,
		autosave: Autosave,
		/** Called when new images are ready to use. */
		onImages: () => void
	) {
		this.#editor = editor;
		this.#studio = studio;
		this.#autosave = autosave;
		this.#onImages = onImages;
	}

	/** Images join the collection, and an audio file becomes the soundtrack. */
	async addFiles(files: readonly File[]): Promise<void> {
		const audio = files.find((file) => file.type.startsWith('audio/'));
		const images = files.filter((file) => !file.type.startsWith('audio/'));
		await this.#run(async () => {
			if (audio) await this.#try(audio, () => this.#addAudio(audio));
			const imported = await this.#importImages(images);
			this.#editor.addAssets(imported);
			if (imported.length > 0) this.#onImages();
		});
	}

	addAudio(file: File): Promise<void> {
		return this.#run(() => this.#try(file, () => this.#addAudio(file)));
	}

	async #run(action: () => Promise<void>): Promise<void> {
		this.isBusy = true;
		this.errors = [];
		this.#studio.pause();
		try {
			await action();
		} finally {
			this.isBusy = false;
		}
	}

	async #try(file: File, action: () => Promise<void>): Promise<void> {
		try {
			await action();
		} catch (error) {
			console.error('Import failed', error);
			const message = error instanceof Error ? error.message : `Couldn’t open ${file.name}.`;
			// Files can share a name, and one message is enough for the same problem.
			if (!this.errors.includes(message)) this.errors = [...this.errors, message];
		}
	}

	async #addAudio(file: File): Promise<void> {
		const id = await this.#studio.importFile(file);
		await this.#autosave.keepFile(id, file);
	}

	/** Decodes one at a time, because full-size photos use a lot of memory. */
	async #importImages(files: readonly File[]): Promise<readonly ImportedAsset[]> {
		let imported: readonly ImportedAsset[] = [];
		for (const file of files) {
			await this.#try(file, async () => {
				const item = await importImage(file);
				await this.#autosave.keepFile(item.asset.id, file);
				imported = [...imported, item];
			});
		}
		return imported;
	}
}
