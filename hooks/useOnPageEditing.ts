'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CVData } from '@/types';
import type { CVFormTab } from '@/components/cv/CVFormFields';
import { pageTextIsCurrent, writeCvText } from '@/lib/cv-on-page-edit';
import {
  addDetail,
  addEntry,
  addListItem,
  addSkill,
  addSkillGroup,
  appendBullet,
  dropBlankDraft,
  insertBullet,
  itemPathOf,
  pathAfterRemoval,
  removeItem,
  splitPastedBullets,
  type AddableSection,
  type AddedEntry,
  type EntryDetail,
} from '@/lib/cv-new-entry';
import { pruneTextFormats, withMarks } from '@/lib/cv-text-format';
import { isCvSectionVisible } from '@/lib/cv-section-visibility';
import { isBulletPath, type PageSelection } from '@/lib/cv-page-tools';
import { labelKeyOf } from '@/lib/cv-labels';
import { addLink, linkLabelKey, removeLink, settleWording } from '@/lib/cv-links';
import {
  canMoveSection,
  contactDetails,
  moveSection,
  placeSection,
  resolvePageLayout,
} from '@/lib/cv-page-layout';
import { setValueAt, valueAt } from '@/lib/cv-value';
import { normalizeTemplateId } from '@/src/utils/cvDefaults';
import { SECTION_BY_ID } from '@/components/cv/premium/section-items';
import type {
  Caret,
  OnPageEditHandlers,
  OnPageEditLayer,
  PageTextLook,
} from '@/components/cv/on-page/on-page-edit-layer';

const NO_LOOK: PageTextLook = {
  bold: false,
  italic: false,
  underline: false,
  link: '',
  font: '',
  size: 0,
  color: '',
};

/** A page that has loaded, as given by PageFrame. */
export interface LoadedPage {
  layer: OnPageEditLayer;
  /** Scrolls a place on the page into view. */
  reveal: (rect: DOMRect) => void;
}

export type OnPageEditing = ReturnType<typeof useOnPageEditing>;

/**
 * Editing a CV on the page itself. Typing, styles and bullets change the page and
 * the CV data together, and the page only reloads afterwards: a reload in the
 * middle would throw away the cursor. Everything else changes the CV data first;
 * the page then reloads right away and the cursor goes where it belongs.
 */
