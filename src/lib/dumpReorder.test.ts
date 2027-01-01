import { beforeAll, beforeEach, expect, test, vi } from 'vitest';
import type { DumpSection, Task } from './types';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });

let db: typeof import('./db');
let store: typeof import('./store.svelte').store;
let truck: string;
let home: string;

beforeAll(async () => {
  db = await import('./db');
  await db.openDb({ memory: true });
  store = (await import('./store.svelte')).store;
});

const id = (title: string) => db.one<Task>('SELECT * FROM tasks WHERE title = ?', [title])!.id;
const section = (name: string) => db.one<DumpSection>('SELECT * FROM dump_sections WHERE name = ?', [name])!.id;
/** Titles per group, read back from the database as after a reload. */
const lists = () => {
  store.load();
  return store.groups.map((g) => g.items.map((t) => t.title).join(' '));
};

beforeEach(() => {
  for (const t of db.all<Task>('SELECT * FROM tasks')) db.remove('tasks', t.id);
  for (const s of db.all<DumpSection>('SELECT * FROM dump_sections')) db.remove('dump_sections', s.id);
  store.load();
  store.addDumpSection('Truck');
  store.addDumpSection('Home');
  truck = section('Truck');
  home = section('Home');
  db.update('dump_sections', truck, { sort: 1 });
  db.update('dump_sections', home, { sort: 2 });
  const add = (title: string, sort: number, dump_section_id: string | null) =>
    db.insert('tasks', { id: db.uuid7(), title, sort, dump: 1, dump_section_id, created_at: new Date().toISOString() });
  add('a', 1, null);
  add('b', 2, null);
  add('c', 3, null);
  add('x', 1, home);
  add('y', 2, home);
  store.load();
  store.go({ kind: 'dump' });
});

test('reorders the unsectioned items, with undo', () => {
  expect(lists()).toEqual(['a b c', '', 'x y']);
  expect(store.dropInList([id('c')], 'dump-loose', id('a'))).toBe(true);
  expect(lists()).toEqual(['c a b', '', 'x y']);
  store.dropInList([id('c')], 'dump-loose', null);
  expect(lists()).toEqual(['a b c', '', 'x y']);
  store.undo();
  expect(lists()).toEqual(['c a b', '', 'x y']);
});

test('reorders inside a section', () => {
  store.dropInList([id('y')], home, id('x'));
  expect(lists()).toEqual(['a b c', '', 'y x']);
});

test('moves into an empty section, without restarting the 48 hours', () => {
  const before = store.task(id('b'))!.created_at;
  store.dropInList([id('b')], truck, null);
  expect(lists()).toEqual(['a c', 'b', 'x y']);
  expect(store.task(id('b'))).toMatchObject({ dump: 1, dump_section_id: truck, created_at: before });
  store.undo();
  expect(lists()).toEqual(['a b c', '', 'x y']);
});

test('moves between sections at the dropped position', () => {
  store.dropInList([id('a')], truck, null);
  store.dropInList([id('a')], home, id('y'));
  expect(lists()).toEqual(['b c', '', 'x a y']);
});

test('moves back out to the unsectioned items at the dropped position', () => {
  store.dropInList([id('x')], 'dump-loose', id('b'));
  expect(lists()).toEqual(['a x b c', '', 'y']);
  expect(store.task(id('x'))!.dump_section_id).toBeNull();
});

test('records the move in the op log, so it syncs', () => {
  const x = id('x');
  const seen = db.opCount();
  store.dropInList([x], truck, null);
  const ops = db.all<{ row_id: string }>('SELECT * FROM ops ORDER BY seq').slice(seen);
  expect(ops.length).toBeGreaterThan(0);
  expect(ops.every((o) => o.row_id === x)).toBe(true);
});

test('⌥↑ / ⌥↓ reorders too', () => {
  store.reorderMany([id('a')], 1);
  expect(lists()).toEqual(['b a c', '', 'x y']);
});

test('a new item and a to-do moved in from another list go last', () => {
  db.insert('tasks', { id: db.uuid7(), title: 'old', sort: 0, created_at: '2020-01-01T00:00:00Z' });
  store.load();
  store.moveToList([id('old')], 'dump');
  expect(lists()[0]).toBe('a b c old');
});
