/**
 * Time blocking (#99): pure helpers for the calendar. A block starts at a local wall-clock time,
 * `YYYY-MM-DDTHH:MM`, and lasts `minutes`: a 9:00 block stays at 9:00 when you travel. Start and
 * length are separate fields on purpose, so a move on one device and a resize on another merge
 * into a valid block. A block lives within one day.
 *
 * Written from scratch for this project. No browser imports, so the server can reuse it.
 */
import { addDays, parseYmd } from './dates';
import type { Area, ID, Project, Task, TimeBlock } from './types';

export type CalendarRange = 'day' | '3day' | '4day' | 'week';

export const RANGES: { id: CalendarRange; label: string; key: string; days: number }[] = [
  { id: 'day', label: '1 day', key: '1', days: 1 },
  { id: '3day', label: '3 days', key: '3', days: 3 },
  { id: '4day', label: '4 days', key: '4', days: 4 },
  { id: 'week', label: '7 days', key: '7', days: 7 },
];

/** Grid snap, and the shortest block, in minutes. */
export const SNAP_MIN = 15;
export const DAY_MIN = 24 * 60;

export interface Span {
  /** Minutes after midnight; `end` 1440 is midnight. */
  start: number;
  end: number;
}

export function snap(min: number): number {
  return Math.round(min / SNAP_MIN) * SNAP_MIN;
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

const pad = (n: number) => String(n).padStart(2, '0');

/** `day` + minutes after midnight (0–1439) → `YYYY-MM-DDTHH:MM`. */
export function atTime(day: string, min: number): string {
  return `${day}T${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

/** A block as one day and a span on it, whatever was synced: at least one slot, never past midnight. */
export function blockSpan(b: Pick<TimeBlock, 'start_at' | 'minutes'>): { day: string } & Span {
  const [day, hm = '00:00'] = b.start_at.split('T');
  const [h, m] = hm.split(':').map(Number);
  const start = clamp(h * 60 + m, 0, DAY_MIN - SNAP_MIN);
  return { day, start, end: Math.min(DAY_MIN, start + Math.max(SNAP_MIN, b.minutes)) };
}

/** Normalise a span to the grid: snapped, at least one slot long, within the day. */
export function fitSpan(a: number, b: number): Span {
  const start = clamp(snap(Math.min(a, b)), 0, DAY_MIN - SNAP_MIN);
  return { start, end: clamp(snap(Math.max(a, b)), start + SNAP_MIN, DAY_MIN) };
}

/** The slots between two pointer positions, both ends included (with a minute's leeway on the lines). */
export function dragSpan(a: number, b: number): Span {
  const start = Math.floor((Math.min(a, b) + 1) / SNAP_MIN) * SNAP_MIN;
  const end = Math.ceil((Math.max(a, b) - 1) / SNAP_MIN) * SNAP_MIN;
  return fitSpan(start, end);
}

/** Move a span by `delta` minutes, keeping its length and staying within the day. */
export function shiftSpan(s: Span, delta: number): Span {
  const len = s.end - s.start;
  const start = clamp(snap(s.start + delta), 0, DAY_MIN - len);
  return { start, end: start + len };
}

/** "9:00", "13:30"; 1440 shows as "24:00". */
export function clock(min: number): string {
  return `${Math.floor(min / 60)}:${pad(min % 60)}`;
}

export function spanLabel(s: Span): string {
  return `${clock(s.start)} – ${clock(s.end)}`;
}

function rangeLength(range: CalendarRange): number {
  return RANGES.find((r) => r.id === range)!.days;
}

/** The days a range shows, from `anchor`; 7 days starts on the Sunday on or before it. */
export function rangeDays(range: CalendarRange, anchor: string): string[] {
  const first = range === 'week' ? addDays(anchor, -parseYmd(anchor).getDay()) : anchor;
  return Array.from({ length: rangeLength(range) }, (_, i) => addDays(first, i));
}

/** Where Previous / Next goes: by one range. */
export function stepAnchor(range: CalendarRange, anchor: string, dir: -1 | 1): string {
  return addDays(anchor, dir * rangeLength(range));
}

export function blocksOn(blocks: TimeBlock[], day: string): TimeBlock[] {
  return blocks
    .filter((b) => !b.deleted_at && b.start_at.startsWith(day))
    .sort((a, b) => a.start_at.localeCompare(b.start_at) || b.minutes - a.minutes || a.id.localeCompare(b.id));
}

export interface Placed extends Span {
  block: TimeBlock;
  /** Side-by-side lane, and how many lanes its group of overlapping blocks has. */
  lane: number;
  lanes: number;
}

/** Lay out one day's blocks (sorted, see blocksOn): overlapping ones share the width in lanes. */
export function layoutDay(blocks: TimeBlock[]): Placed[] {
  const out: Placed[] = [];
  let group: Placed[] = [];
  let laneEnds: number[] = [];
  const flush = () => {
    for (const p of group) p.lanes = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  for (const block of blocks) {
    const { start, end } = blockSpan(block);
    if (laneEnds.every((e) => e <= start)) flush();
    let lane = laneEnds.findIndex((e) => e <= start);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = end;
    const p = { block, start, end, lane, lanes: 1 };
    group.push(p);
    out.push(p);
  }
  flush();
  return out;
}

// ---------- what a block is for ----------

/** A block is for one thing: a project, an area, a to-do, or just a name. `null` = nothing yet. */
export type Target = { kind: 'project' | 'area' | 'task'; id: ID } | { kind: 'name'; title: string } | null;

type TargetFields = Pick<TimeBlock, 'task_id' | 'project_id' | 'area_id' | 'title'>;

/** The columns for a target. Only the deepest link is stored: a project's area is looked up, so it can't go stale. */
export function targetFields(t: Target): TargetFields {
  return {
    task_id: t?.kind === 'task' ? t.id : null,
    project_id: t?.kind === 'project' ? t.id : null,
    area_id: t?.kind === 'area' ? t.id : null,
    title: t?.kind === 'name' ? t.title.trim() || null : null,
  };
}

/** What a block is for. Edits on two devices can leave more than one column set; the most specific wins. */
export function targetOf(b: TargetFields): Target {
  if (b.task_id) return { kind: 'task', id: b.task_id };
  if (b.project_id) return { kind: 'project', id: b.project_id };
  if (b.area_id) return { kind: 'area', id: b.area_id };
  return b.title ? { kind: 'name', title: b.title } : null;
}

type AreaRef = Pick<Area, 'id' | 'name'>;
type ProjectRef = Pick<Project, 'id' | 'name' | 'area_id'>;
type TaskRef = Pick<Task, 'id' | 'title' | 'project_id' | 'area_id' | 'completed_at'>;

/** Title, what's shown above it (a project's area, a to-do's project or area), and the area whose color it takes. */
export function describeBlock(b: TargetFields, areas: AreaRef[], projects: ProjectRef[], tasks: TaskRef[]): { title: string; crumb: string; areaId: ID | null; done?: boolean } {
  const t = targetOf(b);
  if (!t) return { title: '', crumb: '', areaId: null };
  if (t.kind === 'name') return { title: t.title, crumb: '', areaId: null };
  if (t.kind === 'area') return { title: areas.find((a) => a.id === t.id)?.name ?? '', crumb: '', areaId: t.id };
  if (t.kind === 'task') {
    const task = tasks.find((x) => x.id === t.id);
    const project = projects.find((x) => x.id === task?.project_id);
    const taskArea = areas.find((a) => a.id === (project ? project.area_id : task?.area_id));
    return { title: task?.title ?? '', crumb: project?.name ?? taskArea?.name ?? '', areaId: taskArea?.id ?? null, done: !!task?.completed_at };
  }
  const p = projects.find((x) => x.id === t.id);
  const area = areas.find((a) => a.id === p?.area_id);
  return { title: p?.name ?? '', crumb: area?.name ?? '', areaId: area?.id ?? null };
}

/** Existing list tokens in app.css, so blocks add no new colors. Areas take them in sidebar order. */
const TOKENS = ['--inbox', '--anytime', '--habits', '--matrix', '--logbook', '--week', '--dump', '--evening', '--someday'];

/** A block's color: its area's; gray without one. */
export function areaColor(areaId: ID | null, areas: Pick<Area, 'id'>[]): string {
  const i = areas.findIndex((a) => a.id === areaId);
  return `var(${i < 0 ? '--text-3' : TOKENS[i % TOKENS.length]})`;
}

// ---------- autocomplete ----------

export interface Option {
  kind: 'project' | 'area' | 'task';
  id: ID;
  name: string;
  /** What it's in: a project's area, a to-do's project or area. */
  hint?: string;
}

/** Everything a block can be linked to: open projects, areas, then open to-dos (not Brain Dump items, which expire). */
export function targetOptions(areas: AreaRef[], projects: (ProjectRef & Pick<Project, 'completed_at'>)[], tasks: (TaskRef & Pick<Task, 'dump'>)[]): Option[] {
  const areaName = new Map(areas.map((a) => [a.id, a.name]));
  const projectName = new Map(projects.map((p) => [p.id, p.name]));
  return [
    ...projects.filter((p) => !p.completed_at).map((p): Option => ({ kind: 'project', id: p.id, name: p.name, hint: areaName.get(p.area_id ?? '') })),
    ...areas.map((a): Option => ({ kind: 'area', id: a.id, name: a.name })),
    ...tasks.filter((t) => !t.completed_at && !t.dump).map((t): Option => ({ kind: 'task', id: t.id, name: t.title, hint: projectName.get(t.project_id ?? '') ?? areaName.get(t.area_id ?? '') })),
  ];
}

/** Names that start with the query, then names with a word that does, then names that contain it. Case-insensitive. */
export function matchOptions(options: Option[], query: string): Option[] {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  const rank = (name: string) => {
    const n = name.toLowerCase();
    if (n.startsWith(q)) return 0;
    if (n.split(/[\s\-_/]+/).some((w) => w.startsWith(q))) return 1;
    return n.includes(q) ? 2 : -1;
  };
  return options
    .map((o) => ({ o, r: rank(o.name) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r)
    .map((x) => x.o);
}
