import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as TB from './timeblocks';
import type { TimeBlock } from './types';

const block = (f: Partial<TimeBlock>): TimeBlock => ({
  id: 'b', start_at: '2027-01-02T09:00', minutes: 60, tz: null, task_id: null, project_id: null, area_id: null, title: null,
  rrule: null, series_id: null, series_date: null, created_at: '', deleted_at: null, ...f,
});

describe('spans', () => {
  it('snaps to 15 minutes, keeps a slot, and stays in the day', () => {
    expect(TB.fitSpan(547, 604)).toEqual({ start: 540, end: 600 });
    expect(TB.fitSpan(600, 600)).toEqual({ start: 600, end: 615 });
    expect(TB.fitSpan(1439, 1500)).toEqual({ start: 1425, end: 1440 });
  });
  it('a drag covers the slots it touches, in either direction', () => {
    expect(TB.dragSpan(545, 590)).toEqual({ start: 540, end: 600 });
    expect(TB.dragSpan(590, 545)).toEqual({ start: 540, end: 600 });
  });
  it('moving keeps the length at the edges of the day', () => {
    expect(TB.shiftSpan({ start: 60, end: 180 }, -200)).toEqual({ start: 0, end: 120 });
    expect(TB.shiftSpan({ start: 1300, end: 1420 }, 200)).toEqual({ start: 1320, end: 1440 });
  });
  it('a move and a resize merged from two devices never run past midnight', () => {
    expect(TB.blockSpan(block({ start_at: '2027-01-02T23:00', minutes: 240 }))).toEqual({ day: '2027-01-02', start: 1380, end: 1440 });
    expect(TB.blockSpan(block({ minutes: 0 })).end).toBe(555);
  });
  it('a week starts on Sunday, across a year and a DST change', () => {
    expect(TB.rangeDays('week', '2027-01-01')[0]).toBe('2026-12-27');
    expect(TB.rangeDays('week', '2027-03-17')).toHaveLength(7);
    expect(TB.stepAnchor('week', '2027-03-10', 1)).toBe('2027-03-17');
  });
  it('3 and 4 days start on the day picked and step by their length', () => {
    expect(TB.rangeDays('3day', '2026-12-31')).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
    expect(TB.rangeDays('4day', '2026-12-31')).toHaveLength(4);
    expect(TB.stepAnchor('4day', '2026-12-31', -1)).toBe('2026-12-27');
  });
});

it('overlapping blocks share lanes; touching ones do not', () => {
  const day = [block({ id: 'a' }), block({ id: 'b', start_at: '2027-01-02T09:30' }), block({ id: 'c', start_at: '2027-01-02T10:30' })];
  expect(TB.layoutDay(day).map((p) => [p.block.id, p.lane, p.lanes])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 0, 1]]);
});

describe('what a block is for', () => {
  const areas = [{ id: 'a1', name: 'Vehicles' }];
  const projects = [
    { id: 'p1', name: 'Truck maintenance', area_id: 'a1', completed_at: null },
    { id: 'p2', name: 'Tax return', area_id: null, completed_at: null },
    { id: 'p3', name: 'Old truck', area_id: null, completed_at: '2026-01-01' },
  ];
  const task = (id: string, title: string, f = {}) => ({ id, title, project_id: null, area_id: null, completed_at: null, dump: 0, ...f });
  const tasks = [task('t1', 'Change oil', { project_id: 'p1' }), task('t2', 'Oil the hinges', { completed_at: '2026-01-01' }), task('t3', 'oil idea', { dump: 1 })];
  it('a to-do shows its project, and takes its area’s color', () => {
    const f = TB.targetFields({ kind: 'task', id: 't1' });
    expect(TB.describeBlock(f, areas, projects, tasks)).toEqual({ title: 'Change oil', crumb: 'Truck maintenance', areaId: 'a1', done: false });
  });
  it('suggests open to-dos, not completed or Brain Dump ones', () => {
    expect(TB.matchOptions(TB.targetOptions(areas, projects, tasks), 'oil').map((x) => x.id)).toEqual(['t1']);
  });
  it('stores one link and looks up the area', () => {
    const f = TB.targetFields({ kind: 'project', id: 'p1' });
    expect(f).toEqual({ task_id: null, project_id: 'p1', area_id: null, title: null });
    expect(TB.describeBlock(f, areas, projects, tasks)).toEqual({ title: 'Truck maintenance', crumb: 'Vehicles', areaId: 'a1' });
  });
  it('project wins when two devices set different targets', () => {
    expect(TB.targetOf({ task_id: null, project_id: 'p1', area_id: 'a1', title: 'x' })).toEqual({ kind: 'project', id: 'p1' });
  });
  it('matches the start of a name, then of a word; skips completed projects', () => {
    const o = TB.targetOptions(areas, projects, tasks);
    expect(TB.matchOptions(o, 'VEH').map((x) => x.id)).toEqual(['a1']);
    expect(TB.matchOptions(o, 't').map((x) => x.id)).toEqual(['p1', 'p2']);
    expect(TB.matchOptions(o, 'main').map((x) => x.id)).toEqual(['p1']);
  });
});

