import {
  AlignmentType,
  BorderStyle,
  ExternalHyperlink,
  Paragraph,
  ShadingType,
  TabStopType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { shortAddress as linkDisplayUrl } from '@/lib/cv-links';
import { styledSegments } from '@/lib/cv-text-format';
import { mapTextFont } from './fonts';
import type { DocxBlock, DocxTheme } from './types';

type InlineRun = TextRun | ExternalHyperlink;

/** Space above and below headings, entries and bullets, as chosen under "Layout & style". */
function space(theme: DocxTheme, twips: number): number {
  return Math.round(twips * theme.spacing);
}

/** A clickable hyperlink run with short display text instead of the full URL. */
export function hyperlinkRun(
  theme: DocxTheme,
  url: string,
  opts?: { size?: number; color?: string; displayText?: string }
): ExternalHyperlink {
  const href = url.includes('//') ? url : `https://${url}`;
  return new ExternalHyperlink({
    link: href,
    children: [
      ...run(theme, opts?.displayText ?? linkDisplayUrl(url), {
        size: opts?.size,
        color: opts?.color ?? theme.linkColor,
        inLink: true,
      }),
    ],
  });
}

export function twipPct(pct: number, total = 9360): number {
  return Math.round((total * pct) / 100);
}

/** Text as Word runs: one, or more when parts of it are bold, linked and so on. */
export function run(
  theme: DocxTheme,
  text: string,
  opts?: {
    bold?: boolean;
    italics?: boolean;
    size?: number;
    color?: string;
    font?: string;
    allCaps?: boolean;
    upperCase?: boolean;
    /** Already part of a link: Word can't put one in another. */
    inLink?: boolean;
  }
): InlineRun[] {
  const segments = styledSegments(text);
  return (segments.length ? segments : [{ text: '', style: {} }]).map(({ text: part, style }) => {
    const textRun = new TextRun({
      text: opts?.upperCase ? part.toUpperCase() : part,
      // Bold inside bold text has to stand out too, as in contrastStyles() in sections.js.
      bold: style.bold ? !opts?.bold : opts?.bold,
      italics: style.italic ? !opts?.italics : opts?.italics,
      underline: style.underline || style.href ? {} : undefined,
      size: style.size ? style.size * 2 : (opts?.size ?? 20),
      color: style.color?.slice(1).toUpperCase() ?? opts?.color ?? theme.bodyColor,
      font: style.font ? mapTextFont(style.font) : (opts?.font ?? theme.bodyFont),
      allCaps: opts?.allCaps,
    });
    return style.href && !opts?.inLink ? new ExternalHyperlink({ link: style.href, children: [textRun] }) : textRun;
  });
}

export function sectionHeading(theme: DocxTheme, title: string): Paragraph {
  const border = theme.minimalDecor
    ? undefined
    : {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 6,
          color: theme.accent,
          space: 2,
        },
      };
  return new Paragraph({
    spacing: { before: space(theme, 240), after: space(theme, 100) },
    border,
    children: [
      ...run(theme, title, {
        bold: true,
        size: 22,
        color: theme.minimalDecor ? theme.bodyColor : theme.accent,
        font: theme.headingFont,
        upperCase: theme.sectionTitleUppercase,
      }),
    ],
  });
}

export function sidebarHeading(theme: DocxTheme, title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 160, after: 60 },
    children: [
      ...run(theme, title, {
        bold: true,
        size: 18,
        color: theme.accent,
        font: theme.headingFont,
        upperCase: true,
      }),
    ],
  });
}

