import { useEffect, useRef, useState } from 'preact/hooks';
import { getCurrentEntry, setCurrentEntry } from '../shared/currentEntry';
import { clearConnection, getConnection, setConnection, type DriveConnection } from '../shared/drive';
import { detectJobInfo } from '../shared/detection';
import { findPrevious, normalize, type PreviousMatch } from '../shared/duplicates';
import { migrateLegacyDrafts } from '../shared/legacyDrafts';
import { IconDashboard, IconInfo, IconSettings, IconSparkle } from '../shared/icons';
import logoInlineDark from '../shared/logo-inline-dark.png';
import logoInline from '../shared/logo-inline.png';
import { Logo, ThemeSwitch } from '../shared/ThemeSwitch';
import { SupportFooter } from '../shared/SupportFooter';
import { clearLocalEntries, getLocalEntries } from '../shared/localEntries';
import { appendEntries, disconnectDrive, ensureHeader, getSheetId } from '../shared/sheetClient';
import { ConnectOptions } from '../shared/ConnectOptions';
import { storeFor, type EntryStore } from '../shared/store';
import { emptyEntry, todayEU, type ApplicationEntry } from '../shared/types';
import { Field } from './Field';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const DEBOUNCE_MS = 800;
const RETRY_MS = 5000;
const CHECK_DEBOUNCE_MS = 700;

// Date alone doesn't count — it's always autofilled, so a genuinely
// untouched entry doesn't count as having content.
function hasContent(entry: ApplicationEntry): boolean {
  return Boolean(entry.company || entry.role || entry.jobDescription || entry.pageUrl);
}

// A blank entry is created right after the previous save and persisted, so
// its date would otherwise be "the day of the last save". Until it gets real
// content, keep it pinned to today.
function withTodayIfEmpty(entry: ApplicationEntry): ApplicationEntry {
  if (hasContent(entry)) return entry;
  const today = todayEU();
  return entry.date === today ? entry : { ...entry, date: today };
}

