import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: true,
	timeout: 180_000,
	use: { baseURL: `http://localhost:${PORT}`, acceptDownloads: true },
	// Serves the existing build; `npm run test:e2e` builds first.
	webServer: {
		command: `npm run preview -- --port ${PORT} --strictPort`,
		port: PORT,
		reuseExistingServer: false
	},
	projects: [
		// Installed Chrome, because bundled Chromium may lack H.264 and AAC.
		{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
		{ name: 'webkit', use: { ...devices['Desktop Safari'] } },
		{
			name: 'android',
			use: { ...devices['Pixel 7'], channel: 'chrome' }
		},
		{ name: 'iphone', use: { ...devices['iPhone 15'] } }
	]
});
