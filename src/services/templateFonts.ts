import { readFileSync } from 'fs';
import path from 'path';
import manifest from '@/src/templates/fonts.json';

/**
 * Self-hosted fonts for CV and cover letter templates.
 *
 * A template names its fonts in a placeholder in <head>: `<!--fonts: Lato, Poppins-->`.
 * `linkTemplateFonts` turns that into @font-face rules served from
 * /template-fonts/ (used by previews, where the browser caches the files).
 * `embedTemplateFonts` then inlines the files for PDF rendering, which has no
 * origin to load them from.
 *
 * To add a font, see scripts/fetch-template-fonts.ts.
 */

const URL_PREFIX = '/template-fonts/';
const FONT_DIR = path.join(process.cwd(), 'public', 'template-fonts');

export function hasTemplateFont(family: string): boolean {
  return manifest.some((face) => face.family === family);
}

export function linkTemplateFonts(html: string, extraFamilies: string[] = []): string {
  return html.replace(/<!--\s*fonts:([^>]*?)-->/, (_, list: string) => {
    const families = new Set([...list.split(',').map((f) => f.trim()), ...extraFamilies]);
    const rules = manifest
      .filter((face) => families.has(face.family))
      .map(
        (f) =>
          `@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:${f.weight};font-display:swap;src:url(${URL_PREFIX}${f.file}) format('woff2');unicode-range:${f.range}}`
      );
    return `<style>\n${rules.join('\n')}\n</style>`;
  });
}

function rangeCoversAny(range: string, codePoints: Set<number>): boolean {
  const spans = range.split(',').map((part) => {
    const [from, to = from] = part.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(from, 16), parseInt(to, 16)];
  });
  for (const cp of codePoints) {
    if (spans.some(([from, to]) => cp >= from && cp <= to)) return true;
  }
  return false;
}

const fontCache = new Map<string, string>();

function fontDataUri(file: string): string {
  let uri = fontCache.get(file);
  if (!uri) {
    uri = `data:font/woff2;base64,${readFileSync(path.join(FONT_DIR, file)).toString('base64')}`;
    fontCache.set(file, uri);
  }
  return uri;
}

/** Inlines linked template fonts, leaving out character sets the document doesn't use. */
export function embedTemplateFonts(html: string): string {
  const codePoints = new Set(Array.from(html, (c) => c.codePointAt(0)!));
  return html.replace(
    /@font-face\{[^}]*?url\(\/template-fonts\/([\w.-]+)\)[^}]*?unicode-range:([^}]+)\}/g,
    (rule, file: string, range: string) =>
      rangeCoversAny(range, codePoints)
        ? rule.replace(`${URL_PREFIX}${file}`, () => fontDataUri(file))
        : ''
  );
}
