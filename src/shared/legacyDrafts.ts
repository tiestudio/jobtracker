import type { EntryStore } from './store';
import { withDefaults, type ApplicationEntry } from './types';

// "Park as draft" was removed once the dashboard existed: every entry is
// autosaved and can be reopened there. This moves any drafts parked before
// that into the saved applications, once. Drafts are only deleted after all
// of them were saved, so a failure just retries on the next panel open.
const KEY = 'drafts';

export async function migrateLegacyDrafts(store: EntryStore): Promise<void> {
  const stored = await chrome.storage.local.get(KEY);
  const drafts = stored[KEY] as ApplicationEntry[] | undefined;
  if (drafts === undefined) return;
  for (const draft of drafts) await store.upsert(withDefaults(draft));
  await chrome.storage.local.remove(KEY);
}
