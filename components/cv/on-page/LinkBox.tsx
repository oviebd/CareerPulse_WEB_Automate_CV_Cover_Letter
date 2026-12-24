'use client';

import { useState } from 'react';
import { safeTextLink } from '@/lib/cv-text-format';

export function LinkBox({
  link,
  left,
  closing,
  onApply,
  onClose,
}: {
  /** Address of the link that is selected, or ''. */
  link: string;
  left: number;
  closing?: boolean;
  /** '' takes the link away. */
  onApply: (href: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(link.replace(/^mailto:/, ''));
  const [wrong, setWrong] = useState(false);
  return (
    <form
      className="pe-box pe-link"
      data-closing={closing || undefined}
      style={{ left }}
      aria-label="Link"
      onSubmit={(e) => {
        e.preventDefault();
        const href = safeTextLink(value);
        if (href) onApply(href);
        else setWrong(true);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <label>
        Link address
        <input
          // The box only opens on request, so the cursor belongs here.
          autoFocus
          className="pe-input"
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="https://"
          value={value}
          aria-invalid={wrong}
          aria-describedby={wrong ? 'pe-link-error' : undefined}
          onChange={(e) => {
            setValue(e.target.value);
            setWrong(false);
          }}
        />
      </label>
      <button type="submit" className="pe-primary">
        {link ? 'Change link' : 'Add link'}
      </button>
      {link ? (
        <button type="button" className="pe-tool" onClick={() => onApply('')}>
          Remove link
        </button>
      ) : null}
      {wrong ? (
        <p id="pe-link-error" className="pe-error" role="alert">
          Type a web or email address, for example github.com/yourname
        </p>
      ) : null}
    </form>
  );
}
