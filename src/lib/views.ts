/** Pure view filters over task rows, so they can be unit tested. */
import type { Area, DumpSection, Project, Task } from './types';
import { addDays, parseYmd, relLabel, ymd } from './dates';

export const DUMP_TTL_MS = 48 * 60 * 60 * 1000;

/** Open tasks, plus tasks completed this session so they stay visible (checked) until you leave the view. */
function visible(t: Task, keep: Set<string>): boolean {
  return t.completed_at === null || keep.has(t.id);
}

const bySort = (a: Task, b: Task) => a.sort - b.sort;

/** Name comparison for `+Project`: case, hyphens, underscores and spacing don't matter. */
export function normName(s: string): string {
  return s.toLowerCase().replace(/[-_\s]+/g, ' ').trim();
}

/**
 * The project or area a quick-add `+Name` refers to, or null if none does. Names needn't be unique,
 * so ties go to the list you're in (`current`, a project or area id), then to an open project over
 * a completed one, and only then to the first by sort. Exact names beat prefixes; projects beat areas.
 */
export function matchContainer(
  projects: Project[],
  areas: Area[],
  name: string,
  current: string | null = null,
): { project_id: string | null; area_id: string | null } | null {
  const n = normName(name);
  if (!n) return null;
  const rank = <T extends { id: string; completed_at?: string | null }>(xs: T[]) =>
    [...xs].sort((a, b) => Number(b.id === current) - Number(a.id === current) || Number(!!a.completed_at) - Number(!!b.completed_at));
  const find = <T extends { id: string; name: string; completed_at?: string | null }>(xs: T[]) => {
    const ranked = rank(xs);
    return ranked.find((x) => normName(x.name) === n) ?? ranked.find((x) => normName(x.name).startsWith(n));
  };
  const p = find(projects);
  if (p) return { project_id: p.id, area_id: null };
  const a = find(areas);
  if (a) return { project_id: null, area_id: a.id };
  return null;
}

/**
 * A to-do parked with its idle project: hidden from Anytime and the Matrix. One with a When date
 * or deadline isn't, since a date the user set still counts.
 */
export function isParked(t: Task, idle: Set<string>): boolean {
  return t.project_id !== null && idle.has(t.project_id) && t.when_date === null && t.deadline === null;
}

/** An active project with nothing scheduled goes idle after this many days without activity. */
export const IDLE_AFTER_DAYS = 14;

const scheduled = (t: Task) => t.completed_at === null && !t.deleted_at && (t.when_date !== null || t.deadline !== null);

/**
 * Active projects that drift to idle: no open to-do with a When date or deadline, and no change to
 * the project, its to-dos, headings, checklists or timers for IDLE_AFTER_DAYS. `lastActivity` maps
 * a project to its latest change (ms); a project missing from it is left alone.
 */
export function driftingProjects(projects: Project[], tasks: Task[], lastActivity: Map<string, number>, now: number): Project[] {
  const busy = new Set(tasks.filter(scheduled).map((t) => t.project_id));
  const cutoff = now - IDLE_AFTER_DAYS * 24 * 60 * 60 * 1000;
  return projects.filter((p) => {
    const at = lastActivity.get(p.id);
    return !p.completed_at && p.status !== 'idle' && !busy.has(p.id) && at !== undefined && at < cutoff;
  });
}

/**
 * Should a change to to-do `t` wake its idle project? Yes when the user gives it a When date or
 * deadline, or moves a dated to-do into the project. `fields` is the change; repeats creating their
 * next to-do don't come through here, so they never wake a project.
 */
export function wakesProject(t: Task, fields: Partial<Task>): boolean {
  const after = { ...t, ...fields };
  if (after.completed_at !== null || (after.when_date === null && after.deadline === null)) return false;
  return (
    ('when_date' in fields && fields.when_date !== null && fields.when_date !== t.when_date) ||
    ('deadline' in fields && fields.deadline !== null && fields.deadline !== t.deadline) ||
    ('project_id' in fields && fields.project_id !== t.project_id)
  );
}

/** Local `YYYY-MM-DD` a to-do was completed on (completed_at is a UTC timestamp). */
export function completedDay(t: Task): string | null {
  return t.completed_at ? ymd(new Date(t.completed_at)) : null;
}

