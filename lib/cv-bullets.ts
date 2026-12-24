import type { CVData } from '@/src/types/cv.types';

/**
 * Bullet signs people paste along with their text. `-`, `*`, `o` and similar
 * only count when a space follows, so "-5% churn" and "*nix" stay as typed.
 */
const LEADING_SIGN =
  /^(?:[•●◦▪▫■□‣⁃∙○◆◇➢➤►✓✔\uf0a7\uf0b7\uf0d8]\ufe0f?\s*|[-–—*·]\s+|o\t\s*)+/u;

/** Text pasted into one bullet, as separate clean bullets: one per line. */
export function splitBulletText(text: string): string[] {
  return text
    .split(/\r\n|[\r\n\u2028\u2029]/)
    .map((line) => line.trim().replace(LEADING_SIGN, '').trim())
    .filter(Boolean);
}

export function cleanBullets(bullets: string[] | undefined): string[] {
  return (bullets ?? []).flatMap((b) => splitBulletText(String(b ?? '')));
}

/** Applied right before rendering (PDF, preview, Word); the saved text is untouched. */
export function withCleanBullets(cv: CVData): CVData {
  return {
    ...cv,
    experience: (cv.experience ?? []).map((e) => ({ ...e, bullets: cleanBullets(e.bullets) })),
    projects: (cv.projects ?? []).map((p) => ({ ...p, bullets: cleanBullets(p.bullets) })),
    custom: (cv.custom ?? []).map((c) => ({
      ...c,
      items: (c.items ?? []).map((it) => ({ ...it, bullets: cleanBullets(it.bullets) })),
    })),
  };
}
