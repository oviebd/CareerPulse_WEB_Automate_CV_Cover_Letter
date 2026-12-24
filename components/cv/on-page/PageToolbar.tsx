'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  ArrowRight,
  Baseline,
  Bold,
  CalendarDays,
  ChevronDown,
  EyeOff,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Plus,
  RemoveFormatting,
  Sparkles,
  Trash2,
  Underline,
  type LucideIcon,
} from 'lucide-react';
import type { CVData } from '@/types';
import type { TemplateId } from '@/src/types/cv.types';
import type { OnPageEditing } from '@/hooks/useOnPageEditing';
import type { TextStyle } from '@/lib/cv-text-format';
import { usePresence } from '@/hooks/usePresence';
import { toolsFor } from '@/lib/cv-page-tools';
import {
  moveContact,
  resolvePageLayout,
  setContactHidden,
  setPageLayout,
  shownContacts,
  type ContactAlign,
} from '@/lib/cv-page-layout';
import { SECTION_BY_ID } from '@/components/cv/premium/section-items';
import { LinkBox } from '@/components/cv/on-page/LinkBox';
import {
  ColorMenu,
  DetailMenu,
  FontMenu,
  nextSize,
  SizeMenu,
} from '@/components/cv/on-page/ToolMenus';

type Menu = 'link' | 'font' | 'size' | 'color' | 'detail';
const MENU_WIDTH: Record<Menu, number> = { link: 420, font: 230, size: 170, color: 330, detail: 230 };

/** Keeps the cursor in the text on the page while a button is pressed. */
const keepCursor = (e: { preventDefault: () => void }) => e.preventDefault();