/**
 * A project's to-dos: open ones plus those checked off today (shown crossed out in place until
 * midnight), and the earlier completed ones, newest first, for the Completed section.
 */
export function projectTasks(tasks: Task[], projectId: string, day: string): { open: Task[]; completed: Task[] } {
  const open: Task[] = [];
  const completed: Task[] = [];
  for (const t of tasks) {
    if (t.project_id !== projectId || t.dump) continue;
    if (t.completed_at === null || completedDay(t) === day) open.push(t);
    else completed.push(t);
  }
  open.sort(bySort);
  completed.sort((a, b) => b.completed_at!.localeCompare(a.completed_at!));
  return { open, completed };
}

export function dumpAgeFraction(t: Task, now: number): number {
  const age = now - Date.parse(t.created_at);
  return Math.min(1, Math.max(0, age / DUMP_TTL_MS));
}

export function isDumpExpired(t: Task, now: number): boolean {
  return t.dump === 1 && t.completed_at === null && now - Date.parse(t.created_at) >= DUMP_TTL_MS;
}

/**
 * Brain Dump groups: unsectioned to-dos, then one group per section. A to-do whose section no
 * longer exists (removed here, or on another device before this one synced) counts as
 * unsectioned, so it never disappears.
 */
export function dumpGroups(sections: DumpSection[], items: Task[]): { loose: Task[]; sections: { section: DumpSection; items: Task[] }[] } {
  const known = new Set(sections.map((s) => s.id));
  return {
    loose: items.filter((t) => !t.dump_section_id || !known.has(t.dump_section_id)),
    sections: sections.map((section) => ({ section, items: items.filter((t) => t.dump_section_id === section.id) })),
  };
}

/**
 * Dump sections that fall off: their last to-do would have expired. A section goes once no open
 * to-do is left in it and every to-do still naming it (checked or in the Trash) is past the 48h
 * limit, or when its last to-do just expired. A section that never had a to-do stays until removed.
 */
export function expiredDumpSections(sections: DumpSection[], tasks: Task[], justExpired: Set<string>, now: number): DumpSection[] {
  return sections.filter((s) => {
    const mine = tasks.filter((t) => t.dump_section_id === s.id);
    if (!mine.length) return justExpired.has(s.id);
    return mine.every((t) => (t.completed_at !== null || t.deleted_at !== null) && now - Date.parse(t.created_at) >= DUMP_TTL_MS);
  });
}

export function inbox(tasks: Task[], keep: Set<string>): Task[] {
  return tasks
    .filter(
      (t) =>
        visible(t, keep) &&
        !t.dump &&
        !t.someday &&
        !t.when_date &&
        !t.project_id &&
        !t.area_id,
    )
    .sort(bySort);
}

export function todayView(tasks: Task[], day: string, keep: Set<string>): { day: Task[]; evening: Task[] } {
  const due = tasks
    .filter(
      (t) =>
        visible(t, keep) &&
        !t.dump &&
        !t.someday &&
        ((t.when_date !== null && t.when_date <= day) || (t.deadline !== null && t.deadline <= day)),
    )
    .sort(bySort);
  return { day: due.filter((t) => !t.evening), evening: due.filter((t) => t.evening) };
}

export function upcoming(tasks: Task[], day: string, keep: Set<string>, horizonDays = 30): { date: string; tasks: Task[] }[] {
  const end = addDays(day, horizonDays);
  const future = tasks.filter(
    (t) => visible(t, keep) && !t.dump && t.when_date !== null && t.when_date > day && t.when_date <= end,
  );
  const groups = new Map<string, Task[]>();
  for (const t of future) {
    const k = t.when_date!;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(t);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, ts]) => ({ date, tasks: ts.sort(bySort) }));
}

/**
 * This Week: open to-dos scheduled (When) or due (Deadline) from now through Sunday of the current week.
 * Overdue items fold into today, like the Today list. Grouped by day; a to-do appears once, on its
 * earlier of When and Deadline.
 */
