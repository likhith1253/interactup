import { defineConfig, devices } from '@playwright/test';

const gl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
export default defineConfig({
  testDir: 'tests/e2e', timeout: 90_000, workers: 3, fullyParallel: true, reporter: 'list',
  use: { baseURL: 'http://localhost:4173', trace: 'off', actionTimeout: 15_000 },
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 }, permissions: ['microphone', 'clipboard-read', 'clipboard-write'],
      launchOptions: { args: [...gl, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=tests/fixtures/voice.wav'] } } },
    { name: 'phone', grep: /@phone/, use: { ...devices['Pixel 7'], launchOptions: { args: gl } } },
  ],
});