export function useOnPageEditing({
  cvData,
  templateId,
  onChange,
  onTab,
}: {
  cvData: CVData | null;
  templateId: string | null | undefined;
  onChange: (next: CVData) => void;
  /** The section someone is working in. */
  onTab: (tab: CVFormTab) => void;
}) {
  const [selection, setSelection] = useState<PageSelection | null>(null);
  const [look, setLook] = useState<PageTextLook>(NO_LOOK);
  /** Entry that was just added; its blank fields show what to type (see cv-new-entry.ts). */
  const [draft, setDraft] = useState<string | undefined>();
  /** Changes when the page has to reload although the CV data stayed the same. */
  const [revision, setRevision] = useState(0);
  /** Changes with every page that loads. */
  const [loads, setLoads] = useState(0);

  const dataRef = useRef(cvData);
  const selectionRef = useRef<PageSelection | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const pageRef = useRef<LoadedPage | null>(null);
  const editingRef = useRef(false);
  const boxOpenRef = useRef(false);
  const reloadDueRef = useRef(false);
  /** The text on the page was changed by hand, so even an unchanged document has to load again. */
  const touchedRef = useRef(false);
  const quickRef = useRef(false);
  const goalRef = useRef<{ path: string; caret: Caret } | null>(null);
  const callbacks = useRef({ onChange, onTab });
  callbacks.current = { onChange, onTab };
  const templateRef = useRef(normalizeTemplateId(templateId ?? ''));
  templateRef.current = normalizeTemplateId(templateId ?? '');
  /** What the page shows for labels nobody has changed yet. */
  const usualRef = useRef(new Map<string, string>());

  const isBusy = useCallback(() => editingRef.current || boxOpenRef.current, []);

  const commit = useCallback((next: CVData) => {
    if (next === dataRef.current) return;
    dataRef.current = next;
    callbacks.current.onChange(next);
  }, []);

  const show = useCallback((next: PageSelection | null) => {
    selectionRef.current = next;
    setSelection(next);
    if (next) callbacks.current.onTab(next.tab);
  }, []);

  const reloadIfDue = useCallback(() => {
    if (!reloadDueRef.current || isBusy()) return;
    reloadDueRef.current = false;
    quickRef.current = true;
    setRevision((r) => r + 1);
  }, [isBusy]);

  /** Replaces the page straight away, for changes it can't show by itself. */
  const reload = useCallback(
    (next: CVData | null, goal: { path: string; caret?: Caret } | null = null) => {
      goalRef.current = goal && { path: goal.path, caret: goal.caret ?? 'end' };
      editingRef.current = false;
      reloadDueRef.current = false;
      touchedRef.current = true;
      quickRef.current = true;
      pageRef.current?.layer.freeze();
      if (next) commit(next);
      setRevision((r) => r + 1);
    },
    [commit]
  );

  /** Any change that is not typing: layout, order, dates, contact details. The cursor stays. */
  const update = useCallback(
    (change: (cv: CVData) => CVData) => {
      const cv = dataRef.current;
      if (!cv) return;
      const next = change(cv);
      if (next !== cv) reload(next, editingRef.current ? pageRef.current?.layer.caretAt() : null);
    },
    [reload]
  );

  const start = useCallback(
    (added: AddedEntry, asDraft = added.path) => {
      setDraft(asDraft);
      draftRef.current = asDraft;
      reload(added.cv, { path: added.path });
    },
    [reload]
  );

  // Changes made elsewhere (undo, the form) while someone types on the page.
  useEffect(() => {
    if (cvData === dataRef.current) return;
    const same = JSON.stringify(cvData) === JSON.stringify(dataRef.current);
    dataRef.current = cvData;
    if (same) return;
    const sel = selectionRef.current;
    if (editingRef.current && sel && 'path' in sel && sel.path) reload(null, { path: sel.path });
    else touchedRef.current = true;
  }, [cvData, reload]);

  const handlers = useMemo<OnPageEditHandlers>(() => {
    const inDraft = (path: string) =>
      draftRef.current !== undefined &&
      (path === draftRef.current || path.startsWith(`${draftRef.current}.`));

    return {
      canEdit: (path, shown) => {
        const cv = dataRef.current;
        if (!cv || !pageTextIsCurrent(cv, path, shown)) return false;
        const label = labelKeyOf(path);
        if (label && cv.labels?.[label] === undefined) usualRef.current.set(path, shown);
        return true;
      },
      onLeft: (path, link) => {
        const cv = dataRef.current;
        if (!cv) return;
        const next = settleWording(cv, path, link, usualRef.current.get(path));
        if (next === cv) return;
        reloadDueRef.current = true;
        touchedRef.current = true;
        commit(pruneTextFormats(next));
      },
      onSplitBullets: (list, nth) => {
        const cv = dataRef.current;
        if (!cv) return;
        const split = splitPastedBullets(cv, list, nth);
        reload(split.cv, { path: split.path });
      },
      sectionTools: (section) => {
        const cv = dataRef.current;
        const item = SECTION_BY_ID.get(section as CVFormTab);
        if (!cv || !item) return null;
        const id = templateRef.current;
        const { main, side, canChangeColumns } = resolvePageLayout(cv, id);
        if (!main.includes(section) && !(canChangeColumns && side.includes(section))) return null;
        return {
          label: item.label,
          up: canMoveSection(cv, id, section, -1),
          down: canMoveSection(cv, id, section, 1),
        };
      },
      onMoveSection: (section, step) => update((cv) => moveSection(cv, templateRef.current, section, step)),
      onPlaceSection: (section, target, after) =>
        update((cv) => placeSection(cv, templateRef.current, section, target, after)),
      onText: (path, text, marks) => {
        const cv = dataRef.current;
        if (!cv) return;
        const next = withMarks(writeCvText(cv, path, text), path, text, marks);
        if (next === cv) return;
        reloadDueRef.current = true;
        touchedRef.current = true;
        commit(next);
        if (!editingRef.current) reloadIfDue();
      },
      onEditing: (editing) => {
        editingRef.current = editing;
        if (!editing) reloadIfDue();
      },
      onLook: setLook,
      onSelect: (next) => {
        const before = draftRef.current;
        const path = next && 'path' in next ? next.path : undefined;
        if (before === undefined || (path !== undefined && inDraft(path))) {
          show(next);
          return;
        }
        // Someone moved on from an entry they had just added.
        const cv = dataRef.current!;
        const cleaned = dropBlankDraft(cv, before);
        setDraft(undefined);
        draftRef.current = undefined;
        reloadDueRef.current = true;
        if (cleaned === cv) {
          show(next);
          reloadIfDue();
          return;
        }
        const removed = itemPathOf(before) ?? before;
        const moved = path === undefined ? undefined : pathAfterRemoval(path, removed);
        show(next && moved ? ({ ...next, path: moved } as PageSelection) : next);
        reload(cleaned, next?.kind === 'text' && moved ? { path: moved } : null);
      },
      onBulletAdded: (afterPath, { text, marks }) => {
        const cv = dataRef.current;
        if (!cv) return;
        const added = insertBullet(cv, afterPath, text);
        reloadDueRef.current = true;
        touchedRef.current = true;
        commit(marks.length ? withMarks(added.cv, added.path, text, marks) : added.cv);
      },
      onBulletRemoved: (path) => {
        const cv = dataRef.current;
        if (!cv) return;
        reloadDueRef.current = true;
        touchedRef.current = true;
        commit(pruneTextFormats(removeItem(cv, path)));
        if (!editingRef.current) reloadIfDue();
      },
      onAddAfter: (path) => {
        const cv = dataRef.current;
        if (!cv) return;
        const keys = path.split('.');
        if (/^(technologies|coursework|honors|authors)$/.test(keys[2])) start(addListItem(cv, path));
        else if (keys[0] === 'skills') start(addSkill(cv, Number(keys[1]), Number(keys[3])));
        else start(addEntry(cv, keys[0] as AddableSection, Number(keys[1])));
      },
      onRemoveEmpty: (path) => removeAt(itemPathOf(path) ?? path),
      keepsBlank: inDraft,
      onOutOfSight: (path, caret) => {
        // A blank bullet is not on the page after a reload unless it counts as new.
        if (isBulletPath(path) && caret === 0) {
          setDraft(path);
          draftRef.current = path;
        }
        reload(null, { path, caret });
      },
    };

    /** Takes an item out and puts the cursor in the one before it. */
    function removeAt(path: string) {
      const cv = dataRef.current;
      if (!cv) return;
      const dot = path.lastIndexOf('.');
      const index = Number(path.slice(dot + 1));
      const suffix = /^(skills\.\d+\.items|languages)$/.test(path.slice(0, dot)) ? '.name' : '';
      setDraft(undefined);
      draftRef.current = undefined;
      reload(
        pruneTextFormats(removeItem(cv, path)),
        index > 0 ? { path: `${path.slice(0, dot)}.${index - 1}${suffix}` } : null
      );
    }
  }, [commit, reload, reloadIfDue, show, start, update]);

  const actions = useMemo(
    () => ({
      /** Selects something from outside the page. False when it isn't on the page. */
      select: (next: PageSelection | null): boolean => {
        const rect = pageRef.current?.layer.select(next, true);
        handlers.onSelect(next);
        if (rect) pageRef.current?.reveal(rect);
        return Boolean(rect);
      },
      update,
      /** The next change (undo, template, colour) should show at once. */
      soon: () => {
        quickRef.current = true;
      },
      /** Adds a bullet below the selected one, or at the end of the entry. */
      addBullet: (owner: string) => {
        const cv = dataRef.current;
        if (!cv) return;
        const sel = selectionRef.current;
        const current = sel?.kind === 'text' && isBulletPath(sel.path) ? sel.path : null;
        if (current && pageRef.current?.layer.addBullet(current)) return;
        const added = appendBullet(cv, owner);
        const last = Number(added.path.slice(added.path.lastIndexOf('.') + 1)) - 1;
        const isNew = added.cv !== cv;
        if (isNew && last >= 0 && pageRef.current?.layer.addBullet(`${owner}.bullets.${last}`)) return;
        start(added);
      },
      /** Makes the points of an entry a list with bullets or with numbers; adds the first one. */
      setList: (owner: string, numbered: boolean) => {
        const cv = dataRef.current;
        if (!cv) return;
        const bullets = valueAt(cv, `${owner}.bullets`) as string[] | undefined;
        const change = (v: CVData) => setValueAt(v, `${owner}.numbered`, numbered || undefined);
        if (bullets?.some((b) => b.trim())) update(change);
        else start(appendBullet(change(cv), owner));
      },
      addGroup: () => {
        const cv = dataRef.current;
        if (cv) start(addSkillGroup(cv));
      },
      /** Adds something an entry doesn't have yet: a text to type, a date or a link. */
      addDetail: (owner: string, detail: EntryDetail) => {
        const cv = dataRef.current;
        const tab = selectionRef.current?.tab ?? 'header';
        if (!cv) return;
        if (detail.kind === 'text') start(addDetail(cv, owner, detail.key));
        else if (detail.kind === 'link') handlers.onSelect({ kind: 'newLink', tab, path: owner });
        else handlers.onSelect({ kind: 'dates', tab, path: `${owner}.${detail.key}` });
      },
      addLink: (owner: string, link: { url: string; text: string }) => {
        const cv = dataRef.current;
        const tab = selectionRef.current?.tab ?? 'header';
        if (!cv) return;
        const { cv: next, at } = addLink(cv, owner, link);
        const path = `labels.${linkLabelKey(next, at)}`;
        const key = at.startsWith('personal.links.other.')
          ? `other.${(valueAt(next, `${at}.id`) as string) ?? ''}`
          : at.replace('personal.links.', '');
        const isContact = owner === 'personal' && contactDetails(next).some((c) => c.key === key);
        show(isContact ? { kind: 'contact', tab, key, path, link: at } : { kind: 'text', tab, path, link: at });
        reload(next);
      },
      removeLink: (at: string) => {
        show(null);
        update((cv) => pruneTextFormats(removeLink(cv, at)));
      },
      add: (section: AddableSection) => {
        const saved = dataRef.current;
        if (!saved) return;
        const key = section === 'references' ? 'referrals' : section;
        const cv = isCvSectionVisible(key, saved.sectionVisibility)
          ? saved
          : { ...saved, sectionVisibility: { ...saved.sectionVisibility, [key]: true } };
        const sel = selectionRef.current;
        const at = sel && 'path' in sel ? sel.path?.split('.') : undefined;
        if (section === 'skills') {
          const inItem = at?.[0] === 'skills' && at[2] === 'items';
          start(
            inItem
              ? addSkill(cv, Number(at[1]), Number(at[3]))
              : addEntry(cv, 'skills', at?.[0] === 'skills' ? Number(at[1]) : undefined)
          );
          return;
        }
        const added = addEntry(cv, section, at?.[0] === section ? Number(at[1]) : undefined);
        const first = FIRST_FIELD[section];
        start({ cv: added.cv, path: first ? `${added.path}.${first}` : added.path }, added.path);
      },
      remove: (path: string) => {
        const cv = dataRef.current;
        if (!cv) return;
        if (isBulletPath(path) && pageRef.current?.layer.removeBullet(path)) return;
        setDraft(undefined);
        draftRef.current = undefined;
        show(null);
        reload(pruneTextFormats(removeItem(cv, path)));
      },
      /** Replaces a text, for example with one written by AI. */
      replaceText: (path: string, text: string) =>
        update((cv) => pruneTextFormats(writeCvText(cv, path, text))),
      /** A box over the page is open: the page stays as it is until it closes. */
      holdOpen: (open: boolean) => {
        boxOpenRef.current = open;
        if (!open) reloadIfDue();
      },
      layer: () => pageRef.current?.layer ?? null,
    }),
    [handlers, reload, reloadIfDue, show, start, update]
  );

  /** Called by PageFrame when a new page is on screen, or with null when it goes away. */
  const onPage = useCallback(
    (page: LoadedPage | null) => {
      pageRef.current = page;
      if (!page) return;
      setLoads((n) => n + 1);
      const goal = goalRef.current;
      goalRef.current = null;
      const rect = goal && page.layer.focus(goal.path, goal.caret);
      if (rect) {
        page.reveal(rect);
        return;
      }
      const sel = selectionRef.current;
      const mayBeMissing = ['section', 'photo', 'dates', 'newLink'];
      if (sel && !page.layer.select(sel) && !mayBeMissing.includes(sel.kind)) show(null);
    },
    [show]
  );

  const preview = useMemo(
    () => ({
      /** True while someone is working on the page: skip the reload, it happens afterwards. */
      hold: () => {
        if (isBusy()) reloadDueRef.current = true;
        return isBusy();
      },
      /** A page that finished loading while someone started typing: true when it must not be shown. */
      drop: () => {
        if (!isBusy()) return false;
        reloadDueRef.current = true;
        touchedRef.current = true;
        return true;
      },
      /** Milliseconds to wait before reloading; short after a click, longer while typing in the form. */
      takeDelay: (usual: number) => {
        const quick = quickRef.current;
        quickRef.current = false;
        return quick ? 0 : usual;
      },
      /** True once after the page was changed by hand. */
      takeTouched: () => {
        const touched = touchedRef.current;
        touchedRef.current = false;
        return touched;
      },
      /** No new page came: let people go on with the one they have. */
      failed: () => pageRef.current?.layer.unfreeze(),
    }),
    [isBusy]
  );

  return { selection, look, draft, revision, loads, handlers, actions, onPage, preview, isBusy };
}

/** Where the cursor goes in a new entry. The first hint of each list in cv-new-entry.ts. */
const FIRST_FIELD: Partial<Record<AddableSection, string>> = {
  experience: 'role',
  education: 'institution',
  projects: 'name',
  publications: 'title',
  research: 'title',
  certifications: 'name',
  awards: 'title',
  volunteer: 'organization',
  languages: 'name',
  references: 'name',
  custom: 'title',
};
