/**
 * Downloads the fonts used by the CV and cover letter templates so that PDFs
 * and previews never depend on Google Fonts at render time.
 *
 * Writes the files to public/template-fonts/ and their @font-face data to
 * src/templates/fonts.json. Both are committed; run this only to add or
 * update a font.
 *
 * Run: npx tsx scripts/fetch-template-fonts.ts
 */
import { mkdir, rm, writeFile } from 'fs/promises';
import path from 'path';

/** Google Fonts css2 axis list per family, and its folder in github.com/google/fonts. */
const FAMILIES: { family: string; axes: string; repo: string }[] = [
  { family: 'Inter', axes: 'ital,wght@0,300..700;1,300..700', repo: 'ofl/inter' },
  { family: 'DM Sans', axes: 'ital,wght@0,300..700;1,300..700', repo: 'ofl/dmsans' },
  { family: 'Roboto', axes: 'ital,wght@0,300..700;1,300..700', repo: 'ofl/roboto' },
  { family: 'Lora', axes: 'ital,wght@0,400..700;1,400..700', repo: 'ofl/lora' },
  { family: 'Manrope', axes: 'wght@300..700', repo: 'ofl/manrope' },
  { family: 'Outfit', axes: 'wght@300..700', repo: 'ofl/outfit' },
  { family: 'Gelasio', axes: 'ital,wght@0,400..700;1,400..700', repo: 'ofl/gelasio' },
  { family: 'Source Serif 4', axes: 'ital,wght@0,300..700;1,300..700', repo: 'ofl/sourceserif4' },
  { family: 'Nunito Sans', axes: 'ital,wght@0,300..700;1,300..700', repo: 'ofl/nunitosans' },
  { family: 'JetBrains Mono', axes: 'wght@400..700', repo: 'ofl/jetbrainsmono' },
  { family: 'Roboto Condensed', axes: 'wght@400..700', repo: 'ofl/robotocondensed' },
  { family: 'Space Grotesk', axes: 'wght@400..700', repo: 'ofl/spacegrotesk' },
  { family: 'Poppins', axes: 'wght@400;500;600;700', repo: 'ofl/poppins' },
  { family: 'Lato', axes: 'ital,wght@0,300;0,400;0,700;1,400', repo: 'ofl/lato' },
];

/** Google serves woff2 with unicode-range subsets only to browsers it recognises. */
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

const FONT_DIR = path.join(process.cwd(), 'public', 'template-fonts');
const MANIFEST = path.join(process.cwd(), 'src', 'templates', 'fonts.json');

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

async function fetchFamily({ family, axes, repo }: (typeof FAMILIES)[number]) {
  const slug = family.toLowerCase().replace(/ /g, '-');
  const css = await (
    await get(
      `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:${axes}&display=swap`
    )
  ).text();

  const faces = [...css.matchAll(/\/\* ([\w-]+) \*\/\s*@font-face \{([^}]+)\}/g)].map(
    ([, subset, body]) => {
      const prop = (name: string) =>
        body.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim() ?? '';
      const style = prop('font-style');
      const weight = prop('font-weight');
      return {
        url: body.match(/url\(([^)]+)\)/)![1],
        face: {
          family,
          style,
          weight,
          range: prop('unicode-range'),
          file: `${slug}-${style}-${weight.replace(' ', '-')}-${subset}.woff2`,
        },
      };
    }
  );
  if (!faces.length) throw new Error(`No @font-face rules for ${family}`);

  await Promise.all(
    faces.map(async ({ url, face }) =>
      writeFile(
        path.join(FONT_DIR, face.file),
        Buffer.from(await (await get(url)).arrayBuffer())
      )
    )
  );
  const license = await get(`https://raw.githubusercontent.com/google/fonts/main/${repo}/OFL.txt`);
  await writeFile(path.join(FONT_DIR, 'licenses', `${slug}.txt`), await license.text());
  return faces.map((f) => f.face);
}

async function main() {
  await rm(FONT_DIR, { recursive: true, force: true });
  await mkdir(path.join(FONT_DIR, 'licenses'), { recursive: true });
  const faces = (await Promise.all(FAMILIES.map(fetchFamily))).flat();
  await writeFile(MANIFEST, `${JSON.stringify(faces, null, 2)}\n`);
  console.log(`${faces.length} font files for ${FAMILIES.length} families`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
