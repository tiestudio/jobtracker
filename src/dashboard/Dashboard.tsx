import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { getConnection, setConnection as saveConnection, type DriveConnection } from '../shared/drive';
import { dateKey } from '../shared/duplicates';
import { clearLocalEntries, getLocalEntries } from '../shared/localEntries';
import { IconClose, IconEdit, IconExternal, IconSheet, IconSidePanel, IconTrash } from '../shared/icons';
import logoInlineDark from '../shared/logo-inline-dark.png';
import logoInline from '../shared/logo-inline.png';
import { Logo, ThemeSwitch } from '../shared/ThemeSwitch';
import { SupportFooter } from '../shared/SupportFooter';
import { appendEntries } from '../shared/sheetClient';
import { ConnectOptions } from '../shared/ConnectOptions';
import { storeFor } from '../shared/store';
import { emptyEntry, STATUSES, type ApplicationEntry } from '../shared/types';
import { downloadCsv } from './csv';
import { EditableCell } from './EditableCell';
import { EntryDrawer } from './EntryDrawer';

const UNDO_MS = 8000;

type Editing = { entry: ApplicationEntry; isNew: boolean } | null;

export function Dashboard() {
  const [connection, setConnection] = useState<DriveConnection | null>();
  const [entries, setEntries] = useState<ApplicationEntry[]>();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [newestFirst, setNewestFirst] = useState(true);
  const [editing, setEditing] = useState<Editing>(null);
  const [deleted, setDeleted] = useState<ApplicationEntry | null>(null);
  const [localCount, setLocalCount] = useState(0);
  const [migrating, setMigrating] = useState(false);
  const undoTimer = useRef<number>();
  const [connectOpen, setConnectOpen] = useState(false);
  // chrome.sidePanel.open() must run directly in the click handler (it needs
  // the user gesture), so the window id is looked up ahead of time.
  const windowIdRef = useRef<number>();

  useEffect(() => {
    chrome.windows.getCurrent().then((w) => (windowIdRef.current = w.id));
  }, []);

  function openSidePanel() {
    if (windowIdRef.current === undefined) return;
    chrome.sidePanel.open({ windowId: windowIdRef.current }).catch((err) => {
      console.error('[job-tracker] could not open side panel', err);
    });
  }

  // After connecting (new or existing sheet) via ConnectOptions. Storing the
  // connection also switches an open side panel over (it listens for the
  // change), and any entries saved in the browser show up in the "Copy to
  // Sheet" banner after the reload.
  async function afterConnect(c: DriveConnection) {
    await saveConnection(c);
    setConnectOpen(false);
    await reload();
  }

  // Always reads the connection fresh, so connecting or disconnecting in the
  // side panel is picked up on the next refresh.
  const reload = useCallback(async () => {
    try {
      const c = (await getConnection()) ?? null;
      setConnection(c);
      setEntries(await storeFor(c).list());
      setLocalCount(c ? (await getLocalEntries()).length : 0);
      setLoadError(null);
    } catch (err) {
      console.error('[job-tracker] dashboard load failed', err);
      setLoadError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    reload();
    // Picks up edits made in the side panel (browser mode: live; Sheets mode:
    // when this tab regains focus, which also covers edits made in the Sheet).
    const onVisible = () => document.visibilityState === 'visible' && reload();
    const onStorage = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && ('applications' in changes || 'driveConnection' in changes)) reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    chrome.storage.onChanged.addListener(onStorage);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      chrome.storage.onChanged.removeListener(onStorage);
    };
  }, [reload]);

  const store = connection === undefined ? undefined : storeFor(connection);

  // Optimistic: the table updates immediately; on failure the real state is
  // reloaded and an error shown. Last write wins if the same entry is also
  // being edited in the side panel or the Sheet.
  async function save(updated: ApplicationEntry) {
    if (!store) return;
    setEntries((list) =>
      list?.some((e) => e.id === updated.id)
        ? list.map((e) => (e.id === updated.id ? updated : e))
        : [...(list ?? []), updated]
    );
    try {
      await store.upsert(updated);
      setSaveError(null);
    } catch (err) {
      console.error('[job-tracker] dashboard save failed', err);
      setSaveError('Could not save your change. Showing the last saved data.');
      reload();
    }
  }

  async function remove(entry: ApplicationEntry) {
    if (!store) return;
    setEditing(null);
    setEntries((list) => list?.filter((e) => e.id !== entry.id));
    window.clearTimeout(undoTimer.current);
    setDeleted(entry);
    undoTimer.current = window.setTimeout(() => setDeleted(null), UNDO_MS);
    try {
      await store.remove(entry.id);
    } catch (err) {
      console.error('[job-tracker] dashboard delete failed', err);
      setDeleted(null);
      setSaveError('Could not delete the application.');
      reload();
    }
  }

  function undoDelete() {
    if (!deleted) return;
    window.clearTimeout(undoTimer.current);
    const entry = deleted;
    setDeleted(null);
    save(entry);
  }

  function updateField(entry: ApplicationEntry, key: keyof ApplicationEntry, value: string) {
    save({ ...entry, [key]: value });
  }

  async function copyLocalToSheet() {
    if (!connection) return;
    setMigrating(true);
    try {
      await appendEntries(connection.spreadsheetId, await getLocalEntries());
      await clearLocalEntries();
      await reload();
    } catch (err) {
      console.error('[job-tracker] copy to sheet failed', err);
      setSaveError('Could not copy entries to the Sheet. They are still saved in this browser.');
    } finally {
      setMigrating(false);
    }
  }

  async function signInAgain() {
    try {
      await chrome.identity.getAuthToken({ interactive: true });
      await reload();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    }
  }

  const q = query.trim().toLowerCase();
  const visible = (entries ?? [])
    .filter((e) => !statusFilter || e.status === statusFilter)
    .filter((e) => !q || [e.company, e.role, e.note].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => (newestFirst ? dateKey(b.date) - dateKey(a.date) : dateKey(a.date) - dateKey(b.date)));
  const counts = STATUSES.map((s) => ({ status: s, n: (entries ?? []).filter((e) => e.status === s).length }));

  return (
    <div class="dash">
      <header class="topbar">
        <Logo src={logoInline} darkSrc={logoInlineDark} />
        <div class="dash-head-right">
          {connection ? (
            <a class="head-btn" href={connection.spreadsheetUrl} target="_blank" rel="noreferrer">
              <IconSheet /> Open Google Sheet
            </a>
          ) : connection === null ? (
            <button
              class={`head-btn${connectOpen ? ' active' : ''}`}
              aria-expanded={connectOpen}
              onClick={() => setConnectOpen((v) => !v)}
            >
              <IconSheet /> Connect Google Sheet
            </button>
          ) : null}
          <button class="head-btn" onClick={openSidePanel}>
            <IconSidePanel /> Side panel
          </button>
          <ThemeSwitch />
        </div>
      </header>

      {connectOpen && !connection && (
        <div class="panel connect-panel">
          <div class="connect-head">
            <strong>Save to Google Sheets</strong>
            <button class="icon" aria-label="Close" title="Close" onClick={() => setConnectOpen(false)}>
              <IconClose />
            </button>
          </div>
          <p>
            Your applications are saved in this browser. Connect Google Drive to save them to a "Job
            Tracker" spreadsheet in your own Drive instead — the extension can only access files it
            creates. You can copy your existing applications there right after.
          </p>
          <ConnectOptions onConnected={afterConnect} />
        </div>
      )}

      {loadError && (
        <div class="notice error">
          <p>Could not load your applications: {loadError}</p>
          <div class="actions">
            <button class="secondary" onClick={reload}>
              Retry
            </button>
            {connection && (
              <button class="neutral" onClick={signInAgain}>
                Sign in to Google again
              </button>
            )}
          </div>
        </div>
      )}

      {saveError && (
        <div class="notice error">
          <p>{saveError}</p>
          <button class="neutral small" onClick={() => setSaveError(null)}>
            Dismiss
          </button>
        </div>
      )}

      {connection && localCount > 0 && (
        <div class="notice">
          <p>
            {localCount} {localCount === 1 ? 'application is' : 'applications are'} still saved only in this
            browser.
          </p>
          <button class="primary" disabled={migrating} onClick={copyLocalToSheet}>
            {migrating ? 'Copying…' : 'Copy to Sheet'}
          </button>
        </div>
      )}

      <section class="summary">
        <button class={`stat${statusFilter === '' ? ' active' : ''}`} onClick={() => setStatusFilter('')}>
          <span class="stat-n">{entries?.length ?? '–'}</span>
          <span class="stat-label">All</span>
        </button>
        {counts.map(({ status, n }) => (
          <button
            key={status}
            class={`stat${statusFilter === status ? ' active' : ''}`}
            onClick={() => setStatusFilter(statusFilter === status ? '' : status)}
          >
            <span class="stat-n">{n}</span>
            <span class="stat-label">{status}</span>
          </button>
        ))}
      </section>

      <div class="toolbar">
        <input
          type="text"
          class="search"
          placeholder="Search company, role or note"
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        />
        <div class="actions">
          <button class="neutral" disabled={!entries?.length} onClick={() => entries && downloadCsv(visible)}>
            Export CSV
          </button>
          <button class="primary" disabled={!store} onClick={() => setEditing({ entry: emptyEntry(), isNew: true })}>
            + Add application
          </button>
        </div>
      </div>

      {entries === undefined && !loadError ? (
        <p class="muted">Loading…</p>
      ) : entries && entries.length === 0 ? (
        <div class="empty">
          <p>No applications yet.</p>
          <p class="muted">Add one here, or open a job posting and use the side panel.</p>
        </div>
      ) : entries ? (
        <table class="apps">
          <thead>
            <tr>
              <th class="col-date">
                <button class="sort" onClick={() => setNewestFirst((v) => !v)}>
                  Date {newestFirst ? '↓' : '↑'}
                </button>
              </th>
              <th>Company</th>
              <th>Role</th>
              <th class="col-status">Status</th>
              <th class="col-note">Note</th>
              <th class="col-actions" aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {visible.map((e) => (
              <tr key={e.id}>
                <td class="col-date">
                  <EditableCell label="Date" value={e.date} onCommit={(v) => updateField(e, 'date', v)} />
                </td>
                <td>
                  <EditableCell label="Company" value={e.company} onCommit={(v) => updateField(e, 'company', v)} />
                </td>
                <td>
                  <EditableCell label="Role" value={e.role} onCommit={(v) => updateField(e, 'role', v)} />
                </td>
                <td class="col-status">
                  <select
                    class={`status-select s-${e.status.toLowerCase().replace(/\s+/g, '-')}`}
                    aria-label="Status"
                    value={e.status}
                    onChange={(ev) => updateField(e, 'status', (ev.target as HTMLSelectElement).value)}
                  >
                    {((STATUSES as readonly string[]).includes(e.status) ? STATUSES : [...STATUSES, e.status]).map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </td>
                <td class="col-note">
                  {e.note.includes('\n') ? (
                    // A one-line input would drop the line breaks on save, so
                    // multi-line notes are edited in the drawer instead.
                    <button
                      class="note-preview"
                      title={e.note}
                      onClick={() => setEditing({ entry: e, isNew: false })}
                    >
                      {e.note.replace(/\s*\n\s*/g, ' · ')}
                    </button>
                  ) : (
                    <EditableCell
                      label="Note"
                      value={e.note}
                      placeholder="Add a note"
                      onCommit={(v) => updateField(e, 'note', v)}
                    />
                  )}
                </td>
                <td class="col-actions">
                  {e.pageUrl && /^https?:\/\//i.test(e.pageUrl) && (
                    <a
                      class="row-action"
                      href={e.pageUrl}
                      target="_blank"
                      rel="noreferrer"
                      title="Open job posting"
                      aria-label="Open job posting"
                    >
                      <IconExternal />
                    </a>
                  )}
                  <button
                    class="row-action"
                    title="Details"
                    aria-label="Details"
                    onClick={() => setEditing({ entry: e, isNew: false })}
                  >
                    <IconEdit />
                  </button>
                  <button class="row-action danger-hover" title="Delete" aria-label="Delete" onClick={() => remove(e)}>
                    <IconTrash />
                  </button>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} class="muted no-match">
                  No applications match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      ) : null}

      {editing && (
        <EntryDrawer
          key={editing.entry.id}
          entry={editing.entry}
          isNew={editing.isNew}
          onClose={() => setEditing(null)}
          onDelete={remove}
          onSave={(e) => {
            setEditing(null);
            save(e);
          }}
        />
      )}

      {deleted && (
        <div class="toast" role="status">
          Deleted {deleted.role || 'application'}
          {deleted.company ? ` at ${deleted.company}` : ''}.
          <button class="toast-undo" onClick={undoDelete}>
            Undo
          </button>
        </div>
      )}

      <SupportFooter />
    </div>
  );
}
