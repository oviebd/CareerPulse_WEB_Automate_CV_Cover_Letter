'use client';

import type { CSSProperties } from 'react';
import type { CVData } from '@/types';
import { ChoiceBox } from '@/components/cv/on-page/ChoiceBox';
import { DatesBox } from '@/components/cv/on-page/DatesBox';
import { LinkPanel, NewLinkPanel } from '@/components/cv/on-page/LinkPanel';
import type { OnPageEditing } from '@/hooks/useOnPageEditing';
import { choiceAt, setChoice } from '@/lib/cv-choices';
import { readEntryDates, writeEntryDates } from '@/lib/cv-entry-dates';
import { labelText, setLabel } from '@/lib/cv-labels';
import { readLink, setLinkText, setLinkUrl } from '@/lib/cv-links';
import type { PageSelection } from '@/lib/cv-page-tools';

/** A name for the box that goes with a selection; null when it has none. */
export function boxKeyOf(cv: CVData, selection: PageSelection | null): string | null {
  switch (selection?.kind) {
    case 'text':
    case 'contact':
      return selection.link && readLink(cv, selection.link) ? `link:${selection.link}` : null;
    case 'dates':
      return readEntryDates(cv, selection.path) ? `dates:${selection.path}` : null;
    case 'choice':
      return choiceAt(cv, selection.path) ? `choice:${selection.path}` : null;
    case 'newLink':
      return `newLink:${selection.path}`;
    default:
      return null;
  }
}

/** Dates, levels and links can't be typed on the page alone: this is where they are changed. */
export function SelectionBox({
  cv,
  selection,
  actions,
  phone,
  style,
  closing,
}: {
  cv: CVData;
  selection: PageSelection;
  actions: OnPageEditing['actions'];
  phone: boolean;
  style?: CSSProperties;
  closing?: boolean;
}) {
  const close = () => actions.select(null);
  const place = { style: style && { left: style.left, top: style.top }, closing, onClose: close };
  const setWord = (key: string) => (word: string) =>
    actions.update((c) => setLabel(c, key, word.trim() || undefined));

  switch (selection.kind) {
    case 'text':
    case 'contact': {
      const at = selection.link;
      const link = at ? readLink(cv, at) : null;
      if (!at || !link) return null;
      return (
        <LinkPanel
          {...place}
          link={link}
          compact={phone}
          onText={(text) => actions.update((c) => setLinkText(c, at, text))}
          onUrl={(url) => actions.update((c) => setLinkUrl(c, at, url))}
          onRemove={() => actions.removeLink(at)}
        />
      );
    }
    case 'newLink':
      return <NewLinkPanel {...place} onAdd={(link) => actions.addLink(selection.path, link)} />;
    case 'choice': {
      const choice = choiceAt(cv, selection.path);
      if (!choice) return null;
      const { wordKey } = choice;
      const usual = choice.options.find((o) => o.value === choice.value)?.label ?? choice.value;
      return (
        <ChoiceBox
          {...place}
          choice={choice}
          word={wordKey && labelText(cv, wordKey, usual)}
          onPick={(value) => actions.update((c) => setChoice(c, selection.path, value))}
          onWord={(word) =>
            wordKey && actions.update((c) => setLabel(c, wordKey, word.trim() === usual ? undefined : word.trim() || undefined))
          }
        />
      );
    }
    case 'dates': {
      const dates = readEntryDates(cv, selection.path);
      if (!dates) return null;
      return (
        <DatesBox
          {...place}
          dates={dates}
          title={
            selection.path === 'personal.dateOfBirth'
              ? 'Date of birth'
              : selection.path.endsWith('.expiry')
                ? 'Valid until'
                : undefined
          }
          ongoing={labelText(cv, 'present', 'Present')}
          onOngoing={setWord('present')}
          onChange={(change) => actions.update((c) => writeEntryDates(c, selection.path, change))}
        />
      );
    }
    default:
      return null;
  }
}
