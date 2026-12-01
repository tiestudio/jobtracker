import { emptyEntry, withDefaults, type ApplicationEntry } from './types';

const KEY = 'currentEntry';

export async function getCurrentEntry(): Promise<ApplicationEntry> {
  const stored = await chrome.storage.local.get(KEY);
  const entry = stored[KEY] as ApplicationEntry | undefined;
  return entry ? withDefaults(entry) : emptyEntry();
}

export async function setCurrentEntry(entry: ApplicationEntry): Promise<void> {
  await chrome.storage.local.set({ [KEY]: entry });
}
