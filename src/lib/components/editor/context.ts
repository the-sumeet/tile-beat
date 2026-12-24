import { createContext } from 'svelte';
import type { AudioStudio } from '../../audio/studio.svelte';
import type { Editor } from '../../project/editor.svelte';
import type { Importer } from '../../storage/importer.svelte';
import type { Autosave } from '../../storage/autosave.svelte';

export const [getEditor, setEditor] = createContext<Editor>();
export const [getStudio, setStudio] = createContext<AudioStudio>();
export const [getAutosave, setAutosave] = createContext<Autosave>();
export const [getImporter, setImporter] = createContext<Importer>();