export function thisWeek(tasks: Task[], day: string, keep: Set<string>): { date: string; tasks: Task[] }[] {
  const end = addDays(weekStart(day), 6);
  const groups = new Map<string, Task[]>();
  for (const t of tasks) {
    if (!visible(t, keep) || t.dump || t.someday) continue;
    const dates = [t.when_date, t.deadline].filter((d): d is string => d !== null);
    if (!dates.length) continue;
    const first = dates.sort()[0];
    if (first > end) continue;
    const k = first < day ? day : first;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(t);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, ts]) => ({ date, tasks: ts.sort(bySort) }));
}

/** Anytime: everything actionable now that isn't in the Inbox, Someday, or scheduled for later. */
export function anytime(tasks: Task[], day: string, keep: Set<string>, idle: Set<string> = new Set()): Task[] {
  return tasks
    .filter(
      (t) =>
        visible(t, keep) &&
        !t.dump &&
        !t.someday &&
        !isParked(t, idle) &&
        (t.when_date === null || t.when_date <= day) &&
        (t.project_id !== null || t.area_id !== null || t.when_date !== null),
    )
    .sort(bySort);
}

export function someday(tasks: Task[], keep: Set<string>): Task[] {
  return tasks.filter((t) => visible(t, keep) && !t.dump && t.someday === 1).sort(bySort);
}

export function logbook(tasks: Task[]): Task[] {
  return tasks
    .filter((t) => t.completed_at !== null)
    .sort((a, b) => b.completed_at!.localeCompare(a.completed_at!));
}

/** Brain Dump items in the order they were written (`sort` is set on creation) until they're dragged. */
export function dump(tasks: Task[], keep: Set<string>, now: number): Task[] {
  return tasks
    .filter((t) => t.dump === 1 && visible(t, keep) && !isDumpExpired(t, now))
    .sort((a, b) => a.sort - b.sort || a.created_at.localeCompare(b.created_at));
}

export type Quadrant = 'do' | 'schedule' | 'delegate' | 'drop';

export function quadrantOf(t: Task): Quadrant {
  if (t.urgent && t.important) return 'do';
  if (!t.urgent && t.important) return 'schedule';
  if (t.urgent && !t.important) return 'delegate';
  return 'drop';
}

/** Matrix shows open, non-dump, non-someday tasks, leaving out those parked in idle projects. */
export function matrix(tasks: Task[], keep: Set<string>, idle: Set<string> = new Set()): Record<Quadrant, Task[]> {
  const out: Record<Quadrant, Task[]> = { do: [], schedule: [], delegate: [], drop: [] };
  for (const t of tasks.filter((t) => visible(t, keep) && !t.dump && !t.someday && !isParked(t, idle)).sort(bySort)) {
    out[quadrantOf(t)].push(t);
  }
  return out;
}

/** Current streak: consecutive checked days ending today (or yesterday if today isn't checked yet). */
export function streak(days: Set<string>, day: string): number {
  return habitStreak({ kind: 'daily' }, days, day).value;
}

// ---------- habit schedules ----------

/**
 * How often a habit is due.
 *   daily            every day
 *   days [1..5]      specific weekdays (0 = Sunday … 6 = Saturday)
 *   times perWeek    N times a week, any days (weeks start Monday)
 * Stored as a string: "daily" | "days:1,2,3,4,5" | "times:5".
 */
export type HabitSchedule = { kind: 'daily' } | { kind: 'days'; days: number[] } | { kind: 'times'; perWeek: number };

export function parseSchedule(s: string | null | undefined): HabitSchedule {
  if (!s || s === 'daily') return { kind: 'daily' };
  const days = /^days:([0-6](?:,[0-6])*)$/.exec(s);
  if (days) {
    const list = [...new Set(days[1].split(',').map(Number))].sort();
    return list.length === 7 ? { kind: 'daily' } : { kind: 'days', days: list };
  }
  const times = /^times:([1-7])$/.exec(s);
  if (times) return Number(times[1]) === 7 ? { kind: 'daily' } : { kind: 'times', perWeek: Number(times[1]) };
  return { kind: 'daily' };
}

export function scheduleToString(s: HabitSchedule): string {
  if (s.kind === 'days') return `days:${s.days.join(',')}`;
  if (s.kind === 'times') return `times:${s.perWeek}`;
  return 'daily';
}

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function describeSchedule(s: HabitSchedule): string {
  if (s.kind === 'daily') return 'Every day';
  if (s.kind === 'times') return `${s.perWeek}× a week`;
  const key = s.days.join(',');
  if (key === '1,2,3,4,5') return 'Weekdays';
  if (key === '0,6') return 'Weekends';
  // Monday-first order reads more naturally.
  return [...s.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAY_SHORT[d]).join(' ');
}