export function entryHeader(
  theme: DocxTheme,
  left: string,
  right: string,
  opts?: { muted?: boolean; inSidebar?: boolean; compact?: boolean }
): Paragraph {
  const inSidebar = opts?.inSidebar || theme.narrow;
  const bodyColor = inSidebar ? theme.sidebarText : theme.bodyColor;
  const mutedColor = inSidebar ? theme.sidebarText : theme.mutedColor;
  return new Paragraph({
    spacing: { before: space(theme, opts?.compact ? 80 : 120), after: 20 },
    tabStops: inSidebar
      ? undefined
      : [{ type: TabStopType.RIGHT, position: 9360 }],
    children: inSidebar
      ? [
          ...run(theme, left, { bold: true, size: 18, color: bodyColor }),
          ...(right
            ? [
                ...run(theme, ` — ${right}`, {
                  size: 16,
                  color: mutedColor,
                }),
              ]
            : []),
        ]
      : [
          ...run(theme, left, { bold: true, size: 22, color: bodyColor }),
          new TextRun({
            text: right ? `\t${right}` : '',
            size: 18,
            color: opts?.muted !== false ? mutedColor : bodyColor,
            font: theme.bodyFont,
          }),
        ],
  });
}

export function subline(
  theme: DocxTheme,
  text: string | InlineRun[],
  color?: string,
  opts?: { inSidebar?: boolean; align?: DocxTheme['contactAlign'] }
): Paragraph {
  const defaultColor = opts?.inSidebar ? theme.sidebarText : theme.mutedColor;
  return new Paragraph({
    alignment: opts?.align && ALIGNMENT[opts.align],
    spacing: { after: opts?.inSidebar ? 40 : 20 },
    children:
      typeof text === 'string'
        ? [
            ...run(theme, text, {
              size: opts?.inSidebar ? 16 : 19,
              color: color ?? defaultColor,
            }),
          ]
        : text,
  });
}

/** Name of the 1, 2, 3 list style, set up in index.ts. */
export const NUMBERED_LIST = 'cv-numbers';

/** `list` is the number of the 1, 2, 3 list it is in; without it, a bullet sign. */
export function bullet(theme: DocxTheme, text: string, list?: number): Paragraph {
  return new Paragraph({
    ...(list === undefined
      ? { bullet: { level: 0 } }
      : { numbering: { reference: NUMBERED_LIST, level: 0, instance: list } }),
    spacing: { after: space(theme, 40) },
    children: [...run(theme, text, { size: 20 })],
  });
}

/** The bullets of a job, project or other entry, each list counting from 1. */
export function bulletList(
  theme: DocxTheme,
  owner: { bullets?: string[]; numbered?: boolean }
): Paragraph[] {
  const list = owner.numbered ? ++theme.lists.count : undefined;
  return (owner.bullets ?? []).map((b) => bullet(theme, b, list));
}

export function bodyParagraph(theme: DocxTheme, text: string): Paragraph {
  return new Paragraph({
    spacing: { after: 80 },
    children: [...run(theme, text, { size: 20 })],
  });
}

export function labeledLine(
  theme: DocxTheme,
  label: string,
  value: string
): Paragraph {
  return new Paragraph({
    spacing: { after: 40 },
    children: [
      ...run(theme, `${label}: `, { bold: true, size: 20 }),
      ...run(theme, value, { size: 20 }),
    ],
  });
}

const ALIGNMENT = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
} as const;

/** A header line: centered unless `align` says otherwise. */
export function centeredLine(
  theme: DocxTheme,
  text: string | InlineRun[],
  opts?: {
    bold?: boolean;
    size?: number;
    color?: string;
    font?: string;
    after?: number;
    align?: DocxTheme['contactAlign'];
  }
): Paragraph {
  return new Paragraph({
    alignment: ALIGNMENT[opts?.align ?? 'center'],
    spacing: { after: opts?.after ?? 20 },
    children:
      typeof text === 'string'
        ? [
            ...run(theme, text, {
              bold: opts?.bold,
              size: opts?.size,
              color: opts?.color,
              font: opts?.font,
            }),
          ]
        : text,
  });
}

const RATING_LABELS = ['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'];

