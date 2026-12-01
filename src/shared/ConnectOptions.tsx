import { useState } from 'preact/hooks';
import type { DriveConnection } from './drive';
import { connectDrive, connectExistingSheet } from './sheetClient';

interface Props {
  // Called with the new connection; the caller stores it and updates its UI.
  onConnected: (connection: DriveConnection) => Promise<void> | void;
}

// The two ways to connect Google Sheets, shared by the side panel and the
// dashboard: create a new "Job Tracker" sheet, or reconnect one the extension
// created earlier (e.g. after a Disconnect) by pasting its link.
export function ConnectOptions({ onConnected }: Props) {
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(connect: () => Promise<DriveConnection>) {
    setBusy(true);
    setError(null);
    try {
      await onConnected(await connect());
    } catch (err) {
      console.error('[job-tracker] connect failed', err);
      setError(err instanceof Error ? err.message : 'Could not connect to Google Drive.');
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next: 'new' | 'existing') {
    setMode(next);
    setError(null);
  }

  return (
    <div class="connect-options">
      {mode === 'new' ? (
        <>
          <div class="actions">
            <button class="primary" disabled={busy} onClick={() => run(connectDrive)}>
              {busy ? 'Connecting…' : 'Connect Google Drive'}
            </button>
          </div>
          <button class="link-btn" onClick={() => switchMode('existing')}>
            Already have a Job Tracker sheet? Use it instead
          </button>
        </>
      ) : (
        <>
          <label for="sheet-link">Link to your Job Tracker sheet</label>
          <input
            id="sheet-link"
            type="text"
            placeholder="https://docs.google.com/spreadsheets/d/…"
            value={link}
            onInput={(e) => setLink((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === 'Enter' && link.trim() && !busy && run(() => connectExistingSheet(link))}
          />
          <p class="connect-hint">
            Only sheets created by Job Tracker can be used, with the same Google account.
          </p>
          <div class="actions">
            <button
              class="primary"
              disabled={busy || !link.trim()}
              onClick={() => run(() => connectExistingSheet(link))}
            >
              {busy ? 'Connecting…' : 'Connect this sheet'}
            </button>
          </div>
          <button class="link-btn" onClick={() => switchMode('new')}>
            Create a new sheet instead
          </button>
        </>
      )}
      {error && <p class="connect-error">{error}</p>}
    </div>
  );
}
