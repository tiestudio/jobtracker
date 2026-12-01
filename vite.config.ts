import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.config.ts';

export default defineConfig({
  plugins: [preact(), crx({ manifest })],
  build: {
    rollupOptions: {
      // The dashboard isn't referenced by the manifest (the side panel opens
      // it in a tab), so it must be listed as an extra entry to be built.
      input: { dashboard: 'src/dashboard/index.html' },
    },
  },
});
