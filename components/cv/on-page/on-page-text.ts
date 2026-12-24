import type { CVTextMark } from '@/types';
import { followEdit, marksToStyles, stylesToMarks, type TextStyle } from '@/lib/cv-text-format';
import { cleanPageText } from '@/lib/cv-on-page-edit';

/** Text and styles inside one editable field on the CV page. */

export interface FieldText {
  text: string;
  marks: CVTextMark[];
}

/** "rgb(37, 99, 235)" -> "#2563eb"; '' for no colour. */
export function hexColor(css: string): string {
  if (css.startsWith('#')) return css;
  const rgb = css.match(/\d+/g)?.slice(0, 3);
  return rgb?.length === 3 ? `#${rgb.map((n) => Number(n).toString(16).padStart(2, '0')).join('')}` : '';
}

/** First name in a CSS font list. */
export function firstFont(css: string): string {
  return css.split(',')[0].replace(/["']/g, '').trim();
}

const TAG_STYLE: Record<string, (el: HTMLElement) => TextStyle> = {
  B: () => ({ bold: true }),
  I: () => ({ italic: true }),
  U: () => ({ underline: true }),
  A: (el) => ({ href: el.getAttribute('href') ?? '' }),
  'CV-S': ({ style }) => ({
    font: firstFont(style.fontFamily) || undefined,
    size: parseFloat(style.fontSize) || undefined,
    color: hexColor(style.color) || undefined,
  }),
};

/** Exactly what is in the field, ignoring CSS such as uppercase headings. */
export function readField(field: Node): FieldText {
  let text = '';
  const styles: TextStyle[] = [];
  const walk = (node: Node, style: TextStyle) => {
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3 || n.nodeName === 'BR') {
        const part = n.nodeType === 3 ? (n as Text).data : '\n';
        text += part;
        for (let i = 0; i < part.length; i++) styles.push(style);
      } else {
        walk(n, { ...style, ...TAG_STYLE[n.nodeName]?.(n as HTMLElement) });
      }
    });
  };
  walk(field, {});
  return { text, marks: stylesToMarks(styles) };
}

/** The field's text as it should be saved, with its styles moved along. */
export function savedField(field: HTMLElement): FieldText {
  const { text, marks } = readField(field);
  const clean = cleanPageText(text, 'multiline' in field.dataset);
  return { text: clean, marks: clean === text ? marks : followEdit(text, clean, marks) };
}

/** Same nesting as styled() in sections.js. */
export function writeField(field: HTMLElement, { text, marks }: FieldText): void {
  const doc = field.ownerDocument;
  const parts: Node[] = [];
  let at = 0;
  const push = (from: number, to: number, mark?: CVTextMark) => {
    if (from >= to) return;
    let node: Node = doc.createTextNode(text.slice(from, to));
    const wrap = (tag: string) => {
      const el = doc.createElement(tag);
      el.append(node);
      node = el;
      return el;
    };
    if (mark?.underline) wrap('u');
    if (mark?.italic) wrap('i');
    if (mark?.bold) wrap('b');
    if (mark?.font || mark?.size || mark?.color) {
      const { style } = wrap('cv-s');
      if (mark.font) style.fontFamily = `'${mark.font}', sans-serif`;
      if (mark.size) style.fontSize = `${mark.size}pt`;
      if (mark.color) style.color = mark.color;
    }
    if (mark?.href) wrap('a').setAttribute('href', mark.href);
    parts.push(node);
  };
  for (const mark of marks) {
    push(at, mark.from);
    push(mark.from, mark.to, mark);
    at = mark.to;
  }
  push(at, text.length);
  field.replaceChildren(...parts);
  const win = doc.defaultView as (Window & { __cvContrastStyles__?: (root: Element) => void }) | null;
  win?.__cvContrastStyles__?.(field);
}

/** Splits a field's text at `at`, for pressing Enter in the middle of a bullet. */
export function splitField({ text, marks }: FieldText, at: number): [FieldText, FieldText] {
  const styles = marksToStyles(text.length, marks);
  const cut = (from: number, to: number): FieldText => {
    const raw = text.slice(from, to);
    const start = from + (raw.length - raw.trimStart().length);
    const end = Math.max(start, to - (raw.length - raw.trimEnd().length));
    return { text: text.slice(start, end), marks: stylesToMarks(styles.slice(start, end)) };
  };
  return [cut(0, at), cut(at, text.length)];
}

/** Number of characters before a point in the field. */
export function offsetIn(field: HTMLElement, node: Node, offset: number): number {
  const range = field.ownerDocument.createRange();
  range.selectNodeContents(field);
  range.setEnd(node, offset);
  return readField(range.cloneContents()).text.length;
}

/** The point in the field after `offset` characters. */
export function pointIn(field: HTMLElement, offset: number): [Node, number] {
  let left = offset;
  let last: [Node, number] = [field, field.childNodes.length];
  const walk = (node: Node): [Node, number] | null => {
    for (const n of Array.from(node.childNodes)) {
      if (n.nodeType === 3) {
        const length = (n as Text).data.length;
        if (left <= length) return [n, left];
        left -= length;
        last = [n, length];
      } else if (n.nodeName === 'BR') {
        if (left === 0) return [node, Array.from(node.childNodes).indexOf(n)];
        left -= 1;
      } else {
        const found = walk(n);
        if (found) return found;
      }
    }
    return null;
  };
  return walk(field) ?? last;
}

/** The word around `at`, or null when there is none. */
export function wordAt(text: string, at: number): [from: number, to: number] | null {
  const before = /[^\s.,;:!?()]*$/.exec(text.slice(0, at))![0].length;
  const after = /^[^\s.,;:!?()]*/.exec(text.slice(at))![0].length;
  return before + after ? [at - before, at + after] : null;
}
