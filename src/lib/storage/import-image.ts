import type { ImportedAsset } from '../project/editor.svelte';

const MAX_EDGE = 2160;
const MAX_FILE_BYTES = 50_000_000;

export class ImageImportError extends Error {
	override name = 'ImageImportError';
}

async function decode(file: File): Promise<ImageBitmap> {
	try {
		return await createImageBitmap(file);
	} catch (cause) {
		throw new ImageImportError(
			`Couldn’t open ${file.name}. Use a JPEG, PNG or WebP image. HEIC photos work only in some browsers.`,
			{ cause }
		);
	}
}

/** Shrinks large photos so a full tray stays within phone memory limits. */
async function limitSize(source: ImageBitmap): Promise<ImageBitmap> {
	const scale = MAX_EDGE / Math.max(source.width, source.height);
	if (scale >= 1) return source;
	const resized = await createImageBitmap(source, {
		resizeWidth: Math.max(1, Math.round(source.width * scale)),
		resizeHeight: Math.max(1, Math.round(source.height * scale)),
		resizeQuality: 'high'
	});
	source.close();
	return resized;
}

export const decodeImage = async (file: File): Promise<ImageBitmap> =>
	limitSize(await decode(file));

export async function importImage(file: File): Promise<ImportedAsset> {
	if (file.size > MAX_FILE_BYTES) {
		throw new ImageImportError(`${file.name} is larger than 50 MB.`);
	}
	const image = await decodeImage(file);
	return {
		asset: {
			id: crypto.randomUUID(),
			name: file.name,
			width: image.width,
			height: image.height
		},
		image
	};
}
