import type { CVData, CVTextFormat, CVTextMark } from '@/src/types/cv.types';

/**
 * Bold, italic, underline, links, font, size and colour inside CV text. The text itself stays plain;
 * the styles are kept beside it in `CVData.textFormats` and only put together
 * when a CV is rendered.
 */

export type TextStyle = Omit<CVTextMark, 'from' | 'to'>;
export type StyleKey = 'bold' | 'italic' | 'underline';

const CONTENT_KEYS = [
  'personal', 'postalAddress', 'summary', 'experience', 'education', 'skills', 'projects',
  'publications', 'research', 'certifications', 'awards', 'volunteer', 'languages',
  'interests', 'references', 'custom', 'labels',
] as const;

function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Entries are named by id, so a style stays with its text when entries move. */
function itemName(item: unknown): string {
  return isRecord(item) && typeof item.id === 'string' && item.id ? `#${item.id}` : '*';
}

/** Name of the text at `path`: "experience.0.bullets.2" -> "experience.#abc.bullets.*". */
export function fieldAt(cv: CVData, path: string): string {
  let node: unknown = cv;
  return path
    .split('.')
    .map((key) => {
      const inList = Array.isArray(node);
      node = (node as Record<string, unknown> | undefined)?.[key];
      return inList ? itemName(node) : key;
    })
    .join('.');
}

type Visit = (text: string, field: string, path: string) => string;

function mapNode(node: unknown, field: string, path: string, visit: Visit): unknown {
  if (typeof node === 'string') return visit(node, field, path);
  if (Array.isArray(node)) {
    return node.map((item, i) => mapNode(item, `${field}.${itemName(item)}`, `${path}.${i}`, visit));
  }
  if (!isRecord(node)) return node;
  return Object.fromEntries(
    Object.entries(node).map(([key, value]) => [
      key,
      key === 'id' ? value : mapNode(value, `${field}.${key}`, `${path}.${key}`, visit),
    ])
  );
}

function mapCvText(cv: CVData, visit: Visit): CVData {
  const out: Record<string, unknown> = { ...cv };
  for (const key of CONTENT_KEYS) {
    if (out[key] !== undefined) out[key] = mapNode(out[key], key, key, visit);
  }
  return out as unknown as CVData;
}

function lookupKey(field: string, text: string): string {
  return `${field}\n${text}`;
}

// ── Links ───────────────────────────────────────────────────────────────────

