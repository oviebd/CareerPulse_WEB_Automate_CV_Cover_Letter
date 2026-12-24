'use client';

import { useState, type CSSProperties } from 'react';
import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { WordInput } from '@/components/cv/on-page/WordInput';
import { webAddress, type CVLink } from '@/lib/cv-links';

const NOT_AN_ADDRESS = 'Type a web address, for example github.com/yourname';

const withScheme = (url: string) => (/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`);

/** Below a link on the page: the words it shows and where it goes. */
export function LinkPanel({
  link,
  compact,
  style,
  closing,
  onText,
  onUrl,
  onRemove,
  onClose,
}: {
  link: CVLink;
  /** Starts as one line, to leave room for the page and the keyboard. */
  compact: boolean;
  style?: CSSProperties;
  closing?: boolean;
  onText: (text: string) => void;
  onUrl: (url: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [small, setSmall] = useState(compact);
  const address = webAddress(link.url);
  return (
    <div
      role="dialog"
      aria-label="Link"
      className="pe-box pe-link-panel"
      data-small={small || undefined}
      data-closing={closing || undefined}
      style={style}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      {small ? (
        <button type="button" className="pe-link-small" onClick={() => setSmall(false)}>
          <span>{link.url}</span>
          <Pencil aria-hidden />
          Edit link
        </button>
      ) : (
        <>
          <WordInput label="Text on the CV" word={link.text} onChange={onText} onEnter={onClose} />
          <WordInput
            label="Address"
            type="url"
            word={link.url}
            placeholder="https://"
            error={NOT_AN_ADDRESS}
            onChange={(value) => {
              const url = webAddress(value);
              if (!url) return false;
              onUrl(url);
            }}
            onEnter={onClose}
          />
          <div className="pe-box-actions">
            {address ? (
              <a className="pe-tool" href={withScheme(address)} target="_blank" rel="noreferrer noopener">
                <ExternalLink aria-hidden />
                Open
              </a>
            ) : null}
            <button type="button" className="pe-tool" onClick={onRemove}>
              <Trash2 aria-hidden />
              Remove link
            </button>
            <button type="button" className="pe-primary" onClick={onClose}>
              Done
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function NewLinkPanel({
  style,
  closing,
  onAdd,
  onClose,
}: {
  style?: CSSProperties;
  closing?: boolean;
  onAdd: (link: { url: string; text: string }) => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(false);
  return (
    <form
      aria-label="New link"
      className="pe-box pe-link-panel"
      data-closing={closing || undefined}
      style={style}
      onSubmit={(e) => {
        e.preventDefault();
        const address = webAddress(url);
        if (address) onAdd({ url: address, text });
        else setWrong(true);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <label className="pe-word">
        <span>Address</span>
        <input
          // The box only opens on request, so the cursor belongs here.
          autoFocus
          className="pe-input"
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="https://"
          value={url}
          aria-invalid={wrong || undefined}
          onChange={(e) => {
            setUrl(e.target.value);
            setWrong(false);
          }}
        />
        {wrong ? (
          <span className="pe-error" role="alert">
            {NOT_AN_ADDRESS}
          </span>
        ) : null}
      </label>
      <label className="pe-word">
        <span>Text on the CV (optional)</span>
        <input
          className="pe-input"
          placeholder="Same as the address"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div className="pe-box-actions">
        <button type="button" className="pe-tool" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="pe-primary">
          Add link
        </button>
      </div>
    </form>
  );
}
