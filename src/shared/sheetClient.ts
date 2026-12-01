import type { DriveConnection } from './drive';
import { STATUSES, withDefaults, type ApplicationEntry, type PastApplication } from './types';

const BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const SHEET_TITLE = 'Applications';

// Column order for the sheet — id first (the upsert key, meant to stay
// hidden/ignored by the user), then the form fields in display order.
// Add new ApplicationEntry fields here to get them a column automatically.
const FIELD_ORDER: (keyof ApplicationEntry)[] = [
  'id',
  'date',
  'company',
  'role',
  'jobDescription',
  'pageUrl',
  // Added after the first public sheets were created, so it goes last:
  // inserting it earlier would misalign existing rows.
  'status',
  'note',
];
const LAST_COL = String.fromCharCode('A'.charCodeAt(0) + FIELD_ORDER.length - 1);
const RANGE_ALL = `${SHEET_TITLE}!A:${LAST_COL}`;
const RANGE_HEADER = `${SHEET_TITLE}!A1:${LAST_COL}1`;

const DATE_COL_INDEX = FIELD_ORDER.indexOf('date');
const STATUS_COL_INDEX = FIELD_ORDER.indexOf('status');

// The form holds dates as "DD/MM/YYYY" text. Sent as-is, Sheets stores a
// plain string (or, with USER_ENTERED, re-parses it in the sheet's locale —
// day and month swap on a US-locale sheet). A date serial number (days since
// 1899-12-30) is a real date value regardless of locale; the column's number
// format (see formatColumns) controls how it's displayed. Anything that
// doesn't parse is passed through unchanged so a manual edit is never lost.
function toSheetDate(value: string): number | string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!m) return value;
  const [, dd, mm, yyyy] = m.map(Number);
  const utc = Date.UTC(yyyy, mm - 1, dd);
  const check = new Date(utc);
  if (check.getUTCDate() !== dd || check.getUTCMonth() !== mm - 1) return value;
  return (utc - Date.UTC(1899, 11, 30)) / 86_400_000;
}

function rowValues(entry: ApplicationEntry): (string | number)[][] {
  return [FIELD_ORDER.map((key) => (key === 'date' ? toSheetDate(entry[key]) : entry[key]))];
}

