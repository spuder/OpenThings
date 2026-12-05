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
let pid: string;

beforeEach(() => {
  pid = store.addProject('Proj', null);
  db.insert('headings', { id: `h-${pid}`, project_id: pid, name: 'H', sort: 1 });
  db.insert('tasks', { id: `a-${pid}`, title: 'A', project_id: pid, heading_id: `h-${pid}`, sort: 1, created_at: new Date().toISOString() });
  // Already in the Trash before the project was deleted.
  db.insert('tasks', { id: `b-${pid}`, title: 'B', project_id: pid, sort: 2, created_at: new Date().toISOString(), deleted_at: '2020-01-01T00:00:00Z' });
  db.update('projects', pid, { notes: 'hello' });
  store.load();
  store.go({ kind: 'project', id: pid });
});

test('deleting a project moves it and its to-dos to the Trash, with Undo', () => {
  store.deleteProject(pid);
  expect(store.projects.some((p) => p.id === pid)).toBe(false);
  expect(store.trashedProjects.find((p) => p.id === pid)?.taskCount).toBe(2);
  // Its to-dos are inside the deleted project, not loose in the Trash.
  expect(store.trashed.some((t) => t.project_id === pid)).toBe(false);
  expect(store.view.kind).toBe('inbox');
  expect(store.toast?.undo).toBe(true);

  store.undo();
  expect(store.projects.find((p) => p.id === pid)?.notes).toBe('hello');
  expect(store.view).toEqual({ kind: 'project', id: pid });
  const a = task(`a-${pid}`);
  expect([a.deleted_at, a.project_id, a.heading_id]).toEqual([null, pid, `h-${pid}`]);
  expect(task(`b-${pid}`).deleted_at).toBe('2020-01-01T00:00:00Z');
});

test('a project can be restored from the Trash later', () => {
  store.deleteProject(pid);
  store.restoreProject(pid);
  expect(store.projects.some((p) => p.id === pid)).toBe(true);
  expect(task(`a-${pid}`).deleted_at).toBeNull();
  // The to-do trashed earlier is loose in the Trash again.
  expect(store.trashed.some((t) => t.id === `b-${pid}`)).toBe(true);
});

test('a restored project whose area was deleted comes back without an area', () => {
  const area = db.uuid7();
  db.insert('areas', { id: area, name: 'Work', sort: 1 });
  store.moveProject(pid, area);
  store.deleteProject(pid);
  store.deleteArea(area);
  store.restoreProject(pid);
  expect(store.projects.find((p) => p.id === pid)?.area_id).toBeNull();
});

test('purging a project deletes it, its headings and its trashed to-dos for good', () => {
  store.deleteProject(pid);
  store.purgeProject(pid);
  expect(db.one('SELECT id FROM projects WHERE id = ?', [pid])).toBeUndefined();
  expect(db.one('SELECT id FROM headings WHERE project_id = ?', [pid])).toBeUndefined();
  expect(db.one('SELECT id FROM tasks WHERE project_id = ?', [pid])).toBeUndefined();
});