/** A web or email address that is safe to link to, or '' when it isn't one. */
export function safeTextLink(raw: string): string {
  const s = raw.trim();
  if (!s || /[\s<>"'\u0000-\u001f\ue000-\ue01f]/.test(s)) return '';
  if (/^mailto:[^@]+@[^@]+$/i.test(s)) return s;
  if (/^[^@:/]+@[^@/]+\.[^@/]+$/.test(s)) return `mailto:${s}`;
  const url = /^https?:\/\//i.test(s) ? s : /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(s) ? '' : `https://${s}`;
  try {
    return url && new URL(url).hostname.includes('.') ? url : '';
  } catch {
    return '';
  }
}

// ── Marks ───────────────────────────────────────────────────────────────────

/** In points. Half points work too. */
export const TEXT_SIZE = { min: 5, max: 60 } as const;

const isFont = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z][A-Za-z0-9 ]{0,39}$/.test(v);
const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const isSize = (v: unknown): v is number =>
  typeof v === 'number' && v >= TEXT_SIZE.min && v <= TEXT_SIZE.max;

function cleanStyle(raw: Record<string, unknown> | TextStyle): TextStyle {
  const href = typeof raw.href === 'string' ? safeTextLink(raw.href) : '';
  return {
    ...(raw.bold === true ? { bold: true } : {}),
    ...(raw.italic === true ? { italic: true } : {}),
    ...(raw.underline === true ? { underline: true } : {}),
    ...(href ? { href } : {}),
    ...(isFont(raw.font) ? { font: raw.font } : {}),
    ...(isSize(raw.size) ? { size: Math.round(raw.size * 2) / 2 } : {}),
    ...(isColor(raw.color) ? { color: raw.color.toLowerCase() } : {}),
  };
}

function sameStyle(a: TextStyle, b: TextStyle): boolean {
  return (
    !a.bold === !b.bold &&
    !a.italic === !b.italic &&
    !a.underline === !b.underline &&
    (a.href ?? '') === (b.href ?? '') &&
    a.font === b.font &&
    a.size === b.size &&
    a.color === b.color
  );
}

/** One style per character. */
export function marksToStyles(length: number, marks: readonly CVTextMark[]): TextStyle[] {
  const out: TextStyle[] = Array.from({ length }, () => ({}));
  for (const { from, to, ...style } of marks) {
    for (let i = Math.max(0, from); i < Math.min(length, to); i++) out[i] = { ...out[i], ...style };
  }
  return out;
}

export function stylesToMarks(styles: readonly TextStyle[]): CVTextMark[] {
  const out: CVTextMark[] = [];
  styles.forEach((raw, i) => {
    const style = cleanStyle(raw);
    if (Object.keys(style).length === 0) return;
    const last = out[out.length - 1];
    if (last && last.to === i && sameStyle(last, style)) last.to = i + 1;
    else out.push({ from: i, to: i + 1, ...style });
  });
  return out;
}

function restyle(
  length: number,
  marks: readonly CVTextMark[],
  from: number,
  to: number,
  change: (style: TextStyle) => TextStyle
): CVTextMark[] {
  return stylesToMarks(
    marksToStyles(length, marks).map((s, i) => (i >= from && i < to ? change(s) : s))
  );
}

/** Turns a style off when the whole range already has it, on otherwise. */
export function toggleStyle(
  length: number,
  marks: readonly CVTextMark[],
  from: number,
  to: number,
  key: StyleKey
): CVTextMark[] {
  const on = marksToStyles(length, marks).slice(from, to).every((s) => s[key]);
  return restyle(length, marks, from, to, (s) => ({ ...s, [key]: !on }));
}

/** Sets a link, font, size or colour; undefined or '' takes it away. */
export function setStyle(
  length: number,
  marks: readonly CVTextMark[],
  from: number,
  to: number,
  change: TextStyle
): CVTextMark[] {
  return restyle(length, marks, from, to, (s) => ({ ...s, ...change }));
}

export function clearStyles(
  length: number,
  marks: readonly CVTextMark[],
  from: number,
  to: number
): CVTextMark[] {
  return restyle(length, marks, from, to, () => ({}));
}

/** Moves the marks of `before` onto an edited copy of it, following what stayed the same. */
export function followEdit(before: string, after: string, marks: readonly CVTextMark[]): CVTextMark[] {
  const [whole] = marks;
  if (marks.length === 1 && whole.from === 0 && whole.to >= before.length) {
    return after ? [{ ...whole, to: after.length }] : [];
  }
  const max = Math.min(before.length, after.length);
  let start = 0;
  while (start < max && before[start] === after[start]) start++;
  let end = 0;
  while (end < max - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  const old = marksToStyles(before.length, marks);
  // New text takes the style around it only when both sides agree.
  const left = old[start - 1] ?? {};
  const right = old[before.length - end] ?? {};
  const middle = sameStyle(left, right) ? left : {};
  return stylesToMarks([
    ...old.slice(0, start),
    ...Array.from({ length: after.length - start - end }, () => middle),
    ...old.slice(before.length - end),
  ]);
}

// ── In the CV data ──────────────────────────────────────────────────────────

/** Reads saved or posted formats, dropping anything malformed. */
export function parseTextFormats(raw: unknown): CVTextFormat[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out = raw.flatMap((f): CVTextFormat[] => {
    if (!isRecord(f) || typeof f.field !== 'string' || typeof f.text !== 'string') return [];
    const { field, text } = f;
    const marks = (Array.isArray(f.marks) ? f.marks : []).filter(
      (m): m is Record<string, unknown> & CVTextMark =>
        isRecord(m) && Number.isInteger(m.from) && Number.isInteger(m.to)
    );
    const clean = stylesToMarks(
      marksToStyles(
        text.length,
        marks.map((m) => ({ from: m.from, to: m.to, ...cleanStyle(m) }))
      )
    );
    return clean.length ? [{ field, text, marks: clean }] : [];
  });
  return out.length ? out : undefined;
}

export function marksFor(cv: CVData, path: string, text: string): CVTextMark[] {
  if (!cv.textFormats?.length) return [];
  const field = fieldAt(cv, path);
  return cv.textFormats.find((f) => f.field === field && f.text === text)?.marks ?? [];
}

/** Sets the styles of the text now at `path`, and forgets styles whose text is gone. */
export function withMarks(cv: CVData, path: string, text: string, marks: CVTextMark[]): CVData {
  if (!marks.length && !cv.textFormats?.length) return cv;
  const field = fieldAt(cv, path);
  const others = (cv.textFormats ?? []).filter((f) => f.field !== field || f.text !== text);
  return pruneTextFormats({
    ...cv,
    textFormats: marks.length ? [...others, { field, text, marks }] : others,
  });
}

export function pruneTextFormats(cv: CVData): CVData {
  if (!cv.textFormats) return cv;
  const present = new Set<string>();
  mapCvText(cv, (text, field) => {
    present.add(lookupKey(field, text));
    return text;
  });
  const kept = cv.textFormats.filter((f) => present.has(lookupKey(f.field, f.text)));
  return { ...cv, textFormats: kept.length ? kept : undefined };
}

/** Styles for a CV changed in the form: kept for the same text, adjusted for edited text. */
export function carryTextFormats(prev: CVData, next: CVData): CVData {
  if (!prev.textFormats?.length) return next;
  const wanted = new Map(prev.textFormats.map((f) => [lookupKey(f.field, f.text), f]));
  const paths = new Map<string, string>();
  mapCvText(prev, (text, field, path) => {
    const key = lookupKey(field, text);
    if (wanted.has(key) && !paths.has(key)) paths.set(key, path);
    return text;
  });
  const present = new Set<string>();
  const byPath = new Map<string, { text: string; field: string }>();
  mapCvText(next, (text, field, path) => {
    present.add(lookupKey(field, text));
    byPath.set(path, { text, field });
    return text;
  });
  const formats = [...wanted].flatMap(([key, f]): CVTextFormat[] => {
    if (present.has(key)) return [f];
    const now = byPath.get(paths.get(key) ?? '');
    if (!now || now.field !== f.field || !now.text) return [];
    const marks = followEdit(f.text, now.text, f.marks);
    return marks.length ? [{ field: f.field, text: now.text, marks }] : [];
  });
  return { ...next, textFormats: formats.length ? formats : undefined };
}

/** Fonts used for parts of the text, beside the CV's own. */
export function fontsInText(cv: CVData): string[] {
  const fonts = (cv.textFormats ?? []).flatMap((f) => f.marks.map((m) => m.font));
  return [...new Set(fonts.filter(isFont))];
}

// ── For rendering ───────────────────────────────────────────────────────────

/*
 * Styled text on its way to a renderer: START flags link LINK_END text STOP. With a
 * font, size or colour, "link" is link NEXT font NEXT size NEXT colour.
 * Private-use characters, so they never clash with real text or HTML escaping.
 * Read by esc() in sections.js and by styledSegments() below.
 */
const START = '\ue000';
const LINK_END = '\ue001';
const STOP = '\ue002';
const NEXT = '\ue005';
const FLAGS = 0xe010;
const STYLED = /\ue000([\ue010-\ue017])([^\ue001]*)\ue001([^\ue002]*)\ue002/g;
const LEFTOVER = /\ue000[\ue010-\ue017][^\ue001]*\ue001|[\ue000-\ue002]/g;

function encode(text: string, marks: readonly CVTextMark[]): string {
  let out = '';
  let at = 0;
  for (const m of marks) {
    const flags = (m.bold ? 1 : 0) + (m.italic ? 2 : 0) + (m.underline ? 4 : 0);
    const href = m.href ? safeTextLink(m.href) : '';
    out += text.slice(at, m.from);
    const look = m.font || m.size || m.color ? [href, m.font, m.size, m.color].join(NEXT) : href;
    out += START + String.fromCharCode(FLAGS + flags) + look + LINK_END + text.slice(m.from, m.to) + STOP;
    at = m.to;
  }
  return out + text.slice(at);
}

/** The CV with styles written into its texts, for sections.js and the Word export only. */
export function withStyledText(cv: CVData): CVData {
  const { textFormats, ...plain } = cv;
  if (!textFormats?.length) return cv;
  const marks = new Map(textFormats.map((f) => [lookupKey(f.field, f.text), f.marks]));
  return mapCvText(plain as CVData, (text, field) => {
    const found = marks.get(lookupKey(field, text));
    return found ? encode(text, found) : text;
  });
}

/** Splits a text from `withStyledText` into parts that share a style. */
export function styledSegments(text: string): { text: string; style: TextStyle }[] {
  const out: { text: string; style: TextStyle }[] = [];
  const push = (part: string, style: TextStyle) => {
    const clean = part.replace(LEFTOVER, '');
    if (clean) out.push({ text: clean, style });
  };
  let at = 0;
  for (const m of text.matchAll(STYLED)) {
    push(text.slice(at, m.index), {});
    const flags = m[1].charCodeAt(0) - FLAGS;
    const [href, font, size, color] = m[2].split(NEXT);
    push(
      m[3],
      cleanStyle({
        bold: !!(flags & 1),
        italic: !!(flags & 2),
        underline: !!(flags & 4),
        href,
        font,
        size: Number(size),
        color,
      })
    );
    at = m.index + m[0].length;
  }
  push(text.slice(at), {});
  return out;
}

export function plainText(text: string): string {
  return text.includes(START) || text.includes(STOP)
    ? styledSegments(text).map((s) => s.text).join('')
    : text;
}

/** Cuts a text from `withStyledText` in two after `at` visible characters; both parts keep their styles. */
export function splitStyledText(text: string, at: number): [string, string] {
  const sides: [string, string] = ['', ''];
  let seen = 0;
  for (const { text: part, style } of styledSegments(text)) {
    const cut = Math.min(part.length, Math.max(0, at - seen));
    [part.slice(0, cut), part.slice(cut)].forEach((piece, side) => {
      if (piece) sides[side] += encode(piece, stylesToMarks(Array.from({ length: piece.length }, () => style)));
    });
    seen += part.length;
  }
  return sides;
}
