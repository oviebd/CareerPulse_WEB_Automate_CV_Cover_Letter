/**
 * Everything that moves on the CV page: the frames around what is pointed at and
 * selected, the handle to drag a section, and sections gliding to a new place.
 * None of it is part of the CV; it lies on top, in an element of its own.
 */

export interface SectionTools {
  label: string;
  up: boolean;
  down: boolean;
}

export interface SectionHandlers {
  /** Null for sections that have a fixed place. */
  toolsFor: (section: string) => SectionTools | null;
  onMove: (section: string, step: -1 | 1) => void;
  onPlace: (section: string, target: string, after: boolean) => void;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where everything was on the page that is about to be replaced. */
export interface PageSnapshot {
  template: string;
  places: Map<string, { page: number; left: number; top: number }>;
  frame: Box | null;
}

export interface PageMotion {
  /** Frames what the mouse is over. */
  point: (el: Element | null) => void;
  /** Frames what is selected; `pulse` draws attention to it. */
  select: (el: Element | null, pulse?: boolean) => void;
  /** Shows the handle of a section. */
  hold: (section: HTMLElement | null) => void;
  /** Puts the frames back in place after the text changed. */
  refresh: () => void;
  owns: (el: Element) => boolean;
  snapshot: () => PageSnapshot;
  /** Starts from where things were. False when the pages have nothing in common. */
  prepare: (before: PageSnapshot) => boolean;
  /** Runs `then`, which may measure the page, and lets everything glide to its place. */
  play: (then: () => void) => void;
  detach: () => void;
}

const EASE = 'cubic-bezier(.22, .9, .3, 1)';
const PAD = 4;
/** How close to the edge of the screen a dragged section starts scrolling, in pixels. */
const EDGE = 70;

export const MOTION_STYLES = `
  .cv-ui, .cv-ui * { box-sizing: border-box; margin: 0; padding: 0; font: 600 11px/1 system-ui, sans-serif; letter-spacing: 0; text-transform: none; }
  .cv-ui { position: absolute; top: 0; left: 0; width: 0; height: 0; z-index: 20; }
  .cv-ui-frame { position: absolute; top: 0; left: 0; border-radius: 6px; opacity: 0; pointer-events: none;
    transition: transform .2s ${EASE}, width .2s ${EASE}, height .2s ${EASE}, opacity .16s; }
  .cv-ui-frame[data-shown] { opacity: 1; }
  .cv-ui-hover { border: 1.5px solid rgba(37, 99, 235, .38); background: rgba(37, 99, 235, .05); }
  .cv-ui-on { border: 2px solid #2563eb; background: rgba(37, 99, 235, .06); box-shadow: 0 0 0 4px rgba(37, 99, 235, .14); }
  .cv-ui-on[data-pulse] { animation: cv-ui-pulse .9s ${EASE}; }
  @keyframes cv-ui-pulse { from { box-shadow: 0 0 0 0 rgba(37, 99, 235, .55); } to { box-shadow: 0 0 0 16px rgba(37, 99, 235, 0); } }
  .cv-ui-tools { position: absolute; top: 0; left: 0; display: flex; align-items: center; padding: 2px; border-radius: 9px;
    background: #0f172a; color: #fff; opacity: 0; pointer-events: none; box-shadow: 0 4px 14px rgba(15, 23, 42, .28);
    transition: transform .2s ${EASE}, opacity .16s; }
  .cv-ui-tools[data-shown] { opacity: .94; pointer-events: auto; }
  .cv-ui-tools button { display: grid; place-items: center; width: 26px; height: 24px; border: 0; border-radius: 7px; background: none; color: inherit;
    cursor: pointer; transition: background-color .14s, transform .14s; }
  .cv-ui-tools button:hover { background: rgba(255, 255, 255, .2); }
  .cv-ui-tools button:active { transform: scale(.88); }
  .cv-ui-tools button:disabled { opacity: .35; cursor: default; background: none; }
  .cv-ui-tools svg { width: 14px; height: 14px; }
  .cv-ui-tools .cv-ui-grip { display: flex; gap: 5px; width: auto; padding: 0 8px 0 5px; white-space: nowrap; cursor: grab; touch-action: none; }
  .cv-ui-line { position: absolute; top: 0; left: 0; height: 4px; border-radius: 2px; background: #2563eb; opacity: 0; pointer-events: none;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, .2); transition: transform .16s ${EASE}, width .16s ${EASE}, opacity .14s; }
  .cv-ui-line[data-shown] { opacity: 1; }
  .cv-ui-ghost { position: absolute; top: 0; left: 0; padding: 9px 13px; border-radius: 9px; background: #2563eb; color: #fff; white-space: nowrap;
    pointer-events: none; box-shadow: 0 10px 26px rgba(15, 23, 42, .32); animation: cv-ui-lift .18s ${EASE}; }
  @keyframes cv-ui-lift { from { opacity: 0; scale: .8; } }
  .cv-ui-dragging, .cv-ui-dragging * { cursor: grabbing !important; user-select: none !important; }
  [data-sec] { transition: opacity .18s; }
  .cv-ui-lifted { opacity: .3; }
  @media (pointer: coarse) { .cv-ui-tools button { width: 38px; height: 36px; } .cv-ui-tools .cv-ui-grip { padding: 0 11px 0 9px; } }
  @media (prefers-reduced-motion: reduce) { .cv-ui, .cv-ui *, [data-sec] { transition: none !important; animation: none !important; } }
`;

const icon = (path: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const GRIP = icon('<path d="M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01" stroke-width="3.4"/>');
const UP = icon('<path d="M12 19V5M6 11l6-6 6 6"/>');
const DOWN = icon('<path d="M12 5v14M6 13l6 6 6-6"/>');

/** What is on its way to a new place right now. */
const gliding = new WeakSet<Element>();

/** How far something still is from the place it is gliding to. */
function distanceLeft(el: Element): [number, number] {
  let x = 0;
  let y = 0;
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (!gliding.has(node)) continue;
    const { m41, m42 } = new DOMMatrix(getComputedStyle(node).transform);
    x += m41;
    y += m42;
  }
  return [x, y];
}

/**
 * Every page holds the whole CV, shifted; only the part inside its own page can be seen.
 * For something that is gliding, this is the place it will end up.
 */
export function visibleRects(el: Element): DOMRect[] {
  const page = el.closest('.doc-page')?.getBoundingClientRect();
  const [dx, dy] = distanceLeft(el);
  const rects = Array.from(el.getClientRects(), (r) =>
    dx || dy ? new DOMRect(r.x - dx, r.y - dy, r.width, r.height) : r
  );
  return rects.filter(
    (r) =>
      r.height > 0 && (!page || (r.left >= page.left - 1 && r.left < page.right && r.top < page.bottom))
  );
}

function boxOf(el: Element): Box | null {
  const rects = visibleRects(el);
  if (!rects.length) return null;
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  return {
    left,
    top,
    width: Math.max(...rects.map((r) => r.right)) - left,
    height: Math.max(...rects.map((r) => r.bottom)) - top,
  };
}

export function attachPageMotion(
  iframe: HTMLIFrameElement,
  getHandlers: () => SectionHandlers
): PageMotion {
  const doc = iframe.contentDocument!;
  const win = iframe.contentWindow!;
  const calm = win.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const add = (className: string, tag = 'div') => {
    const el = doc.createElement(tag);
    el.className = className;
    ui.append(el);
    return el;
  };
  const ui = doc.createElement('div');
  ui.className = 'cv-ui';
  // The same can be done with the buttons in the sidebar, which screen readers do read.
  ui.setAttribute('aria-hidden', 'true');
  const hoverFrame = add('cv-ui-frame cv-ui-hover');
  const onFrame = add('cv-ui-frame cv-ui-on');
  const line = add('cv-ui-line');
  const tools = add('cv-ui-tools');
  tools.innerHTML = `<button type="button" tabindex="-1" class="cv-ui-grip" title="Drag to move">${GRIP}<span></span></button>
    <button type="button" tabindex="-1" data-step="-1" title="Move up">${UP}</button>
    <button type="button" tabindex="-1" data-step="1" title="Move down">${DOWN}</button>`;
  const grip = tools.querySelector<HTMLElement>('.cv-ui-grip')!;
  doc.body.append(ui);

  let pointed: Element | null = null;
  let selected: Element | null = null;
  let held: HTMLElement | null = null;
  let frameBox: Box | null = null;
  let stopDrag: (() => void) | null = null;

  /** Moves something, or lets it appear in its place when it wasn't there. */
  const put = (el: HTMLElement, box: Box | null, move: (box: Box) => void) => {
    if (!box) {
      el.removeAttribute('data-shown');
      return;
    }
    if (!el.hasAttribute('data-shown')) {
      el.style.transition = 'none';
      move(box);
      void el.offsetWidth;
      el.style.transition = '';
      el.setAttribute('data-shown', '');
    }
    move(box);
  };

  const frame = (el: HTMLElement, box: Box | null) =>
    put(el, box, (b) => {
      el.style.transform = `translate(${b.left - PAD}px, ${b.top - PAD}px)`;
      el.style.width = `${b.width + 2 * PAD}px`;
      el.style.height = `${b.height + 2 * PAD}px`;
    });

  const alive = <T extends Element>(el: T | null) => (el?.isConnected ? el : null);

  const refresh = () => {
    pointed = alive(pointed);
    selected = alive(selected);
    held = alive(held);
    frame(hoverFrame, pointed && pointed !== selected ? boxOf(pointed) : null);
    frameBox = selected && boxOf(selected);
    frame(onFrame, frameBox);
    placeTools();
  };

  function placeTools() {
    const info = held && !stopDrag ? getHandlers().toolsFor(held.dataset.sec!) : null;
    const box = info && held && boxOf(held);
    if (info && box) {
      tools.querySelector('span')!.textContent = info.label;
      tools.querySelector<HTMLButtonElement>('[data-step="-1"]')!.disabled = !info.up;
      tools.querySelector<HTMLButtonElement>('[data-step="1"]')!.disabled = !info.down;
    }
    put(tools, box || null, (b) => {
      const { offsetWidth: w, offsetHeight: h } = tools;
      tools.style.transform = `translate(${Math.max(2, b.left + b.width - w)}px, ${Math.max(2, b.top - h + 4)}px)`;
    });
  }

  // ── Dragging a section ────────────────────────────────────────────────────

  const visibleSections = () =>
    Array.from(doc.querySelectorAll<HTMLElement>('[data-sec]')).flatMap((el) => {
      const box = boxOf(el);
      return box ? [{ el, key: el.dataset.sec!, box }] : [];
    });

  const startDrag = (e: PointerEvent) => {
    const section = held?.dataset.sec;
    const info = section ? getHandlers().toolsFor(section) : null;
    if (!section || !info || e.button !== 0) return;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    const own = visibleSections().filter((s) => s.key === section);
    const targets = visibleSections().filter((s) => s.key !== section && getHandlers().toolsFor(s.key));
    const scroller = iframe.closest<HTMLElement>('.pe-desk');
    let ghost: HTMLElement | null = null;
    let drop: { key: string; after: boolean } | null = null;
    let timer = 0;
    let speed = 0;
    let y = e.clientY;
    let x = e.clientX;

    const aim = () => {
      const near = (b: Box) => x >= b.left - 24 && x <= b.left + b.width + 24;
      const column = targets.filter((t) => near(t.box));
      const distance = (b: Box) => Math.max(b.top - y, y - (b.top + b.height), 0);
      const best = [...(column.length ? column : targets)].sort((a, b) => distance(a.box) - distance(b.box))[0];
      drop = best ? { key: best.key, after: y > best.box.top + best.box.height / 2 } : null;
      put(line, best?.box ?? null, (b) => {
        line.style.width = `${b.width}px`;
        line.style.transform = `translate(${b.left}px, ${(drop!.after ? b.top + b.height + 5 : b.top - 7)}px)`;
      });
    };

    const scroll = () => {
      if (!scroller || !speed) return;
      const before = scroller.scrollTop;
      scroller.scrollTop += speed;
      // The pointer stays where it is on the screen, so it moves along the page.
      y += (scroller.scrollTop - before) / scale();
      follow();
    };
    const scale = () => iframe.getBoundingClientRect().height / iframe.clientHeight || 1;

    const follow = () => {
      if (ghost) ghost.style.transform = `translate(${x + 12}px, ${y + 10}px)`;
      aim();
    };

    const move = (ev: PointerEvent) => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return;
        ghost = add('cv-ui-ghost');
        ghost.textContent = info.label;
        own.forEach((s) => s.el.classList.add('cv-ui-lifted'));
        doc.documentElement.classList.add('cv-ui-dragging');
        tools.removeAttribute('data-shown');
        frame(hoverFrame, null);
        frame(onFrame, null);
        timer = win.setInterval(scroll, 16);
      }
      x = ev.clientX;
      y = ev.clientY;
      if (scroller) {
        const view = scroller.getBoundingClientRect();
        const at = iframe.getBoundingClientRect().top + y * scale();
        const over = at < view.top + EDGE ? at - view.top - EDGE : Math.max(0, at - view.bottom + EDGE);
        speed = Math.max(-16, Math.min(16, over / 4));
      }
      follow();
    };

