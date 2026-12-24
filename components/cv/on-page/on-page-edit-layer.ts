import type { CVFormTab } from '@/components/cv/CVFormFields';
import type { CVTextMark } from '@/types';
import { pageFieldLabel } from '@/lib/cv-on-page-edit';
import { isBulletPath, type PageSelection } from '@/lib/cv-page-tools';
import {
  clearStyles,
  marksToStyles,
  setStyle,
  toggleStyle,
  type StyleKey,
  type TextStyle,
} from '@/lib/cv-text-format';
import {
  attachPageMotion,
  MOTION_STYLES,
  visibleRects,
  type PageMotion,
  type SectionTools,
} from '@/components/cv/on-page/on-page-motion';
import {
  firstFont,
  hexColor,
  offsetIn,
  pointIn,
  readField,
  savedField,
  splitField,
  wordAt,
  writeField,
  type FieldText,
} from '@/components/cv/on-page/on-page-text';

/** How the text at the cursor looks, for the buttons in the toolbar. */
export interface PageTextLook {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  /** Address of the link the cursor is in, or ''. */
  link: string;
  font: string;
  /** In points. */
  size: number;
  /** "#rrggbb" */
  color: string;
}

export interface OnPageEditHandlers {
  /** False when the page no longer matches the CV data at `path`. */
  canEdit: (path: string, shown: string) => boolean;
  onText: (path: string, text: string, marks: CVTextMark[]) => void;
  /** Typing has started or stopped; the page must not reload in between. */
  onEditing: (editing: boolean) => void;
  onSelect: (selection: PageSelection | null) => void;
  onLook: (look: PageTextLook) => void;
  /** A bullet now sits below `afterPath` on the page; put it in the CV data too. */
  onBulletAdded: (afterPath: string, bullet: FieldText) => void;
  onBulletRemoved: (path: string) => void;
  /** The cursor left a text; `link` is where it is saved when the text is a link. */
  onLeft: (path: string, link: string | undefined) => void;
  /** A click on part of a longer saved bullet: the `nth` one shown of `list`. */
  onSplitBullets: (list: string, nth: number) => void;
  /** What can be done with a section on the page; null when it has a fixed place. */
  sectionTools: (section: string) => SectionTools | null;
  onMoveSection: (section: string, step: -1 | 1) => void;
  onPlaceSection: (section: string, target: string, after: boolean) => void;
  /** Enter in a skill, language, interest or other item of a list. */
  onAddAfter: (path: string) => void;
  /** Backspace in an empty one. */
  onRemoveEmpty: (path: string) => void;
  /** True for blank fields of an entry that was just added: they keep their hints. */
  keepsBlank: (path: string) => boolean;
  /** The cursor went past the end of the last page, where nothing can be seen. */
  onOutOfSight: (path: string, caret: number) => void;
}

export type Caret = 'start' | 'end' | number;

export interface OnPageEditLayer {
  /** Puts the cursor in a text. Its place on the page, or null when it isn't there. */
  focus: (path: string, caret?: Caret) => DOMRect | null;
  /** Outlines what is selected. Its place on the page, or null when it isn't there. */
  select: (selection: PageSelection | null, pulse?: boolean) => DOMRect | null;
  /** The same without changing anything. */
  rectOf: (selection: PageSelection) => DOMRect | null;
  /** Where someone is typing, or null. */
  caretAt: () => { path: string; caret: number } | null;
  /** The frames, and the way from the last page to this one. */
  motion: PageMotion;
  /** The CV's fonts as CSS, to show them in a menu. */
  fontFaces: () => string;
  /** Where the first or last text of an entry ("experience.0") is on the page. */
  placeOf: (entry: string, last?: boolean) => DOMRect | null;
  toggle: (key: StyleKey) => void;
  /** Link, font, size or colour. Undefined or '' goes back to normal. */
  setStyle: (change: TextStyle) => void;
  clearStyles: () => void;
  /** False when the page has no such bullet, so the CV data has to change first. */
  addBullet: (afterPath: string) => boolean;
  removeBullet: (path: string) => boolean;
  /** Stops all editing: the page is about to be replaced. */
  freeze: () => void;
  unfreeze: () => void;
  detach: () => void;
}

