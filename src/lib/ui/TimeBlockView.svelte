<script lang="ts">
  /**
   * Time Blocking calendar (#99): 1, 3, 4 or 7 days of the user's own blocks.
   *
   * Drag on empty space to add a block, drag a block to move it (also to another day), drag its top
   * or bottom edge to resize. On touch, hold briefly, then drag; a quick swipe still scrolls. A tap
   * selects a block: it then drags at once, shows its resize handles, and a second tap opens its box. A new block opens its inline box (BlockTarget), with no dialog.
   *
   * Written from scratch for this project. Snapping, layout and naming are in timeblocks.ts.
   */
  import { store } from '../store.svelte';
  import { longLabel, parseYmd, relLabel } from '../dates';
  import * as TB from '../timeblocks';
  import type { ID, TimeBlock } from '../types';
  import { isNarrow } from '../env';
  import BlockTarget from './BlockTarget.svelte';
  import { tick } from 'svelte';

  /** Pixels per hour. */
  const HOUR = 48;
  const PX = HOUR / 60;
  /** Touch: how long to hold empty space, or a block, before it drags. */
  const HOLD_MS = 350;
  const HOLD_BLOCK_MS = 180;
  /** Mouse travel before a press becomes a drag. */
  const DRAG_PX = 4;
  /** Touch: moving further than this before the hold is up means scrolling. */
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
  const period = $derived(days.length === 1 ? longLabel(days[0]) : `${short(days[0])} – ${short(days.at(-1)!)}`);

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
    /** Drags as soon as it moves: a mouse, or a touch on the selected block. */
    ready: boolean;
    timer?: ReturnType<typeof setTimeout>;
  }

  let g = $state<Gesture | null>(null);
  let scroller: HTMLElement | undefined = $state();
  let body: HTMLElement | undefined = $state();
  let last = { x: 0, y: 0 };
  let raf = 0;
  /** The touch that just ended was a gesture here, not a tap on a control. */
  let handled = false;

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
    const ready = mouse || (!!b && store.blockSelectedId === b.id);
    g = { kind, pointerId: e.pointerId, mouse, blockId: b?.id ?? null, x0: e.clientX, y0: e.clientY, min0, span0, day, span: span0, active: false, ready };
    last = { x: e.clientX, y: e.clientY };
    if (!ready) {
      g.timer = setTimeout(() => {
        navigator.vibrate?.(8);
        activate();
      }, b ? HOLD_BLOCK_MS : HOLD_MS);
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
    if (g.ready && dist >= (g.mouse ? DRAG_PX : TOUCH_SLOP)) activate();
    else if (!g.ready && dist > TOUCH_SLOP) finish(); // it's a scroll
  }

  function up(e: PointerEvent) {
    if (!g || e.pointerId !== g.pointerId) return;
    const d = g;
    handled = !d.mouse;
    const still = Math.hypot(last.x - d.x0, last.y - d.y0) < TOUCH_SLOP;
    finish();
    if (d.kind === 'create') {
      if (!d.active) store.blockSelectedId = null;
      // A hold that doesn't move makes a one-hour block where the finger is.
      else if (!d.mouse && still) {
        const start = Math.min(d.span.start, TB.DAY_MIN - 60);
        store.addBlock(d.day, start, start + 60);
      } else store.addBlock(d.day, d.span.start, d.span.end);
      return;
    }
    store.blockSelectedId = d.blockId;
    // Touch: the first tap only selects, so the block can be dragged or resized before its box opens.
    if (!d.active) store.blockEditingId = d.ready ? d.blockId : null;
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
    // Otherwise the tap that opens a block's box also clicks whatever row appears under the finger.
    const touchend = (e: TouchEvent) => {
      if (handled && e.cancelable) e.preventDefault();
      handled = false;
    };
    node.addEventListener('touchmove', touchmove, { passive: false });
    node.addEventListener('touchend', touchend, { passive: false });
    node.addEventListener('contextmenu', contextmenu);
    return () => {
      finish();
      endSlide();
      store.blockEditingId = null;
      node.removeEventListener('touchmove', touchmove);
      node.removeEventListener('touchend', touchend);
      node.removeEventListener('contextmenu', contextmenu);
    };
  }

  // The grid fills the window below the toolbar, so the whole day is reachable while dragging.
  function fit() {
    if (!scroller) return;
    const page = scroller.closest('.scroll');
    const bottom = page?.getBoundingClientRect().bottom ?? window.innerHeight;
    const top = scroller.getBoundingClientRect().top + (page?.scrollTop ?? 0);
    scroller.style.height = `${Math.max(320, bottom - top - 12)}px`;
  }

  // Open on the working day: 7:00, or an hour before now when that's earlier.
  $effect(() => {
    if (!scroller) return;
    const now = new Date();
    fit();
    scroller.scrollTop = Math.max(0, Math.min(7 * 60, now.getHours() * 60 - 60)) * PX;
  });

  // Previous / Next: the days slide over, the old ones out and the new ones in.
  const SLIDE = { duration: 240, easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)' };
  let shown = { first: '', range: '' };
  let endSlide = () => {};
  $effect.pre(() => {
    const prev = shown;
    shown = { first: days[0], range: store.calRange };
    const same = prev.range === shown.range && prev.first !== shown.first;
    if (!scroller || !same || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    endSlide();
    const dir = shown.first > prev.first ? 1 : -1;
    const panes = [...scroller.querySelectorAll<HTMLElement>('.pane')];
    // This runs before the page updates, so these are still the old days.
    const old = panes.map((p) => {
      const copy = p.firstElementChild!.cloneNode(true) as HTMLElement;
      for (const el of copy.querySelectorAll('[data-day], [data-block]')) {
        el.removeAttribute('data-day');
        el.removeAttribute('data-block');
      }
      copy.classList.add('leaving');
      copy.inert = true;
      return copy;
    });
    let running: Animation[] = [];
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      for (const a of running) a.cancel();
      panes.forEach((p, i) => {
        old[i].remove();
        p.classList.remove('sliding');
      });
    };
    endSlide = end;
    void tick().then(() => {
      if (ended) return;
      running = panes.flatMap((p, i) => {
        p.classList.add('sliding');
        p.append(old[i]);
        return [
          p.firstElementChild!.animate([{ transform: `translateX(${dir * 100}%)` }, { transform: 'none' }], SLIDE),
          old[i].animate([{ transform: 'none' }, { transform: `translateX(${-dir * 100}%)` }], SLIDE),
        ];
      });
      Promise.all(running.map((a) => a.finished)).then(end, () => {});
    });
  });

  // Keep the selected block in view.
  $effect(() => {
    void days;
    const id = store.blockSelectedId;
    if (id) scroller?.querySelector(`[data-block="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
</script>

<svelte:window onresize={fit} />

{#snippet face(title: string, crumb: string, span: TB.Span, done = false)}
  {#if crumb}<span class="crumb">{crumb}</span>{/if}
  <span class="title" class:done>{title || 'Block'}</span>
  <span class="time">{TB.spanLabel(span)}</span>
{/snippet}

<div class="cal" data-no-swipe {@attach gestureGuard}>
  <div class="toolbar">
    <div class="seg" role="group" aria-label="Range">
      {#each TB.RANGES as r (r.id)}
        <button class:on={store.calRange === r.id} aria-pressed={store.calRange === r.id} onclick={() => store.setCalRange(r.id)} aria-label={r.label} title={`${r.label} (${r.key})`}><span class="long">{r.label}</span><span class="short">{r.days}</span></button>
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
      <div class="pane"><div class="days">
      {#each days as d (d)}
        <span class="day" class:is-today={d === store.day}>
          <small>{WD[parseYmd(d).getDay()]}</small>
          <strong>{parseYmd(d).getDate()}</strong>
          {#if days.length === 1}<em>{relLabel(d, store.day)}</em>{/if}
        </span>
      {/each}
      </div></div>
    </div>
    <div class="body" bind:this={body} style:height={`${24 * HOUR}px`} style:--hour={`${HOUR}px`}>
      <div class="corner" aria-hidden="true">
        {#each hours as h (h)}<span class="hour" style:top={`${h * HOUR}px`}>{h}:00</span>{/each}
      </div>
      <div class="pane"><div class="days">
      {#each days as d, di (d)}
        <div class="col" data-day={d} class:is-today={d === store.day} onpointerdown={(e) => down(e, 'create', d)} role="group" aria-label={longLabel(d)}>
          {#if d === store.day}<div class="now" style:top={`${nowMin * PX}px`} aria-hidden="true"></div>{/if}
          {#each TB.layoutDay(TB.blocksOn(store.timeBlocks, d)) as p (p.block.id)}
            {@const b = p.block}
            {@const info = store.describeBlock(b)}
            {@const editing = store.blockEditingId === b.id}
            <!-- An open box needs room: on the right of the grid it grows leftwards. -->
            {@const flip = editing && days.length > 1 && di >= days.length / 2}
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
              {#if editing}<BlockTarget block={b} />{:else}{@render face(info.title, info.crumb, p, info.done)}{/if}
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
      </div></div>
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
    isolation: isolate;
    overflow: auto;
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 6px;
    overscroll-behavior: contain;
  }
  .head,
  .body {
    display: grid;
    grid-template-columns: 44px 1fr;
    min-width: calc(44px + var(--n) * 72px);
  }
  .pane {
    position: relative;
  }
  .pane:global(.sliding) {
    overflow: clip;
  }
  .days {
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    height: 100%;
  }
  .days:global(.leaving) {
    position: absolute;
    inset: 0;
    pointer-events: none;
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
  .title.done {
    text-decoration: line-through;
    color: var(--text-3);
  }
  .short {
    display: none;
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
    /* A selected block drags at once, so it mustn't scroll; the dots mark the resize edges. */
    .block.selected {
      touch-action: none;
    }
    .block.selected .edge::after {
      content: '';
      position: absolute;
      left: 50%;
      top: 3px;
      width: 20px;
      height: 3px;
      margin-left: -10px;
      border-radius: 2px;
      background: var(--c);
    }
    .block.selected .edge.bottom::after {
      top: auto;
      bottom: 3px;
    }
  }
  @media (max-width: 760px) {
    .toolbar {
      gap: 6px;
    }
    .long {
      display: none;
    }
    .short {
      display: inline;
    }
    .period {
      order: -2;
      flex: 1 0 calc(100% - 60px);
    }
    .toolbar .add {
      order: -1;
    }
    /* The floating buttons sit over the grid; this lets its last hours scroll clear of them. */
    .body {
      margin-bottom: 84px;
    }
  }
</style>