export function skillBarBlock(
  theme: DocxTheme,
  name: string,
  rating: number,
  opts?: { inSidebar?: boolean; showLabel?: boolean; label?: string }
): DocxBlock[] {
  const pct = Math.min(100, Math.max(8, rating * 20));
  const textColor = opts?.inSidebar ? theme.sidebarText : theme.bodyColor;
  const label = opts?.label ?? RATING_LABELS[Math.min(5, Math.max(1, rating))] ?? '';
  const barTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: noBorders(),
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: pct, type: WidthType.PERCENTAGE },
            shading: { fill: theme.accent, type: ShadingType.CLEAR },
            borders: noBorders(),
            children: [
              new Paragraph({
                spacing: { before: 40, after: 40 },
                children: [],
              }),
            ],
          }),
          new TableCell({
            width: { size: 100 - pct, type: WidthType.PERCENTAGE },
            shading: { fill: 'E2E8F0', type: ShadingType.CLEAR },
            borders: noBorders(),
            children: [
              new Paragraph({
                spacing: { before: 40, after: 40 },
                children: [],
              }),
            ],
          }),
        ],
      }),
    ],
  });
  const headerChildren = [
    ...run(theme, name, { size: 18, color: textColor, bold: true }),
  ];
  if (opts?.showLabel && label) {
    headerChildren.push(
      ...run(theme, `  ${label}`, { size: 16, color: theme.mutedColor })
    );
  }
  return [
    new Paragraph({
      spacing: { before: 60, after: 20 },
      children: headerChildren,
    }),
    barTable,
    new Paragraph({ spacing: { after: 60 }, children: [] }),
  ];
}

/** @deprecated Use skillBarBlock for table-based bars. */
export function skillBarParagraph(
  theme: DocxTheme,
  name: string,
  rating: number
): Paragraph {
  const blocks = skillBarBlock(theme, name, rating);
  return blocks[0] as Paragraph;
}

export function skillDotsParagraph(
  theme: DocxTheme,
  name: string,
  rating: number
): Paragraph {
  const r = Math.min(5, Math.max(1, rating));
  const dots = '●'.repeat(r) + '○'.repeat(5 - r);
  return new Paragraph({
    spacing: { after: 40 },
    children: [
      ...run(theme, `${name} `, { size: 18 }),
      ...run(theme, dots, { size: 18, color: theme.accent }),
    ],
  });
}

export function chipParagraph(theme: DocxTheme, text: string): Paragraph {
  return new Paragraph({
    spacing: { after: 40 },
    children: [
      ...run(theme, text, {
        size: 18,
        color: theme.accent,
        font: theme.templateId === 'technical' ? 'Courier New' : theme.bodyFont,
      }),
    ],
  });
}

export function interestsTags(theme: DocxTheme, items: string[]): Paragraph {
  return new Paragraph({
    spacing: { after: 60 },
    children: [
      ...run(theme, items.join('  ·  '), { size: 18, color: theme.mutedColor }),
    ],
  });
}

/** Borderless two-column layout table (sidebar | main). */
export function twoColumnTable(
  theme: DocxTheme,
  sidebarBlocks: DocxBlock[],
  mainBlocks: DocxBlock[],
  opts?: { sidebarFirst?: boolean }
): Table {
  const sidebarFirst = opts?.sidebarFirst !== false;
  const sidebarCell = shadedCell(theme, sidebarBlocks, theme.sidebarBg);
  const mainCell = plainCell(mainBlocks);
  const leftPct = theme.sidebarWidthPct;
  const rightPct = 100 - leftPct;
  const row = new TableRow({
    children: sidebarFirst
      ? [
          new TableCell({
            width: { size: twipPct(leftPct), type: WidthType.DXA },
            borders: noBorders(),
            shading: { fill: theme.sidebarBg, type: ShadingType.CLEAR },
            margins: { top: 120, bottom: 120, left: 120, right: 120 },
            children: sidebarCell,
          }),
          new TableCell({
            width: { size: twipPct(rightPct), type: WidthType.DXA },
            borders: noBorders(),
            margins: { top: 120, bottom: 120, left: 120, right: 120 },
            children: mainCell,
          }),
        ]
      : [
          new TableCell({
            width: { size: twipPct(rightPct), type: WidthType.DXA },
            borders: noBorders(),
            margins: { top: 120, bottom: 120, left: 120, right: 120 },
            children: mainCell,
          }),
          new TableCell({
            width: { size: twipPct(leftPct), type: WidthType.DXA },
            borders: noBorders(),
            shading: { fill: theme.sidebarBg, type: ShadingType.CLEAR },
            margins: { top: 120, bottom: 120, left: 120, right: 120 },
            children: sidebarCell,
          }),
        ],
  });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: noBorders(),
    rows: [row],
  });
}