/** The editable-text tag written by `ed()` in sections.js. */
const FIELD = 'cv-e';
const PHOTO = '.cv-photo, .eu-photo';
const LINK = '[data-link]';
const LIST_ITEM =
  /^(?:skills\.\d+\.items\.\d+\.name|languages\.\d+\.name|interests\.\d+|.+\.(?:technologies|coursework|honors|authors)\.\d+)$/;
/** Everything that reacts to a click. */
const TARGETS = `${FIELD}[contenteditable], [data-dates], [data-pick], [data-split], [data-contact], ${PHOTO}`;

const STYLES = `
  html { overflow: hidden !important; height: auto !important; }
  body { min-height: 0 !important; height: auto !important; }
  html, body { background: transparent !important; }
  body { cursor: default; }
  a, [data-dates], [data-contact], [data-pick], ${PHOTO} { cursor: pointer; }
  [data-split] { cursor: text; }
  /* Typing must wrap exactly like the finished page. */
  ${FIELD} { overflow-wrap: inherit; line-break: auto; border-radius: 2px; }
  ${FIELD}[contenteditable] { cursor: text; }
  ${FIELD}[contenteditable]:focus { outline: none; }
  ${FIELD}:empty::before { content: attr(data-hint); opacity: .6; font-weight: 400; }
  ${FIELD}:empty:not([data-hint])::before { content: 'Type here'; }
  ${MOTION_STYLES}
  /* Text growing past the page end must not scroll the page sideways. */
  .doc-page { overflow: clip !important; }
`;

export const BULLET_HINT = 'Type a bullet point, then press Enter';

const q = (value: string) => CSS.escape(value);

/** The first rect that can be seen; see visibleRects(). */
function visibleIn(rects: DOMRectList | DOMRect[], near: Element): DOMRect | null {
  const page = near.closest('.doc-page')?.getBoundingClientRect();
  return (
    Array.from(rects).find(
      (r) =>
        r.height > 0 &&
        (!page || (r.left >= page.left - 1 && r.left < page.right && r.top < page.bottom))
    ) ?? null
  );
}

function visibleRect(el: Element): DOMRect | null {
  return visibleRects(el)[0] ?? null;
}

/** The text of a contact detail itself, not a label in front of it. */
function mainField(contact: Element): HTMLElement | null {
  const fields = Array.from(contact.querySelectorAll<HTMLElement>(FIELD));
  return fields.find((el) => !/^labels\.info-|\.label$/.test(el.dataset.p ?? '')) ?? fields[0] ?? null;
}

function tabAt(el: Element): CVFormTab | null {
  if (el.closest(PHOTO)) return 'photo';
  if (el.closest('[data-contact="address"]')) return 'address';
  const section = el.closest<HTMLElement>('[data-sec]')?.dataset.sec;
  if (section) return section === 'info' ? 'header' : (section as CVFormTab);
  return el.closest('[data-p^="personal."]') ? 'header' : null;
}

