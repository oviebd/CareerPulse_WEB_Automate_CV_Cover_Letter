import { existsSync, readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { CV_FONT_OPTIONS } from '@/src/config/templateConfig';
import {
  embedTemplateFonts,
  hasTemplateFont,
  linkTemplateFonts,
} from '@/src/services/templateFonts';
import manifest from '@/src/templates/fonts.json';

const page = (fonts: string, body = '') =>
  `<html><head><!--fonts: ${fonts}--></head><body>${body}</body></html>`;

describe('template fonts', () => {
  it('has a file for every face in the manifest', () => {
    const missing = manifest.filter(
      (f) => !existsSync(path.join(process.cwd(), 'public', 'template-fonts', f.file))
    );
    expect(missing).toEqual([]);
  });

  it('hosts every font the editor offers', () => {
    expect(CV_FONT_OPTIONS.filter((f) => !hasTemplateFont(f))).toEqual([]);
  });

  it('hosts every font a template names, and no template uses Google Fonts', () => {
    const templates = path.join(process.cwd(), 'src', 'templates');
    const letters = path.join(process.cwd(), 'templates', 'cover-letter');
    const files = [
      ...readdirSync(templates)
        .map((dir) => path.join(templates, dir, 'index.html'))
        .filter(existsSync),
      ...readdirSync(letters).map((f) => path.join(letters, f)),
    ];
    expect(files.length).toBe(23);
    for (const file of files) {
      const html = readFileSync(file, 'utf-8');
      const fonts = html.match(/<!--fonts: ([^>]*)-->/)?.[1].split(', ') ?? [];
      expect(fonts.length, file).toBeGreaterThan(0);
      expect(fonts.filter((f) => !hasTemplateFont(f)), file).toEqual([]);
      expect(html, file).not.toContain('googleapis');
    }
  });

  it('links the named fonts plus the one the user picked', () => {
    const html = linkTemplateFonts(page('Lato'), ['Lora']);
    expect(html).toContain("font-family:'Lato'");
    expect(html).toContain("font-family:'Lora'");
    expect(html).not.toContain("font-family:'Inter'");
  });

  it('embeds only the character sets in use', () => {
    const latin = embedTemplateFonts(linkTemplateFonts(page('Inter', 'Alex')));
    const cyrillic = embedTemplateFonts(linkTemplateFonts(page('Inter', 'Алекс')));
    expect(latin).not.toContain('/template-fonts/');
    expect(latin.match(/@font-face/g)).toHaveLength(2); // normal + italic
    expect(cyrillic.match(/@font-face/g)).toHaveLength(4);
  });
});