/** Whether a day is a "due" day. For N-times-a-week habits every day is eligible. */
export function isScheduledDay(s: HabitSchedule, day: string): boolean {
  if (s.kind !== 'days') return true;
  return s.days.includes(parseYmd(day).getDay());
}

/** Monday of the week containing `day`. */
export function weekStart(day: string): string {
  const wd = parseYmd(day).getDay();
  return addDays(day, -((wd + 6) % 7));
}

export function checksInWeek(days: Set<string>, day: string): number {
  const ws = weekStart(day);
  let n = 0;
  for (let i = 0; i < 7; i++) if (days.has(addDays(ws, i))) n++;
  return n;
}

/**
 * Streak that respects the schedule.
 *   daily / days: consecutive due days checked, ending today (or the last due day before it).
 *                 Days off neither break nor extend it.
 *   times:        consecutive weeks that met the target; this week counts once it's met.
 */
export function habitStreak(s: HabitSchedule, days: Set<string>, today: string): { value: number; unit: 'day' | 'week' } {
  if (s.kind === 'times') {
    let n = checksInWeek(days, today) >= s.perWeek ? 1 : 0;
    let ws = addDays(weekStart(today), -7);
    for (let i = 0; i < 520 && checksInWeek(days, ws) >= s.perWeek; i++) {
      n++;
      ws = addDays(ws, -7);
    }
    return { value: n, unit: 'week' };
  }
  let d = today;
  // Today doesn't break the streak until it's over.
  if (!days.has(d)) d = addDays(d, -1);
  let n = 0;
  for (let i = 0; i < 3660; i++) {
    if (days.has(d)) n++;
    else if (isScheduledDay(s, d)) break;
    d = addDays(d, -1);
  }
  return { value: n, unit: 'day' };
}

export interface ChallengeProgress {
  /** Day number of the challenge today (1-based), capped at total. */
  day: number;
  total: number;
  /** Checked days within the challenge window so far. */
  done: number;
  /** Check-ins the schedule asks for over the whole challenge. */
  required: number;
  /** Past days in the window that weren't checked. */
  missed: number;
  start: string;
  end: string;
  finished: boolean;
}

/** Progress through a fixed-length habit challenge (30/60/75 days…). */
export function challengeProgress(
  start: string,
  total: number,
  days: Set<string>,
  today: string,
  sched: HabitSchedule = { kind: 'daily' },
): ChallengeProgress {
  const end = addDays(start, total - 1);
  let done = 0;
  let missed = 0;
  let elapsed = 0;
  let required = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    if (sched.kind !== 'times' && isScheduledDay(sched, d)) required++;
    if (d > today) continue;
    elapsed++;
    if (days.has(d)) done++;
    else if (sched.kind !== 'times' && d < today && isScheduledDay(sched, d)) missed++;
  }
  if (sched.kind === 'times') {
    // Target scales with the window: N per 7 days. Missed = shortfall in finished weeks.
    required = Math.ceil((total / 7) * sched.perWeek);
    for (let ws = weekStart(start); ws <= today; ws = addDays(ws, 7)) {
      const weekEnd = addDays(ws, 6);
      if (weekEnd >= today) break;
      missed += Math.max(0, sched.perWeek - checksInWeek(days, ws));
    }
  }
  return {
    day: Math.min(Math.max(elapsed, 1), total),
    total,
    done,
    required,
    missed,
    start,
    end,
    finished: today > end || done >= required,
  };
}

/** Toast text after a to-do is rescheduled, naming the list it now shows up in. */
export function describeWhen(t: Task, day: string): string {
  if (t.someday) return 'Moved to Someday';
  if (t.when_date && t.when_date > day) return `Moved to Upcoming · ${relLabel(t.when_date, day)}`;
  if (t.when_date) return t.evening ? 'Moved to This Evening' : 'Moved to Today';
  return t.project_id || t.area_id ? 'Moved to Anytime' : 'Moved to Inbox';
}
