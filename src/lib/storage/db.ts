import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Project } from '../project/types';

const DB_NAME = 'tile-beat';
const DB_VERSION = 1;
const CURRENT = 'current';

/** Bytes rather than a Blob, because some WebKit modes cannot store Blobs. */
interface StoredFile {
	readonly name: string;
	readonly type: string;
	readonly bytes: ArrayBuffer;
}

interface Schema extends DBSchema {
	projects: { key: string; value: Project };
	files: { key: string; value: StoredFile };
}

let connection: Promise<IDBPDatabase<Schema>> | null = null;

function connect(): Promise<IDBPDatabase<Schema>> {
	connection ??= openDB<Schema>(DB_NAME, DB_VERSION, {
		upgrade(db) {
			db.createObjectStore('projects');
			db.createObjectStore('files');
		}
	}).catch((error: unknown) => {
		connection = null;
		throw error;
	});
	return connection;
}

export async function saveProject(project: Project): Promise<void> {
	await (await connect()).put('projects', project, CURRENT);
}

export async function loadProject(): Promise<Project | undefined> {
	return (await connect()).get('projects', CURRENT);
}

export async function saveFile(id: string, file: File): Promise<void> {
	const stored = { name: file.name, type: file.type, bytes: await file.arrayBuffer() };
	await (await connect()).put('files', stored, id);
}

export async function loadFile(id: string): Promise<File | undefined> {
	const stored = await (await connect()).get('files', id);
	return stored && new File([stored.bytes], stored.name, { type: stored.type });
}

/** Deletes stored files that the saved project no longer uses. */
export async function pruneFiles(usedIds: readonly string[]): Promise<void> {
	const db = await connect();
	const unused = (await db.getAllKeys('files')).filter((id) => !usedIds.includes(id));
	await Promise.all(unused.map((id) => db.delete('files', id)));
}
