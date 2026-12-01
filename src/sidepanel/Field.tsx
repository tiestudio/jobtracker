interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  textarea?: boolean;
  rows?: number;
}

export function Field({ label, value, onChange, textarea, rows }: FieldProps) {
  return (
    <div class="field">
      <label>{label}</label>
      {textarea ? (
        <textarea
          rows={rows ?? 6}
          value={value}
          onInput={(e) => onChange((e.target as HTMLTextAreaElement).value)}
        />
      ) : (
        <input
          type="text"
          value={value}
          onInput={(e) => onChange((e.target as HTMLInputElement).value)}
        />
      )}
    </div>
  );
}
