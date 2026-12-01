import type { ApplicationEntry, PastApplication } from './types';

export interface PreviousMatch extends PastApplication {
  sameRole: boolean;
}

const LEGAL_SUFFIXES = new Set([
  'inc', 'ltd', 'llc', 'llp', 'gmbh', 'srl', 'spa', 'plc', 'corp', 'corporation',
  'co', 'company', 'sa', 'sas', 'bv', 'nv', 'ag', 'limited', 'group', 'holding', 'holdings',
]);

// "Acme, Inc." / "ACME Ltd" / "Acmé" → "acme". Trailing legal suffixes are
// dropped (repeatedly, for "Acme Holdings Ltd"), but never the only word.
export function normalize(value: string): string {
  const words = value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  while (words.length > 1 && LEGAL_SUFFIXES.has(words[words.length - 1])) words.pop();
  return words.join(' ');
}

// "dd/mm/yyyy" → sortable number; anything else sorts last.
export function dateKey(value: string): number {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  return m ? Number(m[3]) * 10_000 + Number(m[2]) * 100 + Number(m[1]) : -1;
}

// Every other row for the same company, newest first. The current entry's
// own row (same id) is excluded since it's autosaved while typing.
export function findPrevious(entry: ApplicationEntry, all: PastApplication[]): PreviousMatch[] {
  const company = normalize(entry.company);
  if (!company) return [];
  const role = normalize(entry.role);
  return all
    .filter((a) => a.id !== entry.id && normalize(a.company) === company)
    .map((a) => ({ ...a, sameRole: Boolean(role) && normalize(a.role) === role }))
    .sort((a, b) => dateKey(b.date) - dateKey(a.date));
}
