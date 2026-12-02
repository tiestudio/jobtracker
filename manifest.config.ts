import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json' with { type: 'json' };

export default defineManifest({
  manifest_version: 3,
  name: 'Job Tracker',
  // Max 132 characters (Chrome Web Store limit).
  description: 'Track your job applications: save postings from the side panel in one click and manage them in a private dashboard.',
  homepage_url: 'https://jobtracker.ties.digital',
  version: pkg.version,
  side_panel: {
    default_path: 'src/sidepanel/index.html',
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  permissions: ['storage', 'unlimitedStorage', 'sidePanel', 'identity', 'scripting'],
  // Only the Sheets API is granted upfront. "Fill from this page" requests
  // http(s)://*/* as an *optional* permission (see detection.ts) through
  // Chrome's one-time "Allow access to this site?" prompt when the button is
  // clicked; activeTab doesn't apply because a side panel click isn't an
  // activeTab-granting gesture.
  host_permissions: ['https://sheets.googleapis.com/*'],
  optional_host_permissions: ['http://*/*', 'https://*/*'],
  oauth2: {
    // TODO before submitting: replace with the "Chrome Extension" OAuth
    // client created for the Chrome Web Store item ID. This one belongs to
    // the unpacked dev build's ID, so Google sign-in fails in the store build
    // until it is swapped.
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
