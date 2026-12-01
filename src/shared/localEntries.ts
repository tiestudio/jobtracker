import { withDefaults, type ApplicationEntry } from './types';

// Saved applications for users who haven't connected Google Sheets. Kept in
// chrome.storage.local (the manifest requests `unlimitedStorage`, so long job
// descriptions don't run into the default 10 MB quota).
const KEY = 'applications';

export async function getLocalEntries(): Promise<ApplicationEntry[]> {
  const stored = await chrome.storage.local.get(KEY);
  return ((stored[KEY] as ApplicationEntry[] | undefined) ?? []).map(withDefaults);
}

// Replaces the entry with the same id in place (keeping its position), or
// appends it.
export async function upsertLocalEntry(entry: ApplicationEntry): Promise<void> {
  const entries = await getLocalEntries();
  const idx = entries.findIndex((e) => e.id === entry.id);
  if (idx === -1) entries.push(entry);
  else entries[idx] = entry;
  await chrome.storage.local.set({ [KEY]: entries });
}

export async function deleteLocalEntry(id: string): Promise<void> {
  const entries = await getLocalEntries();
  await chrome.storage.local.set({ [KEY]: entries.filter((e) => e.id !== id) });
}

export async function clearLocalEntries(): Promise<void> {
  await chrome.storage.local.remove(KEY);
}
