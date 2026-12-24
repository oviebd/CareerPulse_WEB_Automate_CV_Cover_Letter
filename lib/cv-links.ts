import type { CVData } from '@/src/types/cv.types';
import { headingText, isHeadingKey, labelKeyOf, setLabel } from '@/lib/cv-labels';
import { labelToNamedPersonalLinkKey } from '@/lib/profile-links';
import { marksFor, safeTextLink, withMarks } from '@/lib/cv-text-format';
import { setValueAt, valueAt } from '@/lib/cv-value';
import { generateId } from '@/lib/utils';

/**
 * Links in the header and on projects, certificates and publications. `at` is where
 * a link is saved: "personal.links.github", "personal.links.other.1",
 * "projects.0.links.1", "certifications.0" or "publications.2". The words shown for
 * it are the short address, unless people typed their own; those are a label.
 */

const NAMED = /^personal\.links\.([A-Za-z]+)$/;
const OTHER = /^personal\.links\.other\.(\d+)$/;
const PROJECT = /^(projects\.\d+)\.links\.(\d+)$/;
const SINGLE = /^(certifications|publications)\.\d+$/;

/** Same as linkId() in sections.js. */
const cleanId = (id: unknown, index: string | number) =>
  String(id || `n${index}`).replace(/[^\w-]/g, '_');

/** Readable address, e.g. "linkedin.com/in/me". Same as linkDisplayUrl() in sections.js. */
export function shortAddress(url: string): string {
  const s = (url ?? '')
    .trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '');
  return s.length > 48 ? `${s.slice(0, 47)}…` : s;
}

export const profileLinkLabelKey = (key: string) => `link-${key}`;
export const otherLinkLabelKey = (id: string | undefined, index: number) => `link-other-${cleanId(id, index)}`;
export const entryLinkLabelKey = (list: string, id: string | undefined, index: number, n?: number) =>
  `link-${list}-${cleanId(id, index)}${n === undefined ? '' : `-${n}`}`;

/** The label that holds the words shown for a link; null when `at` is no link. */
export function linkLabelKey(cv: CVData, at: string): string | null {
  const named = NAMED.exec(at);
  if (named) return profileLinkLabelKey(named[1]);
  const other = OTHER.exec(at);
  if (other) return otherLinkLabelKey(cv.personal.links.other?.[Number(other[1])]?.id, Number(other[1]));
  const project = PROJECT.exec(at);
  const entry = project ? project[1] : SINGLE.test(at) ? at : null;
  if (!entry) return null;
  const [list, index] = entry.split('.');
  const id = valueAt(cv, `${entry}.id`) as string | undefined;
  return entryLinkLabelKey(list, id, Number(index), project ? Number(project[2]) : undefined);
}

function urlPath(at: string): string {
  return NAMED.test(at) ? at : `${at}.url`;
}

export interface CVLink {
  url: string;
  /** The words on the CV. */
  text: string;
  /** True when people typed those words themselves. */
  ownText: boolean;
}

export function readLink(cv: CVData, at: string): CVLink | null {
  const key = linkLabelKey(cv, at);
  const url = key ? valueAt(cv, urlPath(at)) : undefined;
  if (!key || typeof url !== 'string') return null;
  const short = shortAddress(url);
  const text = headingText(cv, key, short);
  return { url, text, ownText: text !== short };
}

/** A web address as it can be saved, or '' when it isn't one. */
export function webAddress(raw: string): string {
  const s = raw.trim();
  return /^https?:/i.test(safeTextLink(s)) ? s : '';
}

/** Changes the address. Words that were just the old address follow along. */
export function setLinkUrl(cv: CVData, at: string, url: string): CVData {
  const link = readLink(cv, at);
  if (!link || link.url === url) return cv;
  let next = setValueAt(cv, urlPath(at), url);
  // The same link can also be in the list of extra links, under its own name.
  const named = NAMED.exec(at)?.[1];
  const other = named && next.personal.links.other;
  if (other) {
    next = setValueAt(
      next,
      'personal.links.other',
      other.map((item) =>
        labelToNamedPersonalLinkKey(item.label) === named && item.url.trim() === link.url.trim()
          ? { ...item, url }
          : item
      )
    );
  }
  const key = linkLabelKey(cv, at)!;
  const own = cv.labels?.[key];
  if (own === undefined || own !== shortAddress(link.url)) return next;
  const marks = marksFor(cv, `labels.${key}`, own);
  const text = shortAddress(url);
  // Styles were for the whole address; keep the first one.
  const [mark] = marks;
  next = setLabel(next, key, mark ? text : undefined);
  return mark
    ? withMarks(next, `labels.${key}`, text, [{ ...mark, from: 0, to: text.length }])
    : next;
}

/** Changes the words shown. Empty, or just the address, goes back to the short address. */
export function setLinkText(cv: CVData, at: string, text: string): CVData {
  const link = readLink(cv, at);
  const key = linkLabelKey(cv, at);
  if (!link || !key) return cv;
  const words = text.trim();
  return setLabel(cv, key, !words || words === shortAddress(link.url) ? undefined : words);
}

