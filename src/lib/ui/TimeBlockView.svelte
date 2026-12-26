<script lang="ts">
  /**
   * Time Blocking calendar (#99): one day or a week of the user's own blocks.
   *
   * Drag on empty space to add a block, drag a block to move it (also to another day), drag its top
   * or bottom edge to resize. On touch, long-press first, like dragging a to-do; a quick swipe still
   * scrolls. A new block opens its inline box (BlockTarget), with no dialog.
   *
   * Written from scratch for this project. Snapping, layout and naming are in timeblocks.ts.
   */
  import { store } from '../store.svelte';
  import { longLabel, parseYmd, relLabel } from '../dates';
  import * as TB from '../timeblocks';
  import type { ID, TimeBlock } from '../types';
  import { isNarrow } from '../env';
  import BlockTarget from './BlockTarget.svelte';
  import { LONG_PRESS_MS } from './drag.svelte';

  /** Pixels per hour. */
  const HOUR = 48;
  const PX = HOUR / 60;
  /** Mouse travel before a press becomes a drag. */
  const DRAG_PX = 4;
  /** Touch: moving further than this before the long-press fires means scrolling. */
  const TOUCH_SLOP = 8;
  /** Dragging this close to the grid's top or bottom scrolls it. */
  const EDGE_PX = 36;

  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const hours = Array.from({ length: 23 }, (_, h) => h + 1);

  const days = $derived(store.calDays);
  const nowMin = $derived.by(() => {
    const d = new Date(store.now);
    return d.getHours() * 60 + d.getMinutes();
  });
  const short = (d: string) => longLabel(d).split(', ')[1];
  const period = $derived(days.length === 1 ? longLabel(days[0]) : `${short(days[0])} – ${short(days[6])}`);

  // ---------- pointer gestures ----------

  type Kind = 'create' | 'move' | 'start' | 'end';
  interface Gesture {
    kind: Kind;
    pointerId: number;
    mouse: boolean;
    blockId: ID | null;
    x0: number;
    y0: number;
    /** Minute under the pointer when it went down, and the block's span then. */
    min0: number;
    span0: TB.Span;
    /** Live result, shown while dragging. */
    day: string;
    span: TB.Span;
    active: boolean;
    timer?: ReturnType<typeof setTimeout>;
  }

  let g = $state<Gesture | null>(null);
  let scroller: HTMLElement | undefined = $state();
  let body: HTMLElement | undefined = $state();
  let last = { x: 0, y: 0 };
  let raf = 0;

  function minuteAt(y: number): number {
    return body ? TB.clamp((y - body.getBoundingClientRect().top) / PX, 0, TB.DAY_MIN) : 0;
  }

  function dayAt(x: number, fallback: string): string {
    for (const c of body?.querySelectorAll<HTMLElement>('[data-day]') ?? []) {
      const r = c.getBoundingClientRect();
      if (x >= r.left && x < r.right) return c.dataset.day!;
    }
    return fallback;
  }

  function down(e: PointerEvent, kind: Kind, day: string, b?: TimeBlock) {
    if (e.button !== 0 || !e.isPrimary || g) return;
    if (e.target instanceof Element && e.target.closest('[data-no-drag]')) return;
    e.stopPropagation();
    // Pressing anywhere else keeps what's in an open box, then closes it.
    if (store.blockEditingId) (document.activeElement as HTMLElement | null)?.blur();
    const min0 = minuteAt(e.clientY);
    const span0 = b ? TB.blockSpan(b) : { start: min0, end: min0 };
    const mouse = e.pointerType === 'mouse';
    g = { kind, pointerId: e.pointerId, mouse, blockId: b?.id ?? null, x0: e.clientX, y0: e.clientY, min0, span0, day, span: span0, active: false };
    last = { x: e.clientX, y: e.clientY };
    if (!mouse) {
      g.timer = setTimeout(() => {
        navigator.vibrate?.(8);
        activate();
      }, LONG_PRESS_MS);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', finish);
    window.addEventListener('keydown', key, true);
  }

  function activate() {
    if (!g) return;
    g.active = true;
    update();
    autoScroll();
  }

  function update() {
    if (!g) return;
    const m = minuteAt(last.y);
    if (g.kind === 'create') g.span = TB.dragSpan(g.min0, m);
    else if (g.kind === 'move') {
      g.span = TB.shiftSpan(g.span0, m - g.min0);
      g.day = dayAt(last.x, g.day);
    } else if (g.kind === 'start') g.span = { start: TB.clamp(TB.snap(m), 0, g.span0.end - TB.SNAP_MIN), end: g.span0.end };
    else g.span = { start: g.span0.start, end: TB.clamp(TB.snap(m), g.span0.start + TB.SNAP_MIN, TB.DAY_MIN) };
  }

  function move(e: PointerEvent) {
    if (!g || e.pointerId !== g.pointerId) return;
    last = { x: e.clientX, y: e.clientY };
    if (g.active) return update();
    const dist = Math.hypot(last.x - g.x0, last.y - g.y0);
    if (g.mouse && dist >= DRAG_PX) activate();
    else if (!g.mouse && dist > TOUCH_SLOP) finish(); // it's a scroll
  }

  function up(e: PointerEvent) {
    if (!g || e.pointerId !== g.pointerId) return;
    const d = g;
    const still = Math.hypot(last.x - d.x0, last.y - d.y0) < TOUCH_SLOP;
    finish();
    if (d.kind === 'create') {
      if (!d.active) store.blockSelectedId = null;
      // A long-press that doesn't move makes a one-hour block where the finger is.
      else if (!d.mouse && still) {
        const start = Math.min(d.span.start, TB.DAY_MIN - 60);
        store.addBlock(d.day, start, start + 60);
      } else store.addBlock(d.day, d.span.start, d.span.end);
      return;
    }
    store.blockSelectedId = d.blockId;
    if (!d.active) store.blockEditingId = d.blockId;
    else if (d.blockId) store.setBlockSpan(d.blockId, d.day, d.span.start, d.span.end);
  }

  function key(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    finish();
  }

  function finish() {
    if (!g) return;
    clearTimeout(g.timer);
    g = null;
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', finish);
    window.removeEventListener('keydown', key, true);
  }

  function autoScroll() {
    if (!g?.active || !scroller) return;
    const r = scroller.getBoundingClientRect();
    const dy = last.y < r.top + EDGE_PX ? -6 : last.y > r.bottom - EDGE_PX ? 6 : 0;
    if (dy) {
      scroller.scrollTop += dy;
      update();
    }
    raf = requestAnimationFrame(autoScroll);
  }

  /** Once a touch is held, moving it drags instead of scrolling, with no callout. */
  function gestureGuard(node: HTMLElement) {
    const touchmove = (e: TouchEvent) => {
      if (g?.active && e.cancelable) e.preventDefault();
    };
    const contextmenu = (e: Event) => {
      if (g && !g.mouse) e.preventDefault();
    };
    node.addEventListener('touchmove', touchmove, { passive: false });
    node.addEventListener('contextmenu', contextmenu);
    return () => {
      finish();
      store.blockEditingId = null;
      node.removeEventListener('touchmove', touchmove);
      node.removeEventListener('contextmenu', contextmenu);
    };
  }

  // The grid fills the window below the toolbar, so the whole day is reachable while dragging.
  function fit() {
    if (!scroller) return;
    const page = scroller.closest('.scroll');
    const bottom = page?.getBoundingClientRect().bottom ?? window.innerHeight;
    const top = scroller.getBoundingClientRect().top + (page?.scrollTop ?? 0);
    // Leave room for the floating buttons on a phone.
    scroller.style.height = `${Math.max(320, bottom - top - (isNarrow() ? 84 : 24))}px`;
  }

  // Open on the working day: 7:00, or an hour before now when that's earlier.
  $effect(() => {
    if (!scroller) return;
    const now = new Date();
    fit();
    scroller.scrollTop = Math.max(0, Math.min(7 * 60, now.getHours() * 60 - 60)) * PX;
  });

  // Keep the selected block in view.
  $effect(() => {
    void days;
    const id = store.blockSelectedId;
    if (id) scroller?.querySelector(`[data-block="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
</script>

<svelte:window onresize={fit} />

{#snippet face(title: string, crumb: string, span: TB.Span)}
  {#if crumb}<span class="crumb">{crumb}</span>{/if}
  <span class="title">{title || 'Block'}</span>
  <span class="time">{TB.spanLabel(span)}</span>
{/snippet}

<div class="cal" data-no-swipe {@attach gestureGuard}>
  <div class="toolbar">
    <div class="seg" role="group" aria-label="Range">
      {#each TB.RANGES as r (r.id)}
        <button class:on={store.calRange === r.id} aria-pressed={store.calRange === r.id} onclick={() => store.setCalRange(r.id)} title={`${r.label} (${r.key})`}>{r.label}</button>
      {/each}
    </div>
    <span class="period">{period}</span>
    <div class="seg">
      <button onclick={() => store.stepCalendar(-1)} aria-label="Previous" title="Previous ([)">‹</button>
      <button onclick={() => (store.calAnchor = store.day)} title="Today (T)">Today</button>
      <button onclick={() => store.stepCalendar(1)} aria-label="Next" title="Next (])">›</button>
    </div>
    <button class="add" onclick={() => store.addBlockNow(null)} aria-label="New time block" title="New time block (⇧B)">
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
    </button>
  </div>

  <div class="grid" class:week={days.length > 1} bind:this={scroller} style:--n={days.length}>
    <div class="head">
      <span class="corner"></span>
      {#each days as d (d)}
        <span class="day" class:is-today={d === store.day}>
          <small>{WD[parseYmd(d).getDay()]}</small>
          <strong>{parseYmd(d).getDate()}</strong>
          {#if days.length === 1}<em>{relLabel(d, store.day)}</em>{/if}
        </span>
      {/each}
    </div>
    <div class="body" bind:this={body} style:height={`${24 * HOUR}px`} style:--hour={`${HOUR}px`}>
      <div class="corner" aria-hidden="true">
        {#each hours as h (h)}<span class="hour" style:top={`${h * HOUR}px`}>{h}:00</span>{/each}
      </div>
      {#each days as d, di (d)}
        <div class="col" data-day={d} class:is-today={d === store.day} onpointerdown={(e) => down(e, 'create', d)} role="group" aria-label={longLabel(d)}>
          {#if d === store.day}<div class="now" style:top={`${nowMin * PX}px`} aria-hidden="true"></div>{/if}
          {#each TB.layoutDay(TB.blocksOn(store.timeBlocks, d)) as p (p.block.id)}
            {@const b = p.block}
            {@const info = store.describeBlock(b)}
            {@const editing = store.blockEditingId === b.id}
            <!-- An open box needs room: on the right of the grid it grows leftwards. -->
            {@const flip = editing && days.length > 1 && di > 3}
            <div
              class="block"
              class:selected={store.blockSelectedId === b.id}
              class:editing
              class:ghosted={g?.active && g.blockId === b.id}
              class:tiny={p.end - p.start <= 30}
              data-block={b.id}
              style:top={`${p.start * PX}px`}
              style:height={`${(p.end - p.start) * PX}px`}
              style:left={flip ? 'auto' : `calc(${(p.lane / p.lanes) * 100}% + 2px)`}
              style:right={flip ? `calc(${(1 - (p.lane + 1) / p.lanes) * 100}% + 2px)` : null}
              style:width={`calc(${100 / p.lanes}% - 4px)`}
              style:--c={info.color}
              onpointerdown={(e) => down(e, 'move', d, b)}
              role="button"
              tabindex="-1"
              aria-label={`${info.title || 'Block'}, ${TB.spanLabel(p)}`}
            >
              {#if editing}<BlockTarget block={b} />{:else}{@render face(info.title, info.crumb, p)}{/if}
              <span class="edge top" onpointerdown={(e) => down(e, 'start', d, b)} role="presentation"></span>
              <span class="edge bottom" onpointerdown={(e) => down(e, 'end', d, b)} role="presentation"></span>
            </div>
          {/each}
          {#if g?.active && g.day === d}
            {@const b = store.block(g.blockId)}
            {@const info = b && store.describeBlock(b)}
            <div class="block preview" class:tiny={g.span.end - g.span.start <= 30} style:top={`${g.span.start * PX}px`} style:height={`${(g.span.end - g.span.start) * PX}px`} style:--c={info?.color ?? 'var(--accent)'} aria-hidden="true">
              {@render face(info?.title ?? 'New block', info?.crumb ?? '', g.span)}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  </div>
</div>

<style>
  .toolbar {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 10px;
  }
  .seg {
    display: inline-flex;
    border: 1px solid var(--line);
    border-radius: 8px;
    overflow: hidden;
  }
  .toolbar button {
    padding: 4px 10px;
    min-height: 32px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text-2);
  }
  .seg button + button {
    border-left: 1px solid var(--line);
  }
  .toolbar button:hover {
    background: var(--chip);
  }
  .toolbar .seg button.on {
    background: var(--select);
    color: var(--accent);
  }
  .period {
    font-weight: 600;
    color: var(--text-2);
    margin-right: auto;
  }
  .toolbar .add {
    display: grid;
    place-items: center;
    min-width: 32px;
    padding: 0;
    color: var(--accent);
    border: 1px solid var(--line);
    border-radius: 8px;
  }

  .grid {
    overflow: auto;
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 10px;
    overscroll-behavior: contain;
  }
  .head,
  .body {
    display: grid;
    grid-template-columns: 44px repeat(var(--n), minmax(84px, 1fr));
    min-width: calc(44px + var(--n) * 84px);
  }
  .head {
    position: sticky;
    top: 0;
    z-index: 6;
    background: var(--bg);
    border-bottom: 1px solid var(--line);
  }
  .day {
    display: flex;
    align-items: baseline;
    gap: 5px;
    padding: 6px 8px;
    color: var(--text-2);
    border-left: 1px solid var(--line);
  }
  .day small,
  .day em {
    font-size: 12px;
    font-style: normal;
  }
  .day strong {
    font-size: 15px;
    color: var(--text);
  }
  .day.is-today strong,
  .day.is-today small {
    color: var(--accent);
  }
  .corner {
    position: sticky;
    left: 0;
    z-index: 5;
    background: var(--bg);
  }
  .hour {
    position: absolute;
    right: 6px;
    transform: translateY(-50%);
    font-size: 10.5px;
    color: var(--text-3);
    font-variant-numeric: tabular-nums;
  }
  .col {
    position: relative;
    border-left: 1px solid var(--line);
    background-image: repeating-linear-gradient(to bottom, var(--line) 0 1px, transparent 1px var(--hour));
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    cursor: crosshair;
  }
  .col.is-today {
    background-color: color-mix(in srgb, var(--accent) 3%, transparent);
  }
  .now {
    position: absolute;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--deadline);
    z-index: 3;
    pointer-events: none;
  }

  .block {
    position: absolute;
    box-sizing: border-box;
    padding: 3px 6px;
    border-radius: 6px;
    overflow: hidden;
    background: color-mix(in srgb, var(--c) 16%, var(--bg));
    border-left: 3px solid var(--c);
    color: var(--text);
    font-size: 12px;
    line-height: 1.25;
    cursor: grab;
    display: flex;
    flex-direction: column;
    gap: 1px;
    z-index: 1;
  }
  .block.selected {
    box-shadow: 0 0 0 2px var(--c);
    z-index: 2;
  }
  .block.editing {
    overflow: visible;
    z-index: 4;
    min-width: min(200px, 100%);
  }
  .grid.week .block.editing {
    min-width: 200px;
  }
  .block.ghosted {
    opacity: 0.35;
  }
  .block.preview {
    left: 2px;
    right: 2px;
    z-index: 4;
    pointer-events: none;
    box-shadow: var(--card-shadow);
  }
  .block.tiny:not(.editing) {
    flex-direction: row;
    align-items: baseline;
    gap: 6px;
    padding-block: 0;
  }
  .tiny .crumb {
    display: none;
  }
  .crumb,
  .title,
  .time {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .title {
    font-weight: 600;
  }
  .crumb,
  .time {
    font-size: 10.5px;
    color: var(--text-2);
    font-variant-numeric: tabular-nums;
  }
  .edge {
    position: absolute;
    left: 0;
    right: 0;
    height: min(7px, 30%);
    cursor: ns-resize;
  }
  .edge.top {
    top: 0;
  }
  .edge.bottom {
    bottom: 0;
  }
  .editing .edge {
    display: none;
  }
  @media (pointer: coarse) {
    .toolbar button {
      min-height: 44px;
      min-width: 44px;
    }
    .edge {
      height: min(16px, 30%);
    }
  }
</style>