export function SidePanel() {
  const [connection, setConnectionState] = useState<DriveConnection | null>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [entry, setEntry] = useState<ApplicationEntry>();
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [detecting, setDetecting] = useState(false);
  const [detectNote, setDetectNote] = useState<string | null>(null);
  const [previous, setPrevious] = useState<PreviousMatch[]>([]);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  // Number of browser-saved entries offered for copying after connecting.
  const [migrateCount, setMigrateCount] = useState(0);
  const [migrating, setMigrating] = useState(false);
  const [migrateError, setMigrateError] = useState<string | null>(null);

  const debounceRef = useRef<number>();
  const retryRef = useRef<number>();
  const rowRef = useRef<number>();
  const checkTimerRef = useRef<number>();
  const checkSeqRef = useRef(0);
  // Set once the user edits the date by hand, so it's never auto-replaced.
  const dateTouchedRef = useRef(false);
  const entryRef = useRef<ApplicationEntry>();
  entryRef.current = entry;

  useEffect(() => {
    const connectionReady = getConnection().then(async (c) => {
      if (c && c.sheetId === undefined) {
        // A failure here (offline, expired sign-in) must not leave the panel
        // stuck on "Loading…" — the store backfills sheetId when it needs it.
        try {
          c = { ...c, sheetId: await getSheetId(c.spreadsheetId) };
          await setConnection(c);
        } catch (err) {
          console.error('[job-tracker] sheetId backfill failed', err);
        }
      }
      if (c && c.sheetId !== undefined) {
        ensureHeader(c.spreadsheetId, c.sheetId).catch((err) => console.error('[job-tracker] ensureHeader failed', err));
      }
      setConnectionState(c ?? null);
      return c ?? null;
    });
    getCurrentEntry().then(async (stored) => {
      const fresh = withTodayIfEmpty(stored);
      if (fresh !== stored) setCurrentEntry(fresh);
      setEntry(fresh);
      const c = await connectionReady;
      if (fresh.company) checkPrevious(fresh, storeFor(c));
    });
    connectionReady
      .then((c) => migrateLegacyDrafts(storeFor(c)))
      .catch((err) => console.error('[job-tracker] draft migration failed', err));

    // Covers a panel left open across midnight.
    const refreshDate = () => {
      if (document.visibilityState !== 'visible' || dateTouchedRef.current) return;
      const current = entryRef.current;
      if (!current) return;
      const fresh = withTodayIfEmpty(current);
      if (fresh !== current) {
        setEntry(fresh);
        setCurrentEntry(fresh);
      }
    };
    document.addEventListener('visibilitychange', refreshDate);
    window.addEventListener('focus', refreshDate);

    // Connecting/disconnecting can also happen in the dashboard: switch the
    // store here too, so autosave never keeps writing to the old one.
    const onStorage = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local' || !('driveConnection' in changes)) return;
      const next = (changes.driveConnection.newValue as DriveConnection | undefined) ?? null;
      setConnectionState((prev) => {
        if (prev?.spreadsheetId !== next?.spreadsheetId) {
          window.clearTimeout(debounceRef.current);
          window.clearTimeout(retryRef.current);
          rowRef.current = undefined;
        }
        return next;
      });
    };
    chrome.storage.onChanged.addListener(onStorage);

    return () => {
      document.removeEventListener('visibilitychange', refreshDate);
      window.removeEventListener('focus', refreshDate);
      chrome.storage.onChanged.removeListener(onStorage);
    };
  }, []);

  // Looks up earlier applications to the same company. Always reads the store
  // fresh so Answer values edited in the sheet show up. Out-of-order responses
  // are ignored via a sequence number.
  async function checkPrevious(target: ApplicationEntry, store: EntryStore) {
    window.clearTimeout(checkTimerRef.current);
    const seq = ++checkSeqRef.current;
    if (!target.company.trim()) {
      setPrevious([]);
      return;
    }
    try {
      const all = await store.list();
      if (seq === checkSeqRef.current) setPrevious(findPrevious(target, all));
    } catch (err) {
      console.error('[job-tracker] previous-application check failed', err);
    }
  }

  function scheduleCheck(target: ApplicationEntry, store: EntryStore) {
    window.clearTimeout(checkTimerRef.current);
    checkTimerRef.current = window.setTimeout(() => checkPrevious(target, store), CHECK_DEBOUNCE_MS);
  }

  // Stamps today's date on the first real content of an entry, unless the
  // user already set the date themselves.
  function stampDate(before: ApplicationEntry, next: ApplicationEntry): ApplicationEntry {
    if (dateTouchedRef.current || hasContent(before) || !hasContent(next)) return next;
    return { ...next, date: todayEU() };
  }

  function resetForNewEntry() {
    window.clearTimeout(checkTimerRef.current);
    checkSeqRef.current++;
    dateTouchedRef.current = false;
    setPrevious([]);
    setDismissedFor(null);
  }

  function scheduleUpsert(nextEntry: ApplicationEntry, store: EntryStore) {
    window.clearTimeout(debounceRef.current);
    window.clearTimeout(retryRef.current);
    debounceRef.current = window.setTimeout(() => {
      doUpsert(nextEntry, store);
    }, DEBOUNCE_MS);
  }

  async function doUpsert(nextEntry: ApplicationEntry, store: EntryStore) {
    window.clearTimeout(retryRef.current);
    setSaveState('saving');
    try {
      rowRef.current = await store.upsert(nextEntry, rowRef.current);
      setSaveState('saved');
    } catch (err) {
      console.error('[job-tracker] save failed', err);
      setSaveState('error');
      retryRef.current = window.setTimeout(() => doUpsert(nextEntry, store), RETRY_MS);
    }
  }

  function updateField(key: keyof ApplicationEntry, value: string) {
    if (!entry) return;
    if (key === 'date') dateTouchedRef.current = true;
    const next = stampDate(entry, { ...entry, [key]: value });
    setEntry(next);
    setCurrentEntry(next);
    if (store) {
      scheduleUpsert(next, store);
      if (key === 'company' || key === 'role') scheduleCheck(next, store);
    }
  }

  async function saveAndStartNew() {
    if (!entry || !store) return;
    window.clearTimeout(debounceRef.current);
    await doUpsert(entry, store);
    rowRef.current = undefined;
    resetForNewEntry();
    const next = emptyEntry();
    setEntry(next);
    setCurrentEntry(next);
    setSaveState('idle');
  }

  async function cancelEntry() {
    if (!entry || !store) return;
    window.clearTimeout(debounceRef.current);
    window.clearTimeout(retryRef.current);
    // remove() looks the entry up by id and is a no-op if it was never saved.
    if (hasContent(entry) || rowRef.current !== undefined) {
      try {
        await store.remove(entry.id);
      } catch (err) {
        console.error('[job-tracker] cancel failed', err);
      }
    }
    rowRef.current = undefined;
    resetForNewEntry();
    const next = emptyEntry();
    setEntry(next);
    setCurrentEntry(next);
    setSaveState('idle');
  }

  async function handleDetect() {
    if (!entry) return;
    setDetecting(true);
    setDetectNote(null);
    try {
      // Side panel button clicks don't qualify for activeTab, so page access
      // is requested as an optional permission instead — a native one-time
      // "Allow access to this site?" prompt, granted persistently after the
      // first approval (no re-prompt on later clicks).
      const hasAccess = await chrome.permissions.contains({ origins: ['http://*/*', 'https://*/*'] });
      if (!hasAccess) {
        const granted = await chrome.permissions.request({ origins: ['http://*/*', 'https://*/*'] });
        if (!granted) {
          setDetectNote('Page access wasn’t allowed, so the page couldn’t be read.');
          return;
        }
      }

      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        setDetectNote('No open page to read.');
        return;
      }
      const [injected] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: detectJobInfo,
      });
      const found = injected?.result ?? {};
      let next = { ...entry };
      let changed = false;
      // Only fills currently-empty fields — a manual correction always sticks.
      if (found.company && !next.company) {
        next.company = found.company;
        changed = true;
      }
      if (found.role && !next.role) {
        next.role = found.role;
        changed = true;
      }
      if (found.jobDescription && !next.jobDescription) {
        next.jobDescription = found.jobDescription;
        changed = true;
      }
      if (found.pageUrl && !next.pageUrl) {
        next.pageUrl = found.pageUrl;
        changed = true;
      }
      if (!changed) {
        setDetectNote('Couldn’t find job details on this page — fill the fields in by hand.');
        return;
      }
      next = stampDate(entry, next);
      setEntry(next);
      setCurrentEntry(next);
      if (store) {
        scheduleUpsert(next, store);
        checkPrevious(next, store);
      }
    } catch (err) {
      console.error('[job-tracker] detect failed', err);
      setDetectNote('Could not read this page.');
    } finally {
      setDetecting(false);
    }
  }

  // After connecting (new or existing sheet) via ConnectOptions.
  async function afterConnect(c: DriveConnection) {
    await setConnection(c);
    // Any pending autosave targeted the browser store; start fresh against
    // the Sheet (the row is looked up by id on the next save).
    window.clearTimeout(debounceRef.current);
    window.clearTimeout(retryRef.current);
    rowRef.current = undefined;
    setConnectionState(c);
    const localCount = (await getLocalEntries()).length;
    setMigrateCount(localCount);
    if (localCount === 0) setSettingsOpen(false);
    if (entryRef.current?.company) checkPrevious(entryRef.current, storeFor(c));
  }

  async function handleDisconnect() {
    window.clearTimeout(debounceRef.current);
    window.clearTimeout(retryRef.current);
    await disconnectDrive();
    await clearConnection();
    rowRef.current = undefined;
    setConnectionState(null);
    setMigrateCount(0);
    setSaveState('idle');
  }

  // One-time copy of browser-saved entries into the newly connected Sheet.
  // Local copies are cleared only after the Sheet write succeeded, so nothing
  // is lost on failure, and appendEntries skips ids already in the Sheet, so
  // a retry never duplicates rows.
  async function copyLocalToSheet() {
    if (!connection) return;
    setMigrating(true);
    setMigrateError(null);
    try {
      await appendEntries(connection.spreadsheetId, await getLocalEntries());
      await clearLocalEntries();
      setMigrateCount(0);
      setSettingsOpen(false);
      if (entry?.company) checkPrevious(entry, storeFor(connection));
    } catch (err) {
      console.error('[job-tracker] copy to sheet failed', err);
      setMigrateError('Could not copy entries to the Sheet. They are still saved in this browser.');
    } finally {
      setMigrating(false);
    }
  }

  const store = connection === undefined ? undefined : storeFor(connection);
  const loading = entry === undefined || store === undefined;
  const companyKey = entry ? normalize(entry.company) : '';
  const showPrevious = previous.length > 0 && dismissedFor !== companyKey;

  return (
    <div>
      <div class="topbar">
        <Logo src={logoInline} darkSrc={logoInlineDark} />
        <div class="topbar-icons">
          <button
            class="icon"
            aria-label="Open dashboard"
            title="Open dashboard"
            onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('src/dashboard/index.html') })}
          >
            <IconDashboard />
          </button>
          <button
            class={`icon${settingsOpen ? ' active' : ''}`}
            aria-label="Settings"
            title="Settings"
            onClick={() => setSettingsOpen((v) => !v)}
          >
            <IconSettings />
          </button>
        </div>
      </div>

      {settingsOpen && (
        <div class="panel">
          {connection ? (
            <>
              <p>Saving to your Google Sheet.</p>
              {migrateCount > 0 && (
                <div class="previous-warning" style={{ marginBottom: 12 }}>
                  <p style={{ marginTop: 0 }}>
                    You have {migrateCount} {migrateCount === 1 ? 'application' : 'applications'} saved
                    in this browser. Copy {migrateCount === 1 ? 'it' : 'them'} to your Google Sheet?
                  </p>
                  <div class="actions">
                    <button class="primary" disabled={migrating} onClick={copyLocalToSheet}>
                      {migrating ? 'Copying…' : 'Copy to Sheet'}
                    </button>
                    <button class="neutral" disabled={migrating} onClick={() => setMigrateCount(0)}>
                      Keep in browser only
                    </button>
                  </div>
                  {migrateError && <p style={{ marginTop: 10, marginBottom: 0 }}>{migrateError}</p>}
                </div>
              )}
              <div class="actions">
                <a class="secondary" href={connection.spreadsheetUrl} target="_blank" rel="noreferrer">
                  Open spreadsheet
                </a>
                <button class="danger" onClick={handleDisconnect}>
                  Disconnect
                </button>
              </div>
              <p class="connect-hint" style={{ marginTop: 10, marginBottom: 0 }}>
                Disconnecting keeps the sheet in your Drive. To use it again later, choose “Use it
                instead” when connecting and paste its link.
              </p>
            </>
          ) : (
            <>
              <p>
                Your applications are saved in this browser. Connect Google Drive to save them to a
                "Job Tracker" spreadsheet in your own Drive instead — the extension can only access
                files it creates.
              </p>
              <ConnectOptions onConnected={afterConnect} />
            </>
          )}
          <div class="setting-row">
            Appearance
            <ThemeSwitch />
          </div>
        </div>
      )}

      {loading ? (
        <p class="muted">Loading…</p>
      ) : (
        <div>
          <div class="fill-row">
            <button class={`magic${detecting ? ' working' : ''}`} disabled={detecting} onClick={handleDetect}>
              <IconSparkle class="magic-icon" />
              {detecting ? 'Reading this page…' : 'Fill from this page'}
            </button>
            <span class="info">
              <button class="info-btn" aria-label="How filling works" aria-describedby="fill-tip">
                <IconInfo />
              </button>
              <span class="tooltip" id="fill-tip" role="tooltip">
                Reads the job posting open in this tab and fills in what it can find. It does its best,
                but it can make mistakes or miss some fields, so check them. It only fills empty
                fields and never overwrites what you typed.
              </span>
            </span>
          </div>
          {detectNote && (
            <p class="muted" style={{ fontSize: 12, marginTop: -8, marginBottom: 14 }}>
              {detectNote}
            </p>
          )}

          {showPrevious && (
            <div class="previous-warning" role="alert">
              <div class="previous-head">
                <strong>
                  ⚠ Already applied to {previous[0].company || entry.company}
                  {previous.length > 1 ? ` (${previous.length}×)` : ''}
                </strong>
                <button class="neutral small" onClick={() => setDismissedFor(companyKey)}>
                  Dismiss
                </button>
              </div>
              <ul>
                {previous.map((p) => (
                  <li key={p.id || `${p.date}-${p.role}`} class={p.sameRole ? 'same-role' : ''}>
                    <span class="previous-role">
                      {p.pageUrl ? (
                        <a href={p.pageUrl} target="_blank" rel="noreferrer">
                          {p.role || 'No role'}
                        </a>
                      ) : (
                        p.role || 'No role'
                      )}
                      {p.sameRole && <span class="tag">same role</span>}
                    </span>
                    <span class="previous-meta">
                      {p.date || 'no date'} · {p.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Field label="Date" value={entry.date} onChange={(v) => updateField('date', v)} />
          <Field label="Company" value={entry.company} onChange={(v) => updateField('company', v)} />
          <Field label="Role" value={entry.role} onChange={(v) => updateField('role', v)} />
          <Field
            label="Job Description"
            value={entry.jobDescription}
            onChange={(v) => updateField('jobDescription', v)}
            textarea
            rows={8}
          />
          <Field label="Page URL" value={entry.pageUrl} onChange={(v) => updateField('pageUrl', v)} />

          <div class="status">
            <span class={`status-dot ${saveState}`} />
            {saveState === 'saving' && 'Saving…'}
            {saveState === 'saved' && (store?.kind === 'sheets' ? 'Saved to Google Sheet' : 'Saved in this browser')}
            {saveState === 'error' && 'Save failed — retrying…'}
            {saveState === 'idle' && 'Not saved yet'}
          </div>

          <div class="actions">
            <button class="primary" onClick={saveAndStartNew}>
              Save & start new
            </button>
            <button class="neutral" onClick={cancelEntry}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <SupportFooter />
    </div>
  );
}