    const stop = () => {
      win.clearInterval(timer);
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', finish);
      grip.removeEventListener('pointercancel', stop);
      ghost?.remove();
      own.forEach((s) => s.el.classList.remove('cv-ui-lifted'));
      doc.documentElement.classList.remove('cv-ui-dragging');
      line.removeAttribute('data-shown');
      stopDrag = null;
      refresh();
    };
    const finish = () => {
      const target = ghost && drop;
      stop();
      if (target) getHandlers().onPlace(section, target.key, target.after);
    };

    stopDrag = stop;
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', finish);
    grip.addEventListener('pointercancel', stop);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !stopDrag) return;
    e.stopPropagation();
    stopDrag();
  };

  tools.addEventListener('mousedown', (e) => e.preventDefault()); // keeps the cursor in the text
  grip.addEventListener('pointerdown', startDrag);
  tools.addEventListener('click', (e) => {
    const step = (e.target as Element).closest<HTMLElement>('[data-step]')?.dataset.step;
    if (step && held) getHandlers().onMove(held.dataset.sec!, Number(step) as -1 | 1);
  });
  doc.addEventListener('keydown', onKeyDown, true);

  // Fonts that arrive late, and the phone layout when the phone is turned.
  const size = new ResizeObserver(refresh);
  size.observe(doc.body);

  // ── From one page to the next ─────────────────────────────────────────────

  const template = () => doc.querySelector('.cv-page')?.className.replace(/\s*doc-page\s*/, '') ?? '';

  /** Sections, contact details and photo with a name that stays the same on the next page. */
  const landmarks = () => {
    const pages = Array.from(doc.querySelectorAll('.doc-page'));
    const seen = new Map<string, number>();
    return Array.from(doc.querySelectorAll<HTMLElement>('[data-sec], [data-contact], .cv-photo')).flatMap(
      (el) => {
        const box = boxOf(el);
        if (!box) return [];
        const name = el.dataset.sec ? `s:${el.dataset.sec}` : `c:${el.dataset.contact ?? 'photo'}`;
        const n = (seen.get(name) ?? 0) + 1;
        seen.set(name, n);
        return [{ el, name: `${name}:${n}`, page: pages.indexOf(el.closest('.doc-page')!), box }];
      }
    );
  };

  let start: (() => Animation[]) | null = null;
  let waiting: Animation[] = [];

  return {
    point: (el) => {
      if (el === pointed || stopDrag) return;
      pointed = el;
      frame(hoverFrame, el && el !== selected ? boxOf(el) : null);
    },
    select: (el, pulse) => {
      selected = el;
      refresh();
      onFrame.removeAttribute('data-pulse');
      if (!pulse || !el) return;
      void onFrame.offsetWidth; // restart the animation
      onFrame.setAttribute('data-pulse', '');
    },
    hold: (section) => {
      if (section === held || stopDrag) return;
      held = section;
      placeTools();
    },
    refresh,
    owns: (el) => ui.contains(el),
    snapshot: () => ({
      template: template(),
      places: new Map(landmarks().map(({ name, page, box }) => [name, { page, left: box.left, top: box.top }])),
      frame: frameBox,
    }),
    prepare: (before) => {
      if (before.template !== template()) return false;
      if (calm) return true;
      const { frame: from } = before;
      if (from) frame(onFrame, from);
      const moves = landmarks().flatMap(({ el, name, page, box }) => {
        const was = before.places.get(name);
        const arrives = !was || was.page !== page;
        const [dx, dy] = arrives ? [0, 10] : [was.left - box.left, was.top - box.top];
        if (!arrives && Math.abs(dx) < 2 && Math.abs(dy) < 2) return [];
        // Only what moved by itself: a detail inside a moving section goes along with it.
        const inline = win.getComputedStyle(el).display === 'inline';
        return inline ? [] : [{ el, dx, dy, arrives }];
      });
      start = () =>
        moves.map(({ el, dx, dy, arrives }) =>
          el.animate(
            [
              { transform: `translate(${dx}px, ${dy}px)`, ...(arrives ? { opacity: 0 } : {}) },
              { transform: 'none', ...(arrives ? { opacity: 1 } : {}) },
            ],
            { duration: arrives ? 260 : 380, easing: EASE, fill: 'backwards' }
          )
        );
      waiting = start();
      waiting.forEach((a) => a.pause());
      return true;
    },
    play: (then) => {
      waiting.forEach((a) => a.cancel());
      waiting = [];
      then();
      const glides = start?.() ?? [];
      start = null;
      glides.forEach((glide) => {
        const { target } = glide.effect as KeyframeEffect;
        gliding.add(target!);
        glide.onfinish = glide.oncancel = () => gliding.delete(target!);
      });
      if (glides.length) void Promise.allSettled(glides.map((g) => g.finished)).then(refresh);
    },
    detach: () => {
      stopDrag?.();
      size.disconnect();
    },
  };
}
