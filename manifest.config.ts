import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json' with { type: 'json' };

export default defineManifest({
  manifest_version: 3,
  // TEMP: dev label so it isn't confused with the personal version. Revert to
  // 'Job Tracker' before publishing.
  name: 'Job Tracker (Public DEV)',
  description: 'A side panel form that autosaves job applications to a Google Sheet.',
  version: pkg.version,
  side_panel: {
    default_path: 'src/sidepanel/index.html',
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  permissions: ['storage', 'unlimitedStorage', 'sidePanel', 'identity', 'scripting'],
  // Sheets API only granted upfront — no broad http(s)://*/* like the old
  // "Submitted" project's always-on content script. Page-detection instead
  // requests http(s)://*/* as an *optional* permission (see detection.ts),
  // via a native one-time "Allow access to this site?" prompt triggered by
  // the Detect button click — activeTab doesn't apply here since a side
  // panel button click isn't a recognized activeTab-granting gesture.
  host_permissions: ['https://sheets.googleapis.com/*'],
  optional_host_permissions: ['http://*/*', 'https://*/*'],
  oauth2: {
    // "Chrome Extension" OAuth client for the unpacked dev build's ID.
    // Before publishing, replace with a client created for the Chrome Web
    // Store item ID (it differs from the unpacked ID).
    client_id: '640662807616-9lm0m2a1tmt1d274i2vq0ipknnimigi5.apps.googleusercontent.com',
    // drive.file (non-sensitive) only grants access to files this app
    // created, which is all it needs: it creates its own spreadsheet and
    // reads/writes only that one.
    scopes: ['https://www.googleapis.com/auth/drive.file'],
  },
  icons: {
    16: 'public/icons/icon16.png',
    32: 'public/icons/icon32.png',
    48: 'public/icons/icon48.png',
    128: 'public/icons/icon128.png',
  },
});
