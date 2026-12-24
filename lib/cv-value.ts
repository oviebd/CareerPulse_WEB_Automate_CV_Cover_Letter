import type { CVData } from '@/src/types/cv.types';

/** Reading and changing any value in the CV data by its path, e.g. "skills.0.items.2.rating". */

export function valueAt(cv: CVData, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        typeof node === 'object' && node !== null && Object.prototype.hasOwnProperty.call(node, key)
          ? (node as Record<string, unknown>)[key]
          : undefined,
      cv
    );
}

/** A copy of `cv` with `value` at `path`. Missing objects and list items on the way are made. */
export function setValueAt(cv: CVData, path: string, value: unknown): CVData {
  const keys = path.split('.');
  const write = (node: unknown, depth: number): unknown => {
    if (depth === keys.length) return value;
    const key = keys[depth];
    if (/^\d+$/.test(key)) {
      const list = Array.isArray(node) ? [...node] : [];
      list[Number(key)] = write(list[Number(key)], depth + 1);
      return list;
    }
    const record = (node ?? {}) as Record<string, unknown>;
    return { ...record, [key]: write(record[key], depth + 1) };
  };
  return write(cv, 0) as CVData;
}
