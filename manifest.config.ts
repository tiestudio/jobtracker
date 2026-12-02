import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json' with { type: 'json' };

// Chrome Extension OAuth clients (project 640662807616). Not secrets.
const OAUTH_CLIENT_STORE = '640662807616-4s1t7s61kscvq2kaf1uuro733so5a28r.apps.googleusercontent.com';
const OAUTH_CLIENT_DEV = '640662807616-9lm0m2a1tmt1d274i2vq0ipknnimigi5.apps.googleusercontent.com';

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
    // Google only accepts a "Chrome Extension" OAuth client from the
    // extension ID it was created for, so the store build and an unpacked
    // dev build need different clients. `npm run build` targets the store;
    // `npm run build:dev` targets the unpacked dev build.
    client_id: process.env.OAUTH_TARGET === 'dev' ? OAUTH_CLIENT_DEV : OAUTH_CLIENT_STORE,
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
