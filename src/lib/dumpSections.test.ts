import { beforeAll, beforeEach, expect, test, vi } from 'vitest';
import type { Task } from './types';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });

let db: typeof import('./db');
let store: typeof import('./store.svelte').store;

beforeAll(async () => {
  db = await import('./db');
  await db.openDb({ memory: true });
  store = (await import('./store.svelte')).store;
});

const task = (id: string) => db.one<Task>('SELECT * FROM tasks WHERE id = ?', [id])!;
/** Titles per group, as the Brain Dump shows them after reading the database again. */
const shown = () => {
  store.load();
  return Object.fromEntries(store.groups.map((g) => [g.title ?? '', g.items.map((t) => t.title).join(' ')]));
};
const write = (id: string, section: string | null, sort: number) =>
  db.insert('tasks', { id, title: id, dump: 1, dump_section_id: section, sort, created_at: new Date().toISOString() });

beforeEach(() => {
  for (const table of ['tasks', 'dump_sections'] as const) for (const r of db.all<{ id: string }>(`SELECT id FROM ${table}`)) db.remove(table, r.id);
  db.insert('dump_sections', { id: 'truck', name: 'Truck', sort: 1 });
  db.insert('dump_sections', { id: 'house', name: 'House', sort: 2 });
  write('a', null, 1);
  write('b', null, 2);
  write('c', 'house', 3);
  write('d', 'house', 4);
  store.load();
  store.go({ kind: 'dump' });
});

test('drops an item into an empty section, and Undo puts it back', () => {
  const created = task('a').created_at;
  expect(store.dropInList(['a'], 'truck', null)).toBe(true);
  expect(shown()).toEqual({ '': 'b', Truck: 'a', House: 'c d' });
  // Still a Brain Dump item, on the same 48-hour clock.
  expect(task('a')).toMatchObject({ dump: 1, dump_section_id: 'truck', created_at: created });

  store.undo();
  expect(shown()).toEqual({ '': 'a b', Truck: '', House: 'c d' });
});

test('drops an item at a chosen place in a section that has items', () => {
  store.dropInList(['a'], 'house', 'd');
  expect(shown()).toEqual({ '': 'b', Truck: '', House: 'c a d' });
});

test('moves an item between sections, and back out to unsectioned', () => {
  store.dropInList(['c'], 'truck', null);
  expect(shown()).toEqual({ '': 'a b', Truck: 'c', House: 'd' });
  store.dropInList(['c'], 'dump-loose', 'a');
  expect(shown()).toEqual({ '': 'c a b', Truck: '', House: 'd' });
  expect(task('c').dump_section_id).toBeNull();
});

test('reorders within a section, by drag and by keyboard', () => {
  store.dropInList(['d'], 'house', 'c');
  expect(shown().House).toBe('d c');
  store.reorderMany(['d'], 1);
  expect(shown().House).toBe('c d');
});

test('records the move in the op log, so it syncs', () => {
  const ops = () => db.all<{ row_id: string }>('SELECT * FROM ops').filter((o) => o.row_id === 'a').length;
  const before = ops();
  store.dropInList(['a'], 'truck', null);
  expect(ops()).toBeGreaterThan(before);
});

test('refuses a section that no longer exists', () => {
  expect(store.dropInList(['a'], 'gone', null)).toBe(false);
  expect(task('a').dump_section_id).toBeNull();
});

test('a to-do moved to the Brain Dump goes last', () => {
  db.insert('tasks', { id: 'old', title: 'old', sort: 0, created_at: '2020-01-01T00:00:00Z' });
  store.load();
  store.moveToList(['old'], 'dump');
  expect(shown()['']).toBe('a b old');
});
