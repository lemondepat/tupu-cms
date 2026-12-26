import { draft, dusk, safeDesign, sameDesign, type Design, type Stock } from './citrus-model';
export type Template = Omit<Design, 'stock'>;
export type Shelf = { current: Design; versions: Design[]; template?: Template };
export const shelfKey = 'tupu.learn.citrus.shelf.v1';
export const asTemplate = ({ stock, ...data }: Design): Template => data;
export function loadShelf(data: string | null): Shelf {
  if (data)
    try {
      const s = JSON.parse(data);
      if (s?.current && Array.isArray(s.versions)) {
        return {
          current: safeDesign(s.current),
          versions: s.versions.slice(0, 6).map((d: Design) => safeDesign(d)),
          template: s.template ? asTemplate(safeDesign(s.template)) : undefined,
        };
      }
    } catch {}
  return { current: draft(), versions: [draft(), dusk()] };
}
export function keep(list: Design[], plan: Design) {
  return [plan, ...list.filter((x) => !sameDesign(x, plan))].slice(0, 6);
}
export function restore(shelf: Shelf, next: Design): Shelf {
  // Keep both sides of the change. Previewing a version has no side effects.
  if (sameDesign(shelf.current, next)) return shelf;
  return { ...shelf, versions: keep(keep(shelf.versions, shelf.current), next), current: next };
}
export function applyTemplate(shelf: Shelf, stock: Stock): Shelf {
  return shelf.template ? restore(shelf, { ...shelf.template, stock }) : shelf;
}