describe('store', () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  let db: typeof import('./db');
  let store: typeof import('./store.svelte').store;
  let area: string;
  let project: string;
  const row = (id: string) => db.one<TimeBlock>('SELECT * FROM time_blocks WHERE id = ?', [id])!;

  beforeAll(async () => {
    db = await import('./db');
    await db.openDb({ memory: true });
    store = (await import('./store.svelte')).store;
  });
  beforeEach(() => {
    area = store.addArea('Vehicles');
    project = store.addProject('Truck', area);
  });

  it('adds, moves and deletes, each one undo step', () => {
    const id = store.addBlock('2027-01-02', 540, 660, { kind: 'project', id: project });
    store.setBlockSpan(id, '2027-01-03', 600, 660);
    expect([row(id).start_at, row(id).minutes]).toEqual(['2027-01-03T10:00', 60]);
    store.undo();
    expect([row(id).start_at, row(id).minutes]).toEqual(['2027-01-02T09:00', 120]);
    store.deleteBlock(id);
    expect(store.block(id)).toBeUndefined();
    store.undo();
    expect(store.block(id)).toBeDefined();
    store.undo();
    expect(store.block(id)).toBeUndefined();
  });

  it('follows its project to another area', () => {
    const id = store.addBlock('2027-01-02', 540, 600, { kind: 'project', id: project });
    const other = store.addArea('Home');
    store.moveProject(project, other);
    expect(store.describeBlock(store.block(id)!).crumb).toBe('Home');
  });

  it('keeps the name of a deleted project or area', () => {
    const p = store.addBlock('2027-01-02', 540, 600, { kind: 'project', id: project });
    const a = store.addBlock('2027-01-02', 600, 660, { kind: 'area', id: area });
    store.deleteProject(project);
    expect(store.describeBlock(store.block(p)!).title).toBe('Truck');
    store.purgeProject(project);
    store.deleteArea(area);
    expect(row(p)).toMatchObject({ project_id: null, title: 'Truck' });
    expect(row(a)).toMatchObject({ area_id: null, title: 'Vehicles' });
  });

  it('keeps the name of a deleted to-do', () => {
    const tid = db.uuid7();
    db.insert('tasks', { id: tid, title: 'Change oil', sort: 1, created_at: new Date().toISOString() });
    store.load();
    const id = store.addBlock('2027-01-02', 540, 600, { kind: 'task', id: tid });
    store.deleteTask(tid);
    expect(store.describeBlock(store.block(id)!).title).toBe('Change oil');
    store.purgeTask(tid);
    expect(row(id)).toMatchObject({ task_id: null, title: 'Change oil' });
  });

  it('a resize only syncs the length, so it merges with a move elsewhere', () => {
    const id = store.addBlock('2027-01-02', 540, 600, { kind: 'name', title: 'Taxes' });
    store.resizeBlock(id, 30);
    const ops = db.pendingOps().filter((o) => o.row_id === id);
    expect(ops.map((o) => o.kind)).toEqual(['insert', 'update']);
    expect(ops[1].payload).toEqual({ minutes: 90 });
  });
});
