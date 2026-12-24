import { describe, expect, it } from 'vitest';
import { cleanBullets, splitBulletText } from '@/lib/cv-bullets';

describe('cv-bullets', () => {
  it('drops pasted bullet signs', () => {
    expect(cleanBullets(['• Managed a team', '●\tBuilt it', '- Led', '– Ran', '* Won', '\uf0b7 Word', '• • Twice', '✔️ Done']))
      .toEqual(['Managed a team', 'Built it', 'Led', 'Ran', 'Won', 'Word', 'Twice', 'Done']);
  });

  it('keeps text that only starts like a bullet', () => {
    const typed = ['-5% churn', '*nix servers', 'o2 migration', '–', '·NET', '3. Ranked third'];
    expect(cleanBullets(typed)).toEqual(typed);
  });

  it('turns each pasted line into its own bullet', () => {
    expect(splitBulletText('• One\r\n• Two\n\n  • Three ')).toEqual(['One', 'Two', 'Three']);
    expect(cleanBullets(['a\nb', '', '  '])).toEqual(['a', 'b']);
  });
});