// Applies a date number format to the whole date column (below the header),
// so serial numbers display as dates. Idempotent — safe to run on every open,
// which also upgrades sheets created before this existed.
async function formatColumns(spreadsheetId: string, sheetId: number, token: string): Promise<void> {
  await call(`/${spreadsheetId}:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          repeatCell: {
            range: { sheetId, startRowIndex: 1, startColumnIndex: DATE_COL_INDEX, endColumnIndex: DATE_COL_INDEX + 1 },
            cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'dd/mm/yyyy' } } },
            fields: 'userEnteredFormat.numberFormat',
          },
        },
        {
          // Status dropdown in the Sheet. Not strict, so a custom value typed
          // by hand is still accepted (just flagged).
          setDataValidation: {
            range: { sheetId, startRowIndex: 1, startColumnIndex: STATUS_COL_INDEX, endColumnIndex: STATUS_COL_INDEX + 1 },
            rule: {
              condition: { type: 'ONE_OF_LIST', values: STATUSES.map((v) => ({ userEnteredValue: v })) },
              showCustomUi: true,
              strict: false,
            },
          },
        },
      ],
    }),
  });
}

async function getAuthToken(interactive: boolean): Promise<string> {
  const result = await chrome.identity.getAuthToken({ interactive });
  if (!result.token) {
    throw new Error(
      interactive ? 'Google sign-in was not completed.' : 'Not connected to Google Drive.'
    );
  }
  return result.token;
}

export class SheetsApiError extends Error {
  constructor(public status: number, body: string) {
    super(`Sheets API ${status}: ${body}`);
  }
}

async function call(path: string, token: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    throw new SheetsApiError(res.status, await res.text());
  }
  return res.json();
}

// Accepts a full Google Sheets link or a bare spreadsheet id.
export function parseSpreadsheetId(input: string): string | undefined {
  const trimmed = input.trim();
  const fromUrl = /\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/.exec(trimmed);
  if (fromUrl) return fromUrl[1];
  return /^[a-zA-Z0-9_-]{25,}$/.test(trimmed) ? trimmed : undefined;
}

// Interactive: reconnects to an existing Job Tracker spreadsheet, e.g. after
// a Disconnect. With the drive.file scope Google only lets the extension open
// spreadsheets it created itself (for this Google account), so other
// spreadsheets fail with 403/404 — reported here in plain words.
export async function connectExistingSheet(input: string): Promise<DriveConnection> {
  const spreadsheetId = parseSpreadsheetId(input);
  if (!spreadsheetId) {
    throw new Error('That doesn’t look like a Google Sheets link. Copy it from the browser’s address bar.');
  }
  const token = await getAuthToken(true);
  let data: any;
  try {
    data = await call(`/${spreadsheetId}?fields=spreadsheetUrl,sheets.properties(sheetId,title)`, token);
  } catch (err) {
    if (err instanceof SheetsApiError && (err.status === 403 || err.status === 404)) {
      throw new Error(
        'Job Tracker can’t open this spreadsheet. It can only use sheets it created itself, with the Google ' +
          'account you just signed in with. Check you picked the right account, or create a new sheet instead.'
      );
    }
    throw err;
  }
  const tab = (data.sheets ?? []).find((s: any) => s.properties?.title === SHEET_TITLE);
  if (!tab) {
    throw new Error(
      `This spreadsheet has no "${SHEET_TITLE}" tab, so it doesn’t look like a Job Tracker sheet. ` +
        `If you renamed the tab, rename it back to "${SHEET_TITLE}".`
    );
  }
  const sheetId: number = tab.properties.sheetId;
  await ensureHeader(spreadsheetId, sheetId);
  return { spreadsheetId, spreadsheetUrl: data.spreadsheetUrl, sheetId };
}

// Interactive: shows Google's consent popup, then creates a fresh "Job
// Tracker" spreadsheet (with the header row already written) in the user's
// Drive. Called once, from the side panel's "Connect Google Drive" button.
export async function connectDrive(): Promise<DriveConnection> {
  const token = await getAuthToken(true);
  const created = await call('', token, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: 'Job Tracker' },
      sheets: [{ properties: { title: SHEET_TITLE } }],
    }),
  });
  await call(`/${created.spreadsheetId}/values/${RANGE_HEADER}?valueInputOption=RAW`, token, {
    method: 'PUT',
    body: JSON.stringify({ values: [FIELD_ORDER] }),
  });
  const sheetId = created.sheets[0].properties.sheetId;
  await formatColumns(created.spreadsheetId, sheetId, token);
  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    sheetId,
  };
}

// Forgets the cached Google token so the next Connect prompts fresh (and
// lets the user pick a different account). Safe to call with nothing cached.
export async function disconnectDrive(): Promise<void> {
  try {
    const result = await chrome.identity.getAuthToken({ interactive: false });
    if (result.token) {
      await chrome.identity.removeCachedAuthToken({ token: result.token });
    }
  } catch {
    // No cached token to remove — nothing to do.
  }
}

// Backfills sheetId for connections stored before Cancel was added.
export async function getSheetId(spreadsheetId: string): Promise<number> {
  const token = await getAuthToken(false);
  const data = await call(`/${spreadsheetId}?fields=sheets.properties`, token);
  return data.sheets[0].properties.sheetId;
}

// Extends an older sheet's header row when new fields (like pageUrl) are
// added after the sheet was first created, and (re)applies the date column
// format — safe/idempotent to call anytime.
export async function ensureHeader(spreadsheetId: string, sheetId: number): Promise<void> {
  const token = await getAuthToken(false);
  await formatColumns(spreadsheetId, sheetId, token);
  const data = await call(`/${spreadsheetId}/values/${RANGE_HEADER}`, token);
  const current: string[] = data.values?.[0] ?? [];
  if (current.length < FIELD_ORDER.length) {
    await call(`/${spreadsheetId}/values/${RANGE_HEADER}?valueInputOption=RAW`, token, {
      method: 'PUT',
      body: JSON.stringify({ values: [FIELD_ORDER] }),
    });
  }
}

// Deletes the row holding the entry with this `id` (used by Cancel / Park to
// remove an in-progress entry). The row is looked up by id right before
// deleting, never taken from a cached row number: rows shift when the user
// sorts or deletes in the sheet, and a stale number would delete a different
// application. No-op if the entry isn't in the sheet.
export async function deleteEntry(spreadsheetId: string, sheetId: number, id: string): Promise<void> {
  const token = await getAuthToken(false);
  const row = await findRow(spreadsheetId, token, id);
  if (!row) return;
  await call(`/${spreadsheetId}:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: { sheetId, dimension: 'ROWS', startIndex: row - 1, endIndex: row },
          },
        },
      ],
    }),
  });
}

