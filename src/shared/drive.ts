export interface DriveConnection {
  spreadsheetId: string;
  spreadsheetUrl: string;
  // Optional for backward compat with connections stored before Cancel was
  // added — sheetClient.getSheetId() fetches and backfills it on demand.
  sheetId?: number;
}

const KEY = 'driveConnection';

export async function getConnection(): Promise<DriveConnection | undefined> {
  const stored = await chrome.storage.local.get(KEY);
  return stored[KEY] as DriveConnection | undefined;
}

export async function setConnection(connection: DriveConnection): Promise<void> {
  await chrome.storage.local.set({ [KEY]: connection });
}

export async function clearConnection(): Promise<void> {
  await chrome.storage.local.remove(KEY);
}
