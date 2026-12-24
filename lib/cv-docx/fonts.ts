const FONT_MAP: Record<string, string> = {
  Inter: 'Calibri',
  'DM Sans': 'Calibri',
  'Source Serif 4': 'Georgia',
  Georgia: 'Georgia',
  Roboto: 'Calibri',
  'Roboto Condensed': 'Calibri',
  Lato: 'Calibri',
  Poppins: 'Calibri',
  'Nunito Sans': 'Calibri',
  'Space Grotesk': 'Calibri',
  'ui-monospace': 'Courier New',
  monospace: 'Courier New',
};

/** A font every computer has, for the CV's own font. */
export function mapFont(name: string | undefined): string {
  const raw = (name ?? 'Inter').trim() || 'Inter';
  return FONT_MAP[raw] ?? 'Calibri';
}

/** The same for a font someone picked for part of the text. */
export function mapTextFont(name: string): string {
  if (name === 'Lora' || name === 'Gelasio') return 'Georgia';
  if (name === 'JetBrains Mono') return 'Courier New';
  return mapFont(name);
}
