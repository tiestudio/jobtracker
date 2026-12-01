import type { DriveConnection } from './drive';
import { deleteLocalEntry, getLocalEntries, upsertLocalEntry } from './localEntries';
import { deleteEntry, getSheetId, listApplications, upsertEntry } from './sheetClient';
import type { ApplicationEntry, PastApplication } from './types';

// Where saved applications live. Exactly one backend is active at a time:
// the user's Google Sheet when connected, otherwise this browser. There is
// deliberately no two-way sync between them — connecting offers a one-time
// copy of local entries into the Sheet instead (see appendEntries).
export interface EntryStore {
  kind: 'local' | 'sheets';
  list(): Promise<PastApplication[]>;
  // `rowHint` is a Sheets-only optimization (the row the entry was last
  // written to); the local store ignores it and returns undefined.
  upsert(entry: ApplicationEntry, rowHint?: number): Promise<number | undefined>;
  // No-op if the entry isn't stored.
  remove(id: string): Promise<void>;
}

const local: EntryStore = {
  kind: 'local',
  list: getLocalEntries,
  async upsert(entry) {
    await upsertLocalEntry(entry);
    return undefined;
  },
  remove: deleteLocalEntry,
};

function sheets(connection: DriveConnection): EntryStore {
  const { spreadsheetId } = connection;
  return {
    kind: 'sheets',
    list: () => listApplications(spreadsheetId),
    upsert: (entry, rowHint) => upsertEntry(spreadsheetId, entry, rowHint),
    async remove(id) {
      const sheetId = connection.sheetId ?? (await getSheetId(spreadsheetId));
      await deleteEntry(spreadsheetId, sheetId, id);
    },
  };
}

export function storeFor(connection: DriveConnection | null): EntryStore {
  return connection ? sheets(connection) : local;
}
