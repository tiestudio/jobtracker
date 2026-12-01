import { useEffect, useState } from 'preact/hooks';
import { IconClose } from '../shared/icons';
import { Field } from '../sidepanel/Field';
import { STATUSES, type ApplicationEntry } from '../shared/types';

interface Props {
  entry: ApplicationEntry;
  isNew: boolean;
  onSave: (entry: ApplicationEntry) => void;
  onDelete?: (entry: ApplicationEntry) => void;
  onClose: () => void;
}

const DATE_RE = /^\d{1,2}\/\d{1,2}\/\d{4}$/;

// Full view of one application, including the long job description that
// doesn't fit in a table cell. Edits stay local until Save, so closing the
// drawer is always a safe way out.
export function EntryDrawer({ entry, isNew, onSave, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState(entry);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (key: keyof ApplicationEntry) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));
  const dateLooksWrong = draft.date.trim() !== '' && !DATE_RE.test(draft.date.trim());
  const empty = !draft.company.trim() && !draft.role.trim();
  const statusOptions = (STATUSES as readonly string[]).includes(draft.status)
    ? STATUSES
    : [...STATUSES, draft.status];

  return (
    <div class="drawer-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <aside class="drawer" role="dialog" aria-label={isNew ? 'New application' : 'Edit application'}>
        <div class="drawer-head">
          <h2>{isNew ? 'New application' : 'Edit application'}</h2>
          <button class="icon" aria-label="Close" title="Close" onClick={onClose}>
            <IconClose />
          </button>
        </div>

        <Field label="Date (DD/MM/YYYY)" value={draft.date} onChange={set('date')} />
        {dateLooksWrong && <p class="field-hint">Use DD/MM/YYYY so the date sorts correctly.</p>}
        <Field label="Company" value={draft.company} onChange={set('company')} />
        <Field label="Role" value={draft.role} onChange={set('role')} />
        <div class="field">
          <label>Status</label>
          <select value={draft.status} onChange={(e) => set('status')((e.target as HTMLSelectElement).value)}>
            {statusOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <Field label="Note" value={draft.note} onChange={set('note')} textarea rows={3} />
        <Field label="Page URL" value={draft.pageUrl} onChange={set('pageUrl')} />
        <Field
          label="Job Description"
          value={draft.jobDescription}
          onChange={set('jobDescription')}
          textarea
          rows={12}
        />

        <div class="actions">
          <button class="primary" disabled={empty} onClick={() => onSave(draft)}>
            {isNew ? 'Add application' : 'Save'}
          </button>
          <button class="neutral" onClick={onClose}>
            Cancel
          </button>
          {!isNew && onDelete && (
            <button class="danger push-right" onClick={() => onDelete(entry)}>
              Delete
            </button>
          )}
        </div>
        {empty && <p class="field-hint">Add at least a company or a role.</p>}
      </aside>
    </div>
  );
}
