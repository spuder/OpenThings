import { test, expect, vi } from 'vitest';
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
test('deleting a project asks once and can be undone', async () => {
  const db = await import('./db');
  await db.openDb({ memory: true });
  const { store } = await import('./store.svelte');
  store.load();
  const pid = store.addProject('Proj', null);
  db.insert('headings', { id: 'h1', project_id: pid, name: 'H', sort: 1 });
  db.insert('tasks', { id: 't1', title: 'A', project_id: pid, heading_id: 'h1', sort: 1, created_at: new Date().toISOString() });
  db.insert('tasks', { id: 't2', title: 'B', project_id: pid, sort: 2, created_at: new Date().toISOString(), deleted_at: '2020-01-01T00:00:00Z' });
  db.update('projects', pid, { notes: 'hello' });
  store.load();
  store.go({ kind: 'project', id: pid });
  store.deleteProject(pid);
  expect(store.projects.find((p) => p.name === 'Proj')).toBeUndefined();
  expect(store.view.kind).toBe('inbox');
  expect(store.toast?.undo).toBe(true);
  store.undo();
  const p = store.projects.find((p) => p.name === 'Proj')!;
  expect(p.notes).toBe('hello');
  expect(store.view).toEqual({ kind: 'project', id: p.id });
  const h = store.headings.find((h) => h.project_id === p.id)!;
  const t1 = db.one<any>('SELECT * FROM tasks WHERE id = ?', ['t1']);
  expect([t1.deleted_at, t1.project_id, t1.heading_id]).toEqual([null, p.id, h.id]);
  const t2 = db.one<any>('SELECT * FROM tasks WHERE id = ?', ['t2']);
  expect(t2.deleted_at).toBe('2020-01-01T00:00:00Z'); // already trashed before: stays in Trash
});
