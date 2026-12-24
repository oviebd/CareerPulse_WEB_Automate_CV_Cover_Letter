'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';

/** Rows marked with `data-glide` move smoothly to their new place when their order changes. */
export function useGlide(ref: RefObject<HTMLElement>, order: string): void {
  const places = useRef(new Map<string, number>());
  const lastOrder = useRef(order);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const moved = lastOrder.current !== order;
    lastOrder.current = order;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = new Map<string, number>();
    root.querySelectorAll<HTMLElement>('[data-glide]').forEach((el) => {
      const top = el.offsetTop;
      next.set(el.dataset.glide!, top);
      const before = places.current.get(el.dataset.glide!);
      if (!moved || calm || before === undefined || before === top) return;
      el.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], {
        duration: 320,
        easing: 'cubic-bezier(.22, .9, .3, 1)',
      });
    });
    places.current = next;
  });
}