// Upserts by `id` in column A: overwrites the matching row if one exists,
// otherwise appends a new one. Pass back a previously-returned row number
// (the side panel caches it per in-progress entry) as a hint: it's used only
// after checking that its column A still holds this entry's id (rows shift
// when the user sorts or deletes in the sheet), otherwise the id is looked up.
export async function upsertEntry(
  spreadsheetId: string,
  entry: ApplicationEntry,
  knownRow?: number
): Promise<number> {
  const token = await getAuthToken(false);
  const values = rowValues(entry);
  const row =
    knownRow && (await rowHoldsId(spreadsheetId, token, knownRow, entry.id))
      ? knownRow
      : await findRow(spreadsheetId, token, entry.id);

  if (row) {
    await call(
      `/${spreadsheetId}/values/${SHEET_TITLE}!A${row}:${LAST_COL}${row}?valueInputOption=RAW`,
      token,
      { method: 'PUT', body: JSON.stringify({ values }) }
    );
    return row;
  }

  const appended = await call(`/${spreadsheetId}/values/${RANGE_ALL}:append?valueInputOption=RAW`, token, {
    method: 'POST',
    body: JSON.stringify({ values }),
  });
  const match = /![A-Z]+(\d+)/.exec(appended.updates.updatedRange);
  return match ? parseInt(match[1], 10) : 0;
}

// Appends many entries in one request, after any existing rows (used once,
// to copy entries saved in the browser into a newly connected Sheet). Entries
// whose id is already in the sheet are skipped, so retrying is safe.
export async function appendEntries(spreadsheetId: string, entries: ApplicationEntry[]): Promise<void> {
  const token = await getAuthToken(false);
  const data = await call(`/${spreadsheetId}/values/${SHEET_TITLE}!A2:A`, token);
  const existing = new Set((data.values ?? []).map((r: string[]) => r[0]));
  const values = entries.filter((e) => !existing.has(e.id)).map((e) => rowValues(e)[0]);
  if (values.length === 0) return;
  await call(`/${spreadsheetId}/values/${RANGE_ALL}:append?valueInputOption=RAW`, token, {
    method: 'POST',
    body: JSON.stringify({ values }),
  });
}

async function rowHoldsId(spreadsheetId: string, token: string, row: number, id: string): Promise<boolean> {
  const data = await call(`/${spreadsheetId}/values/${SHEET_TITLE}!A${row}`, token);
  return data.values?.[0]?.[0] === id;
}

async function findRow(spreadsheetId: string, token: string, id: string): Promise<number | undefined> {
  if (!id) return undefined; // never match a row whose id cell is blank
  const data = await call(`/${spreadsheetId}/values/${SHEET_TITLE}!A2:A`, token);
  const rows: string[][] = data.values ?? [];
  const idx = rows.findIndex((r) => r[0] === id);
  return idx === -1 ? undefined : idx + 2;
}

// Reads every saved application back. Rows typed into the Sheet by hand have
// no id; they get one written to column A here, so they can be edited and
// deleted from the extension like any other row.
export async function listApplications(spreadsheetId: string): Promise<PastApplication[]> {
  const token = await getAuthToken(false);
  const range = `${SHEET_TITLE}!A2:${LAST_COL}`;
  const data = await call(`/${spreadsheetId}/values/${encodeURIComponent(range)}`, token);
  const rows: string[][] = data.values ?? [];
  const at = (row: string[], key: keyof ApplicationEntry) => String(row[FIELD_ORDER.indexOf(key)] ?? '').trim();

  const entries: PastApplication[] = [];
  const backfill: { range: string; values: string[][] }[] = [];
  rows.forEach((r, i) => {
    if (!r.some((c) => String(c).trim())) return;
    let id = at(r, 'id');
    if (!id) {
      id = crypto.randomUUID();
      backfill.push({ range: `${SHEET_TITLE}!A${i + 2}`, values: [[id]] });
    }
    entries.push(
      withDefaults({
        id,
        date: at(r, 'date'),
        company: at(r, 'company'),
        role: at(r, 'role'),
        jobDescription: at(r, 'jobDescription'),
        pageUrl: at(r, 'pageUrl'),
        status: at(r, 'status'),
        note: at(r, 'note'),
      })
    );
  });

  if (backfill.length > 0) {
    await call(`/${spreadsheetId}/values:batchUpdate`, token, {
      method: 'POST',
      body: JSON.stringify({ valueInputOption: 'RAW', data: backfill }),
    });
  }
  return entries;
}
