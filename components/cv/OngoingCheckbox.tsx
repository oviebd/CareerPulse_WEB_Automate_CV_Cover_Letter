/** "Still going" tick box under a pair of start/end dates; prints "Present" on the CV. */
export function OngoingCheckbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text-primary)]">
      <input
        type="checkbox"
        className="rounded border-[var(--color-border)]"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
