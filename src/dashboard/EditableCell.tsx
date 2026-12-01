import { useEffect, useRef, useState } from 'preact/hooks';

interface Props {
  value: string;
  onCommit: (value: string) => void;
  placeholder?: string;
  label: string;
}

// A table cell that looks like text and edits in place. Changes are saved on
// blur or Enter; Escape reverts. While the cell has focus, incoming value
// changes (from a background refresh) are ignored so typing isn't clobbered.
export function EditableCell({ value, onCommit, placeholder, label }: Props) {
  const [text, setText] = useState(value);
  const focused = useRef(false);
  const cancelled = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(value);
  }, [value]);

  function commit() {
    focused.current = false;
    if (cancelled.current) {
      cancelled.current = false;
      setText(value);
      return;
    }
    const next = text.trim();
    if (next !== value) onCommit(next);
    else setText(value);
  }

  return (
    <input
      type="text"
      class="cell-input"
      aria-label={label}
      value={text}
      placeholder={placeholder}
      onFocus={() => (focused.current = true)}
      onInput={(e) => setText((e.target as HTMLInputElement).value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') {
          cancelled.current = true;
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}