/**
 * After someone typed over a link on the page: what reads like a web address becomes
 * the new address, anything else stays as the words shown.
 */
export function settleTypedLink(cv: CVData, at: string): CVData {
  const link = readLink(cv, at);
  const key = linkLabelKey(cv, at);
  const own = key ? cv.labels?.[key] : undefined;
  if (!link || !key || own === undefined) return cv;
  const words = own.trim();
  if (!words) return setLabel(cv, key, undefined);
  const styled = marksFor(cv, `labels.${key}`, own).length > 0;
  const isAddress = /^\S+\.[a-z]{2,}(?:[/?#:]\S*)?$/i.test(words) && Boolean(webAddress(words));
  const next =
    isAddress && words !== shortAddress(link.url) ? setValueAtLink(cv, at, words) : cv;
  const plain = !styled && words === shortAddress(readLink(next, at)!.url);
  return plain ? setLabel(next, key, undefined) : next;
}

/**
 * Tidies the user's own wording once the cursor has left it. `path` is any text on the
 * page, `link` is where it is saved when it belongs to a link, and `usual` is what the
 * page showed before anything was typed. Wording that says the same is not kept, so it
 * still follows the template.
 */
export function settleWording(cv: CVData, path: string, link?: string, usual?: string): CVData {
  const key = labelKeyOf(path);
  const own = key ? cv.labels?.[key] : undefined;
  if (!key || own === undefined) return cv;
  if (link && linkLabelKey(cv, link) === key) return settleTypedLink(cv, link);
  const isUsual = own === usual && !marksFor(cv, path, own).length;
  return isUsual || (isHeadingKey(key) && !own.trim()) ? setLabel(cv, key, undefined) : cv;
}

/** setLinkUrl without touching the words, which are what was typed. */
function setValueAtLink(cv: CVData, at: string, url: string): CVData {
  const key = linkLabelKey(cv, at)!;
  const next = setLinkUrl(cv, at, url);
  return { ...next, labels: { ...next.labels, [key]: cv.labels![key] }, textFormats: cv.textFormats };
}

export function removeLink(cv: CVData, at: string): CVData {
  const key = linkLabelKey(cv, at);
  const link = readLink(cv, at);
  if (!key || !link) return cv;
  const next = setLabel(cv, key, undefined);
  const named = NAMED.exec(at)?.[1];
  if (named) {
    const { other, ...links } = next.personal.links;
    const left = other?.filter(
      (item) => !(labelToNamedPersonalLinkKey(item.label) === named && item.url.trim() === link.url.trim())
    );
    return setValueAt(next, 'personal.links', { ...links, [named]: undefined, ...(other ? { other: left } : {}) });
  }
  const project = PROJECT.exec(at);
  if (project) return removeProjectLink(next, project[1], Number(project[2]));
  const other = OTHER.exec(at);
  if (other) {
    const list = next.personal.links.other!;
    const item = list[Number(other[1])];
    const twin = labelToNamedPersonalLinkKey(item.label);
    const links = { ...next.personal.links, other: list.filter((l) => l !== item) };
    if (twin && links[twin]?.trim() === item.url.trim()) links[twin] = undefined;
    return setValueAt(next, 'personal.links', links);
  }
  return setValueAt(next, urlPath(at), undefined);
}

/** The words of the links behind it move up along with them. */
function removeProjectLink(cv: CVData, entry: string, n: number): CVData {
  const links = valueAt(cv, `${entry}.links`) as { label: string; url: string }[];
  let next = cv;
  for (let i = n; i < links.length; i++) {
    const words = i + 1 < links.length ? cv.labels?.[linkLabelKey(cv, `${entry}.links.${i + 1}`)!] : undefined;
    next = setLabel(next, linkLabelKey(cv, `${entry}.links.${i}`)!, words);
  }
  return setValueAt(next, `${entry}.links`, links.filter((_, i) => i !== n));
}

/** Adds a link to the header ("personal") or to an entry ("projects.0"). */
export function addLink(
  cv: CVData,
  owner: string,
  { url, text }: { url: string; text: string }
): { cv: CVData; at: string } {
  let next = cv;
  let at = owner;
  if (owner === 'personal') {
    const links = cv.personal.links;
    const site = (['linkedin', 'github'] as const).find((s) =>
      new RegExp(`(^|[/.])${s}\\.com`, 'i').test(url)
    );
    if (site && !links[site]?.trim()) {
      at = `personal.links.${site}`;
      next = setValueAt(cv, at, url);
    } else {
      at = `personal.links.other.${links.other?.length ?? 0}`;
      next = setValueAt(cv, at, { id: generateId(), label: text.trim() ? '' : 'Link', url });
    }
  } else if (owner.startsWith('projects.')) {
    const links = valueAt(cv, `${owner}.links`) as unknown[] | undefined;
    at = `${owner}.links.${links?.length ?? 0}`;
    next = setValueAt(cv, at, { label: '', url });
  } else {
    next = setValueAt(cv, `${owner}.url`, url);
  }
  return { cv: setLinkText(next, at, text), at };
}