/** Makes the text in a loaded, editable preview clickable. Null when there is nothing to edit. */
export function attachOnPageEditing(
  iframe: HTMLIFrameElement,
  getHandlers: () => OnPageEditHandlers
): OnPageEditLayer | null {
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc?.head || !win || !doc.querySelector(FIELD)) return null;

  const style = doc.createElement('style');
  style.textContent = STYLES;
  doc.head.appendChild(style);

  let active: HTMLElement | null = null;
  /** What was selected in the active text; kept when a toolbar box takes the focus. */
  let range: { path: string; from: number; to: number } | null = null;
  let selected: PageSelection | null = null;
  let editing = false;
  let frozen = false;
  let endTimer = 0;

  const motion = attachPageMotion(iframe, () => ({
    toolsFor: (section) => (frozen ? null : getHandlers().sectionTools(section)),
    onMove: (section, step) => {
      if (!active) select({ kind: 'section', tab: section as CVFormTab });
      getHandlers().onMoveSection(section, step);
    },
    onPlace: (section, target, after) => {
      if (!active) select({ kind: 'section', tab: section as CVFormTab });
      getHandlers().onPlaceSection(section, target, after);
    },
  }));

  const pathOf = (field: HTMLElement) => field.dataset.p ?? '';
  const copies = (path: string) =>
    Array.from(doc.querySelectorAll<HTMLElement>(`${FIELD}[data-p="${q(path)}"]`));
  const fieldFor = (path: string) => copies(path).find((el) => visibleRect(el)) ?? null;
  const fieldAt = (target: EventTarget | null): HTMLElement | null =>
    (target as Element | null)?.closest?.<HTMLElement>(`${FIELD}[contenteditable]`) ?? null;

  const setEditing = (next: boolean) => {
    if (next === editing) return;
    editing = next;
    getHandlers().onEditing(next);
  };

  const enable = (el: HTMLElement) => {
    if (!visibleRect(el)) return;
    el.setAttribute('contenteditable', 'plaintext-only');
    // Browsers without plain-text editing; onPaste and onKeyDown keep it plain.
    if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true');
    el.setAttribute('role', 'textbox');
    el.setAttribute('aria-label', pageFieldLabel(pathOf(el)));
    if ('multiline' in el.dataset) el.setAttribute('aria-multiline', 'true');
  };
  const enableAll = () => doc.querySelectorAll<HTMLElement>(FIELD).forEach(enable);

  // ── Selection ─────────────────────────────────────────────────────────────

  const elementsOf = (sel: PageSelection): HTMLElement[] => {
    if (sel.kind === 'newLink') return [];
    const selector = {
      choice: () => `[data-pick="${q((sel as { path: string }).path)}"]`,
      text: () => `${FIELD}[data-p="${q((sel as { path: string }).path)}"]`,
      dates: () => `[data-dates="${q((sel as { path: string }).path)}"]`,
      contact: () => `[data-contact="${q((sel as { key: string }).key)}"]`,
      photo: () => PHOTO,
      section: () =>
        sel.tab === 'address' ? '[data-contact="address"]' : `[data-sec="${q(sel.tab)}"]`,
    }[sel.kind]();
    return Array.from(doc.querySelectorAll<HTMLElement>(selector));
  };

  const elementOf = (sel: PageSelection): HTMLElement | null => {
    // The same label can be on the page many times: the one with the cursor counts.
    if (active && 'path' in sel && sel.path === pathOf(active) && sel.kind === 'text') return active;
    return elementsOf(sel).find((el) => visibleRect(el)) ?? null;
  };

  const outline = (sel: PageSelection | null, pulse = false): DOMRect | null => {
    selected = sel;
    const el = sel && elementOf(sel);
    motion.select(el, pulse);
    if (el) motion.hold(el.closest<HTMLElement>('[data-sec]'));
    if (!active && sel && 'path' in sel && (sel.kind === 'text' || sel.kind === 'contact')) {
      const field = sel.path ? fieldFor(sel.path) : null;
      if (field) showLook(field, 0);
    }
    return el && visibleRect(el);
  };

  const select = (sel: PageSelection | null) => {
    outline(sel);
    getHandlers().onSelect(sel);
  };

  const selectionOf = (el: Element): PageSelection | null => {
    const tab = tabAt(el);
    if (tab === 'photo') return { kind: 'photo', tab };
    const pick = el.closest<HTMLElement>('[data-pick]');
    if (pick && tab) return { kind: 'choice', tab, path: pick.dataset.pick! };
    const field = el.closest<HTMLElement>(FIELD);
    const contact = el.closest<HTMLElement>('[data-contact]');
    if (contact) {
      return {
        kind: 'contact',
        tab: tab ?? 'header',
        key: contact.dataset.contact!,
        path: (field ?? mainField(contact))?.dataset.p,
        link: contact.querySelector<HTMLElement>(LINK)?.dataset.link,
      };
    }
    const dates = el.closest<HTMLElement>('[data-dates]');
    if (dates && tab) return { kind: 'dates', tab, path: dates.dataset.dates! };
    if (field) {
      const link = field.closest<HTMLElement>(LINK)?.dataset.link;
      return { kind: 'text', tab: tab ?? 'header', path: pathOf(field), ...(link ? { link } : {}) };
    }
    return tab ? { kind: 'section', tab } : null;
  };

  // ── Text ──────────────────────────────────────────────────────────────────

  /** Shows the same text in the copies on the other pages, so they stay in step. */
  const mirror = (field: HTMLElement) => {
    for (const el of copies(pathOf(field))) {
      if (el !== field && el.innerHTML !== field.innerHTML) el.innerHTML = field.innerHTML;
    }
  };

  const save = (field: HTMLElement) => {
    // Browsers leave a <br> in an emptied field, which hides its hint.
    if (!field.textContent && field.firstChild) field.replaceChildren();
    const { text, marks } = savedField(field);
    mirror(field);
    motion.refresh();
    getHandlers().onText(pathOf(field), text, marks);
  };

  const caretRange = (field: HTMLElement): [from: number, to: number] | null => {
    const s = doc.getSelection();
    if (!s?.rangeCount) return null;
    const r = s.getRangeAt(0);
    if (!field.contains(r.startContainer) || !field.contains(r.endContainer)) return null;
    return [
      offsetIn(field, r.startContainer, r.startOffset),
      offsetIn(field, r.endContainer, r.endOffset),
    ];
  };

  const setCaret = (field: HTMLElement, from: number, to = from) => {
    const s = doc.getSelection();
    if (!s) return;
    const r = doc.createRange();
    r.setStart(...pointIn(field, from));
    r.setEnd(...pointIn(field, to));
    s.removeAllRanges();
    s.addRange(r);
  };

  const readLook = () => {
    const field = active;
    const at = field && caretRange(field);
    if (!field || !at) return;
    range = { path: pathOf(field), from: at[0], to: at[1] };
    showLook(field, at[0] === at[1] ? at[0] : at[0] + 1);
  };

  function showLook(field: HTMLElement, at: number) {
    const [node] = pointIn(field, at);
    const el = node.nodeType === 3 ? node.parentElement! : (node as HTMLElement);
    const css = win!.getComputedStyle(el);
    getHandlers().onLook({
      bold: parseInt(css.fontWeight, 10) >= 600,
      italic: css.fontStyle !== 'normal',
      underline: Boolean(el.closest('u')),
      link: el.closest(`${FIELD} a`)?.getAttribute('href') ?? '',
      font: firstFont(css.fontFamily),
      size: Math.round(parseFloat(css.fontSize) * 1.5) / 2,
      color: hexColor(css.color),
    });
  }

  /**
   * Changes the styles of the selected text. Without a selection that is the word at
   * the cursor, or the whole field when there is none or when `wide` is set.
   */
  const restyle = (
    change: (length: number, marks: CVTextMark[], from: number, to: number) => CVTextMark[],
    wide = false
  ) => {
    const styled = selected?.kind === 'text' || selected?.kind === 'contact' ? selected.path : null;
    const path = active ? pathOf(active) : styled;
    const field = path ? (active ?? fieldFor(path)) : null;
    if (!field || !path) return;
    const now = readField(field);
    const at = range?.path === path ? range : { from: 0, to: 0 };
    let { from, to } = at;
    if (from === to && wide) [from, to] = [0, now.text.length];
    if (from === to) {
      const link = marksToStyles(now.text.length, now.marks)[from]?.href;
      const inLink = link ? now.marks.filter((m) => m.href === link) : [];
      [from, to] = inLink.length
        ? [inLink[0].from, inLink[inLink.length - 1].to]
        : ((range?.path === path && wordAt(now.text, from)) || [0, now.text.length]);
    }
    if (from === to) return;
    writeField(field, { text: now.text, marks: change(now.text.length, now.marks, from, to) });
    if (field === active && doc.activeElement === field) {
      setCaret(field, at.from, at.to);
      readLook();
    } else {
      showLook(field, from + 1);
    }
    save(field);
  };

  // ── Bullets ───────────────────────────────────────────────────────────────

  /** Moves the paths of the bullets from `from` on, in every copy of the page. */
  const renumber = (list: string, from: number, step: 1 | -1) => {
    doc.querySelectorAll<HTMLElement>(`${FIELD}[data-p^="${q(list)}."]`).forEach((el) => {
      const i = Number(pathOf(el).slice(list.length + 1));
      if (i >= from) el.dataset.p = `${list}.${i + step}`;
    });
  };

  const splitPath = (path: string): [list: string, index: number] => {
    const dot = path.lastIndexOf('.');
    return [path.slice(0, dot), Number(path.slice(dot + 1))];
  };

  const insertBullet = (afterPath: string, bullet: FieldText): boolean => {
    const [list, index] = splitPath(afterPath);
    const items = copies(afterPath).map((el) => el.closest('li'));
    if (!isBulletPath(afterPath) || !items.length || items.some((li) => !li)) return false;
    renumber(list, index + 1, 1);
    const path = `${list}.${index + 1}`;
    for (const li of items) {
      const field = doc.createElement(FIELD);
      field.dataset.p = path;
      field.dataset.hint = BULLET_HINT;
      writeField(field, bullet);
      const item = doc.createElement('li');
      item.append(field);
      li!.after(item);
    }
    copies(path).forEach(enable);
    getHandlers().onBulletAdded(afterPath, bullet);
    // Below the end of the last page.
    if (!focus(path, 'start')) getHandlers().onOutOfSight(path, 0);
    return true;
  };

  const dropBullet = (path: string) => {
    const [list, index] = splitPath(path);
    const items = copies(path).map((el) => el.closest('li'));
    if (!items.length) return false;
    for (const li of items) {
      if (li?.parentElement?.children.length === 1) li.parentElement.remove();
      else li?.remove();
    }
    renumber(list, index + 1, -1);
    getHandlers().onBulletRemoved(path);
    return true;
  };

  /** Backspace at the start of a bullet: its text goes behind the one above. */
  const joinBullets = (path: string): boolean => {
    const [list, index] = splitPath(path);
    const above = `${list}.${index - 1}`;
    const field = fieldFor(above);
    const own = fieldFor(path);
    if (!field || !own) return false;
    const [a, b] = [readField(field), readField(own)];
    const space = a.text && !/\s$/.test(a.text) ? ' ' : '';
    const at = a.text.length + space.length;
    if (!removeBullet(path) || !active) return false;
    writeField(active, {
      text: a.text + space + b.text,
      marks: [...a.marks, ...b.marks.map((m) => ({ ...m, from: m.from + at, to: m.to + at }))],
    });
    setCaret(active, at);
    save(active);
    return true;
  };

  /** A bullet nobody wrote anything in goes away once the cursor has left it. */
  const leave = (field: HTMLElement | null) => {
    if (!field?.isConnected) return;
    const path = pathOf(field);
    if (!field.textContent && isBulletPath(path)) {
      if (!getHandlers().keepsBlank(path)) dropBullet(path);
      return;
    }
    getHandlers().onLeft(path, field.closest<HTMLElement>(LINK)?.dataset.link);
  };

  // ── Events ────────────────────────────────────────────────────────────────

  const onFocusIn = (e: FocusEvent) => {
    const field = fieldAt(e.target);
    if (!field || field === active) return;
    if (active) leave(active);
    const now = readField(field);
    if (frozen || !getHandlers().canEdit(pathOf(field), now.text)) {
      field.blur();
      return;
    }
    win.clearTimeout(endTimer);
    active = field;
    setEditing(true);
    select(selectionOf(field));
  };

  const onFocusOut = () => {
    // Moving straight to another field, or a click that keeps focus here, isn't the end.
    win.clearTimeout(endTimer);
    endTimer = win.setTimeout(() => {
      if (doc.hasFocus() && fieldAt(doc.activeElement)) return;
      const field = active;
      active = null;
      if (!frozen) leave(field);
      setEditing(false);
    }, 120);
  };

  const onInput = (e: Event) => {
    const field = fieldAt(e.target);
    if (!field || field !== active || frozen) return;
    save(field);
    const at = caretRange(field)?.[1];
    if (at === undefined || !at) return;
    const r = doc.createRange();
    r.setStart(...pointIn(field, at - 1));
    r.setEnd(...pointIn(field, at));
    const rects = r.getClientRects();
    if (rects.length && !visibleIn(rects, field)) getHandlers().onOutOfSight(pathOf(field), at);
  };

  const onEnter = (field: HTMLElement) => {
    const path = pathOf(field);
    if ('multiline' in field.dataset) {
      doc.execCommand('insertLineBreak');
    } else if (isBulletPath(path)) {
      if (!field.textContent) return;
      const at = caretRange(field);
      const now = readField(field);
      const [before, after] = splitField(now, at ? at[0] : now.text.length);
      if (after.text) {
        writeField(field, before);
        save(field);
      }
      insertBullet(path, after);
    } else if (LIST_ITEM.test(path) && field.textContent) {
      getHandlers().onAddAfter(path);
    } else {
      field.blur();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && key === 'z') {
      // One undo for the whole editor: it also covers bullets, styles and layout.
      e.preventDefault();
      window.dispatchEvent(new KeyboardEvent('keydown', e));
      return;
    }
    if (e.key === 'Escape') press();
    if (e.key === 'Escape' && !active) {
      select(null);
      return;
    }
    const field = fieldAt(e.target);
    if (!field || e.isComposing) return;
    const path = pathOf(field);
    if (e.key === 'Escape') {
      e.preventDefault();
      field.blur();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onEnter(field);
    } else if (e.key === 'Backspace' && !field.textContent) {
      if (isBulletPath(path)) {
        e.preventDefault();
        removeBullet(path);
      } else if (LIST_ITEM.test(path)) {
        e.preventDefault();
        getHandlers().onRemoveEmpty(path);
      }
    } else if (e.key === 'Backspace' && isBulletPath(path) && caretRange(field)?.[1] === 0) {
      if (joinBullets(path)) e.preventDefault();
    } else if ((e.metaKey || e.ctrlKey) && (key === 'b' || key === 'i' || key === 'u')) {
      e.preventDefault();
      toggle(({ b: 'bold', i: 'italic', u: 'underline' } as const)[key]);
    }
  };

  const onPaste = (e: ClipboardEvent) => {
    const field = fieldAt(e.target);
    if (!field) return;
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') ?? '';
    doc.execCommand(
      'insertText',
      false,
      'multiline' in field.dataset ? text : text.replace(/\s*[\r\n]+\s*/g, ' ')
    );
  };

  const onDrop = (e: DragEvent) => e.preventDefault();

  const onClick = (e: MouseEvent) => {
    const target = e.target as Element | null;
    if (!target?.closest) return;
    if (target.closest('a')) e.preventDefault(); // stay in the editor
    if (frozen || fieldAt(target) || motion.owns(target)) return;
    const part = target.closest<HTMLElement>('[data-split]');
    if (part) getHandlers().onSplitBullets(part.dataset.split!, Number(part.dataset.nth));
    else select(selectionOf(target));
  };

  /** Tells the editor around the page that something was pressed here. */
  const press = () => window.dispatchEvent(new Event('pe:press'));

  const onPointerOver = (e: PointerEvent) => {
    const target = e.target as Element | null;
    if (e.pointerType === 'touch' || !target?.closest || motion.owns(target)) return;
    // For a date or detail as a whole, not for a word in it.
    motion.point(frozen ? null : (target.closest('[data-pick], [data-dates]') ?? target.closest(TARGETS)));
    const section = target.closest<HTMLElement>('[data-sec]');
    if (section) motion.hold(section);
  };
  const onPointerLeave = () => {
    motion.point(null);
    motion.hold((selected && elementOf(selected)?.closest<HTMLElement>('[data-sec]')) ?? null);
  };

  doc.addEventListener('focusin', onFocusIn);
  doc.addEventListener('focusout', onFocusOut);
  doc.addEventListener('input', onInput);
  doc.addEventListener('keydown', onKeyDown);
  doc.addEventListener('paste', onPaste);
  doc.addEventListener('drop', onDrop);
  doc.addEventListener('click', onClick);
  doc.addEventListener('selectionchange', readLook);
  doc.addEventListener('pointerdown', press, true);
  doc.addEventListener('pointerover', onPointerOver);
  doc.documentElement.addEventListener('pointerleave', onPointerLeave);
  enableAll();

  // ── What the editor around the page can do ────────────────────────────────

  function focus(path: string, caret: Caret = 'end'): DOMRect | null {
    const field = fieldFor(path);
    if (!field?.isContentEditable) return null;
    win!.focus();
    field.focus({ preventScroll: true });
    const { length } = readField(field).text;
    setCaret(field, caret === 'start' ? 0 : caret === 'end' ? length : Math.min(caret, length));
    readLook();
    return visibleRect(field);
  }

  function toggle(key: StyleKey) {
    restyle((length, marks, from, to) => toggleStyle(length, marks, from, to, key));
  }

  function removeBullet(path: string): boolean {
    const [list, index] = splitPath(path);
    if (!copies(path).length) return false;
    // Not blank any more in the eyes of leave(), or it would go twice.
    active = null;
    if (!dropBullet(path)) return false;
    if (!focus(`${list}.${index - 1}`) && !focus(`${list}.${index}`)) select(null);
    return true;
  }

  return {
    focus,
    select: (sel, pulse) => outline(sel, pulse),
    rectOf: (sel) => {
      const el = elementOf(sel);
      return el && visibleRect(el);
    },
    caretAt: () => {
      const at = active && caretRange(active);
      return active && at ? { path: pathOf(active), caret: at[1] } : null;
    },
    motion,
    fontFaces: () =>
      Array.from(doc.styleSheets)
        .flatMap((sheet) => Array.from(sheet.cssRules))
        .filter((rule) => rule.type === 5) // CSSFontFaceRule; classes differ per window
        .map((rule) => rule.cssText)
        .join('\n'),
    placeOf: (entry, last) => {
      const selector = `${FIELD}[data-p^="${q(entry)}."], [data-link^="${q(entry)}."]`;
      const rects = Array.from(doc.querySelectorAll(selector))
        .map(visibleRect)
        .filter((rect): rect is DOMRect => rect !== null);
      return (last ? rects[rects.length - 1] : rects[0]) ?? null;
    },
    toggle,
    setStyle: (change) =>
      restyle(
        (length, marks, from, to) => setStyle(length, marks, from, to, change),
        !('href' in change)
      ),
    clearStyles: () => restyle(clearStyles),
    addBullet: (afterPath) => insertBullet(afterPath, { text: '', marks: [] }),
    removeBullet,
    freeze: () => {
      frozen = true;
      win.clearTimeout(endTimer);
      active?.blur();
      active = null;
      editing = false;
    },
    unfreeze: () => {
      frozen = false;
    },
    detach: () => {
      win.clearTimeout(endTimer);
      motion.detach();
      setEditing(false);
    },
  };
}