export function headerBandTable(
  theme: DocxTheme,
  blocks: DocxBlock[]
): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: theme.accent, type: ShadingType.CLEAR },
            borders: noBorders(),
            children: blocks as Paragraph[],
          }),
        ],
      }),
    ],
  });
}

export function europassHeaderBar(theme: DocxTheme, name: string): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: '003399', type: ShadingType.CLEAR },
            borders: noBorders(),
            children: [
              new Paragraph({
                spacing: { before: 120, after: 120 },
                children: [
                  ...run(theme, name, {
                    bold: true,
                    size: 36,
                    color: 'FFFFFF',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

export function competenciesGrid(
  theme: DocxTheme,
  groups: { category: string; items: string[] }[]
): Table {
  const cols = 3;
  const rows: TableRow[] = [];
  for (let i = 0; i < groups.length; i += cols) {
    const slice = groups.slice(i, i + cols);
    rows.push(
      new TableRow({
        children: slice.map(
          (g) =>
            new TableCell({
              borders: noBorders(),
              width: { size: twipPct(100 / cols), type: WidthType.DXA },
              children: [
                new Paragraph({
                  children: [
                    ...run(theme, g.category, { bold: true, size: 18 }),
                  ],
                }),
                new Paragraph({
                  children: [
                    ...run(theme, g.items.join(', '), { size: 18 }),
                  ],
                }),
              ],
            })
        ),
      })
    );
  }
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: noBorders(),
    rows,
  });
}

function noBorders() {
  const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  return {
    top: none,
    bottom: none,
    left: none,
    right: none,
    insideHorizontal: none,
    insideVertical: none,
  };
}

function shadedCell(
  theme: DocxTheme,
  blocks: DocxBlock[],
  fill: string
): (Paragraph | Table)[] {
  return blocks.length
    ? (blocks as (Paragraph | Table)[])
    : [new Paragraph({ children: [...run(theme, ' ', { size: 8 })] })];
}

function plainCell(blocks: DocxBlock[]): (Paragraph | Table)[] {
  return blocks.length
    ? (blocks as (Paragraph | Table)[])
    : [new Paragraph({ children: [] })];
}

export function sidebarCellWrapper(
  theme: DocxTheme,
  blocks: DocxBlock[]
): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: theme.sidebarBg, type: ShadingType.CLEAR },
            borders: noBorders(),
            verticalAlign: VerticalAlign.TOP,
            margins: { top: 120, bottom: 120, left: 120, right: 120 },
            children: blocks as Paragraph[],
          }),
        ],
      }),
    ],
  });
}

export function accentLeftStripeTable(
  theme: DocxTheme,
  blocks: DocxBlock[],
  stripeTwip = 360
): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: stripeTwip, type: WidthType.DXA },
            shading: { fill: theme.accent, type: ShadingType.CLEAR },
            borders: noBorders(),
            children: [new Paragraph({ children: [] })],
          }),
          new TableCell({
            borders: noBorders(),
            margins: { left: 200 },
            children: blocks as Paragraph[],
          }),
        ],
      }),
    ],
  });
}

export function timelineExperienceBlock(
  theme: DocxTheme,
  company: string,
  role: string,
  dates: string,
  bullets: Paragraph[]
): DocxBlock[] {
  const out: DocxBlock[] = [
    new Paragraph({
      spacing: { before: 120, after: 40 },
      border: {
        left: {
          style: BorderStyle.SINGLE,
          size: 24,
          color: theme.accent,
          space: 8,
        },
      },
      indent: { left: 200 },
      children: [
        ...run(theme, company, { bold: true, size: 22 }),
        ...run(theme, `  ·  ${dates}`, { size: 18, color: theme.mutedColor }),
      ],
    }),
  ];
  if (role) out.push(subline(theme, role));
  out.push(...bullets);
  return out;
}
