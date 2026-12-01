// Where an application stands. Free text is tolerated (e.g. typed in the
// Sheet by hand), but the UI offers these.
export const STATUSES = ['Applied', 'Interview', 'Offer', 'Rejected', 'No answer'] as const;
export const DEFAULT_STATUS = 'Applied';

export interface ApplicationEntry {
  id: string;
  date: string;
  company: string;
  role: string;
  jobDescription: string;
  pageUrl: string;
  status: string;
  // Free-form personal note (e.g. contact person, next step).
  note: string;
}

// A saved application as read back from the active store.
export type PastApplication = ApplicationEntry;

// Fills fields missing from entries stored before they existed (e.g. entries
// saved before `status` was added).
export function withDefaults(entry: Partial<ApplicationEntry> & { id: string }): ApplicationEntry {
  return {
    date: '',
    company: '',
    role: '',
    jobDescription: '',
    pageUrl: '',
    note: '',
    ...entry,
    status: entry.status || DEFAULT_STATUS,
  };
}

function formatDateEU(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function todayEU(): string {
  return formatDateEU(new Date());
}

export function emptyEntry(): ApplicationEntry {
  return {
    id: crypto.randomUUID(),
    date: todayEU(),
    company: '',
    role: '',
    jobDescription: '',
    pageUrl: '',
    status: DEFAULT_STATUS,
    note: '',
  };
}
