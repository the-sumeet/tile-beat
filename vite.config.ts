import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// The app runs entirely in the browser, so it ships as static files.
			adapter: adapter(),
			paths: {
				base: process.env.GITHUB_ACTIONS === 'true' ? '/tile-beat' : ''
			}
		})
	],
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node',
		coverage: {
			include: ['src/lib/{project,render,export,audio,timeline}/**/*.ts'],
			// These only wrap browser media APIs, so the Playwright tests cover them.
			exclude: [
				'src/lib/audio/{analyse,beats.worker,decode,studio.svelte}.ts',
				'src/lib/export/{export-video,support}.ts'
			],
			thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 }
		}
	}
});
