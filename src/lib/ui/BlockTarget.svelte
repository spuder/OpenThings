<script lang="ts">
  /**
   * Inline box that says what a time block is for (#99): a project, an area, a to-do, or just a name.
   * Type to autocomplete; Enter, Tab or clicking away keeps the highlighted choice, ↑ / ↓ pick
   * another, Escape leaves the block as it was. No dialog.
   */
  import { untrack } from 'svelte';
  import { store } from '../store.svelte';
  import * as TB from '../timeblocks';
  import type { TimeBlock } from '../types';

  let { block }: { block: TimeBlock } = $props();

  const initial = untrack(() => store.describeBlock(block).title);
  let query = $state(initial);
  const changed = $derived(query.trim() !== initial);
  // An unchanged box lists everything, so opening it shows what else there is.
  const options = $derived(TB.matchOptions(TB.targetOptions(store.areas, [...store.activeProjects, ...store.idleProjects], store.tasks), changed ? query : ''));
  const rows = $derived([
    ...options.slice(0, 7).map((o) => ({ key: o.id, label: o.name, hint: [{ project: 'Project', area: 'Area', task: 'To-do' }[o.kind], o.hint].filter(Boolean).join(' · '), target: { kind: o.kind, id: o.id } as TB.Target })),
    ...(changed && query.trim() ? [{ key: 'name', label: `Just “${query.trim()}”`, hint: undefined, target: { kind: 'name', title: query } as TB.Target }] : []),
  ]);
  let index = $state(-1);
  let input: HTMLInputElement | undefined = $state();
  let done = false;

  $effect(() => {
    input?.focus({ preventScroll: true });
    input?.select();
  });

  function close() {
    done = true;
    if (store.blockEditingId === block.id) store.blockEditingId = null;
  }

  function choose(target: TB.Target) {
    close();
    store.setBlockTarget(block.id, target);
  }

  /** Keep what's highlighted, or clear the block when the box was emptied. */
  function commit() {
    if (done) return;
    const row = rows[index];
    if (row) choose(row.target);
    else if (changed && !query.trim()) choose(null);
    else close();
  }

  function oninput() {
    // Highlight the best match, or the plain name when nothing starts with what was typed.
    const q = query.trim().toLowerCase();
    const starts = options.length > 0 && options[0].name.toLowerCase().split(/[\s\-_/]+/).some((w, i, all) => w.startsWith(q) || (i === 0 && all.join(' ').startsWith(q)));
    index = !q || !changed ? -1 : starts ? 0 : rows.length - 1;
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing) return;
    e.stopPropagation();
    if (e.key === 'Escape') close();
    else if (e.key === 'Enter' || e.key === 'Tab') commit();
    else if (e.key === 'ArrowDown') index = Math.min(index + 1, rows.length - 1);
    else if (e.key === 'ArrowUp') index = Math.max(index - 1, -1);
    else return;
    e.preventDefault();
  }
</script>

<div class="target" data-no-drag>
  <input
    bind:this={input}
    bind:value={query}
    {oninput}
    {onkeydown}
    onblur={commit}
    placeholder="Project, to-do or name…"
    aria-label="What this block is for"
    role="combobox"
    aria-autocomplete="list"
    aria-expanded="true"
    aria-controls="block-targets"
    aria-activedescendant={index >= 0 ? `block-target-${index}` : undefined}
    autocomplete="off"
    spellcheck="false"
  />
  <!-- Pressing a row must not blur the box: that would keep the highlighted row and close it before the click. -->
  <ul id="block-targets" role="listbox" aria-label="Projects, areas and to-dos" onmousedown={(e) => e.preventDefault()}>
    {#each rows as r, i (r.key)}
      <li role="option" id={`block-target-${i}`} aria-selected={i === index}>
        <button type="button" class:on={i === index} onclick={() => choose(r.target)} tabindex="-1">
          <span class="name">{r.label}</span>{#if r.hint}<small>{r.hint}</small>{/if}
        </button>
      </li>
    {/each}
    <li class="delete" role="option" aria-selected="false">
      <button type="button" onclick={() => { close(); store.deleteBlock(block.id); }} tabindex="-1">Delete block</button>
    </li>
  </ul>
</div>

<style>
  .target {
    position: relative;
    cursor: default;
  }
  input {
    font: inherit;
    font-size: 12.5px;
    font-weight: 600;
    line-height: 18px;
    padding: 2px 5px;
    width: 100%;
    box-sizing: border-box;
    background: var(--card);
    border: 1px solid var(--accent);
    border-radius: 5px;
    color: var(--text);
    outline: none;
  }
  ul {
    position: absolute;
    top: calc(100% + 3px);
    left: 0;
    min-width: 100%;
    width: max-content;
    max-width: 300px;
    margin: 0;
    padding: 3px;
    list-style: none;
    background: var(--card);
    border-radius: 7px;
    box-shadow: var(--card-shadow), 0 0 0 1px var(--line);
  }
  button {
    display: flex;
    align-items: baseline;
    gap: 8px;
    width: 100%;
    text-align: left;
    padding: 4px 8px;
    border-radius: 5px;
    font-size: 12.5px;
    color: var(--text);
  }
  .name {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  small {
    color: var(--text-3);
    font-size: 11px;
    max-width: 50%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  button.on,
  button:hover {
    background: var(--select);
  }
  .delete {
    border-top: 1px solid var(--line);
    margin-top: 3px;
    padding-top: 3px;
  }
  .delete button {
    color: var(--deadline);
  }
  @media (pointer: coarse) {
    button {
      min-height: 44px;
      align-items: center;
    }
    input {
      font-size: 16px; /* no iOS zoom on focus */
      line-height: 24px;
    }
  }
</style>