function Tool({
  icon: Icon,
  label,
  text,
  compact,
  pressed,
  expanded,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  /** Shown next to the icon; without it the label is a tooltip. */
  text?: string;
  /** On narrower screens only the icon is shown. */
  compact?: boolean;
  pressed?: boolean;
  expanded?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="pe-tool"
      data-compact={compact || undefined}
      aria-label={text === label && !compact ? undefined : label}
      title={text && !compact ? undefined : label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      disabled={disabled}
      onMouseDown={keepCursor}
      onClick={onClick}
    >
      <Icon aria-hidden />
      {text ? <span>{text}</span> : null}
    </button>
  );
}

/** A tool that opens a menu below it. */
function MenuTool({
  menu,
  label,
  open,
  onToggle,
  children,
}: {
  menu: Menu;
  label: string;
  open: boolean;
  onToggle: (menu: Menu) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="pe-tool"
      data-menu={menu}
      aria-label={label}
      title={label}
      aria-haspopup="true"
      aria-expanded={open}
      onMouseDown={keepCursor}
      onClick={() => onToggle(menu)}
    >
      {children}
    </button>
  );
}

const Group = ({ children }: { children: ReactNode }) => <div className="pe-group">{children}</div>;

const ALIGNMENTS: [ContactAlign, string, LucideIcon][] = [
  ['left', 'Contact details on the left', AlignLeft],
  ['center', 'Contact details in the middle', AlignCenter],
  ['right', 'Contact details on the right', AlignRight],
];

export function PageToolbar({
  cv,
  templateId,
  accent,
  page,
  onRewrite,
  photo,
}: {
  cv: CVData;
  templateId: TemplateId;
  accent: string;
  page: OnPageEditing;
  onRewrite: (path: string) => void;
  photo: { busy: boolean; onChoose: () => void; onRemove: () => void };
}) {
  const { selection, look, actions } = page;
  const tools = toolsFor(cv, selection, templateId);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ name: Menu; left: number } | null>(null);
  const shownMenu = usePresence(menu);

  // On a phone the tools scroll sideways: start again for something else.
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    barRef.current?.scrollTo({ left: 0 });
  }, [tools.label]);

  const closeMenu = useCallback(() => {
    setMenu(null);
    actions.holdOpen(false);
  }, [actions]);
  const toggleMenu = (name: Menu) => {
    if (menu?.name === name) {
      closeMenu();
      return;
    }
    const wrap = wrapRef.current!.getBoundingClientRect();
    const button = wrapRef.current!.querySelector(`[data-menu="${name}"]`)!.getBoundingClientRect();
    // The page stays as it is while a menu is open, or the selected words would be lost.
    actions.holdOpen(true);
    setMenu({
      name,
      left: Math.max(12, Math.min(button.left - wrap.left, wrap.width - MENU_WIDTH[name] - 12)),
    });
  };

  const isOpen = menu !== null;
  useEffect(() => {
    if (!isOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.pe-ctx-wrap .pe-box, [data-menu]')) closeMenu();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pe:press', closeMenu); // a click on the page, which is its own window
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pe:press', closeMenu);
    };
  }, [isOpen, closeMenu]);

  const selected = selection ? JSON.stringify(selection) : '';
  const selectedBefore = useRef(selected);
  useEffect(() => {
    if (selectedBefore.current !== selected && isOpen) closeMenu();
    selectedBefore.current = selected;
  }, [selected, isOpen, closeMenu]);

  const setStyle = (change: TextStyle) => actions.layer()?.setStyle(change);
  const menuTool = (name: Menu, label: string, children: ReactNode) => (
    <MenuTool menu={name} label={label} open={menu?.name === name} onToggle={toggleMenu}>
      {children}
    </MenuTool>
  );
  const renderMenu = (name: Menu) => {
    switch (name) {
      case 'font':
        return (
          <FontMenu
            font={look.font}
            faces={actions.layer()?.fontFaces() ?? ''}
            onPick={(font) => {
              setStyle({ font });
              closeMenu();
            }}
          />
        );
      case 'size':
        return (
          <SizeMenu
            size={look.size}
            onPick={(size) => {
              setStyle({ size });
              closeMenu();
            }}
          />
        );
      case 'color':
        return <ColorMenu color={look.color} accent={accent} onPick={(color) => setStyle({ color })} />;
      default:
        return (
          <DetailMenu
            items={tools.details?.items ?? []}
            onPick={(detail) => {
              closeMenu();
              if (tools.details) actions.addDetail(tools.details.owner, detail);
            }}
          />
        );
    }
  };

  if (!selection) return null;

  const contacts = shownContacts(cv);
  const contactAt =
    selection.kind === 'contact' ? contacts.findIndex((c) => c.key === selection.key) : -1;

  return (
    <div ref={wrapRef} className="pe-ctx-wrap">
      <div ref={barRef} className="pe-ctx" role="toolbar" aria-label="Editing tools">
        <span key={tools.label} className="pe-label" role="status">
          {selection.kind === 'section' ? SECTION_BY_ID.get(selection.tab)?.label : tools.label}
        </span>

        {tools.canStyle ? (
          <>
            <Group>
              {menuTool(
                'font',
                'Font',
                <>
                  <span className="pe-font-name">{look.font || 'Font'}</span>
                  <ChevronDown className="pe-chevron" aria-hidden />
                </>
              )}
              <Tool
                icon={Minus}
                label="Smaller text"
                onClick={() => setStyle({ size: nextSize(look.size, -1) })}
              />
              {menuTool('size', 'Text size', <span className="pe-size">{look.size || '–'}</span>)}
              <Tool
                icon={Plus}
                label="Larger text"
                onClick={() => setStyle({ size: nextSize(look.size, 1) })}
              />
              {menuTool(
                'color',
                'Text colour',
                <span className="pe-color-icon">
                  <Baseline aria-hidden />
                  <span style={{ background: look.color || 'currentColor' }} />
                </span>
              )}
            </Group>
            <Group>
              <Tool
                icon={Bold}
                label="Bold"
                pressed={look.bold}
                onClick={() => actions.layer()?.toggle('bold')}
              />
              <Tool
                icon={Italic}
                label="Italic"
                pressed={look.italic}
                onClick={() => actions.layer()?.toggle('italic')}
              />
              <Tool
                icon={Underline}
                label="Underline"
                pressed={look.underline}
                onClick={() => actions.layer()?.toggle('underline')}
              />
              {tools.canLink ? menuTool('link', 'Link', <Link2 aria-hidden />) : null}
              <Tool
                icon={RemoveFormatting}
                label="Clear formatting"
                onClick={() => actions.layer()?.clearStyles()}
              />
            </Group>
          </>
        ) : null}

        {tools.list ? (
          <Group>
            <Tool
              icon={List}
              label="Bullet list"
              pressed={tools.list.filled && !tools.list.numbered}
              onClick={() => actions.setList(tools.list!.owner, false)}
            />
            <Tool
              icon={ListOrdered}
              label="Numbered list"
              pressed={tools.list.filled && tools.list.numbered}
              onClick={() => actions.setList(tools.list!.owner, true)}
            />
            <Tool
              icon={Plus}
              label="Add a point"
              text="Point"
              compact
              onClick={() => actions.addBullet(tools.list!.owner)}
            />
          </Group>
        ) : null}

        {tools.add || tools.details || tools.remove || tools.addDates ? (
          <Group>
            {tools.details
              ? menuTool(
                  'detail',
                  'Add a detail',
                  <>
                    <Plus aria-hidden />
                    <span>Detail</span>
                    <ChevronDown className="pe-chevron" aria-hidden />
                  </>
                )
              : null}
            {tools.addDates ? (
              <Tool
                icon={CalendarDays}
                label="Add dates"
                text="Dates"
                onClick={() =>
                  actions.select({ kind: 'dates', tab: selection.tab, path: tools.addDates! })
                }
              />
            ) : null}
            {tools.add ? (
              <Tool
                icon={Plus}
                label={`Add: ${tools.add.label}`}
                text={tools.add.label}
                onClick={() => actions.add(tools.add!.section)}
              />
            ) : null}
            {tools.addGroup ? (
              <Tool icon={Plus} label="Add a skill group" text="Group" onClick={actions.addGroup} />
            ) : null}
            {tools.remove ? (
              <Tool
                icon={Trash2}
                label={tools.remove.label}
                text={tools.remove.label}
                compact
                onClick={() => actions.remove(tools.remove!.path)}
              />
            ) : null}
          </Group>
        ) : null}

        {tools.canRewrite && selection.kind === 'text' ? (
          <Group>
            <Tool
              icon={Sparkles}
              label="Rewrite with AI"
              text="Rewrite with AI"
              compact
              onClick={() => onRewrite(selection.path)}
            />
          </Group>
        ) : null}

        {selection.kind === 'contact' ? (
          <>
            <Group>
              {ALIGNMENTS.map(([align, label, icon]) => (
                <Tool
                  key={align}
                  icon={icon}
                  label={label}
                  pressed={resolvePageLayout(cv, templateId).contactAlign === align}
                  onClick={() => actions.update((c) => setPageLayout(c, { contactAlign: align }))}
                />
              ))}
            </Group>
            <Group>
              <Tool
                icon={ArrowLeft}
                label="Move earlier"
                disabled={contactAt <= 0}
                onClick={() => actions.update((c) => moveContact(c, selection.key, -1))}
              />
              <Tool
                icon={ArrowRight}
                label="Move later"
                disabled={contactAt < 0 || contactAt >= contacts.length - 1}
                onClick={() => actions.update((c) => moveContact(c, selection.key, 1))}
              />
              <Tool
                icon={EyeOff}
                label="Hide from the CV"
                text="Hide"
                onClick={() => {
                  actions.update((c) => setContactHidden(c, selection.key, true));
                  actions.select(null);
                }}
              />
            </Group>
          </>
        ) : null}

        {selection.kind === 'photo' ? (
          <Group>
            <Tool
              icon={photo.busy ? Loader2 : ImagePlus}
              label="Choose a photo"
              text={photo.busy ? 'Uploading…' : 'Choose a photo'}
              disabled={photo.busy}
              onClick={photo.onChoose}
            />
            {cv.personal.photo ? (
              <Tool icon={Trash2} label="Remove photo" text="Remove" onClick={photo.onRemove} />
            ) : null}
          </Group>
        ) : null}
      </div>

      {shownMenu.value?.name === 'link' ? (
        <LinkBox
          link={look.link}
          left={shownMenu.value.left}
          closing={shownMenu.closing}
          onApply={(href) => {
            setStyle({ href });
            closeMenu();
          }}
          onClose={closeMenu}
        />
      ) : shownMenu.value ? (
        <div
          key={shownMenu.value.name}
          className="pe-box pe-pop"
          data-closing={shownMenu.closing || undefined}
          style={{ left: shownMenu.value.left, width: MENU_WIDTH[shownMenu.value.name] }}
        >
          {renderMenu(shownMenu.value.name)}
        </div>
      ) : null}
    </div>
  );
}
