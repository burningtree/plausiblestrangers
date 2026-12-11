// Drag a record's songs into your own order, just for fun and just in this browser.
// The order is kept in localStorage; the numbers, the play buttons and the record's
// play queue all follow it, so "play what exists" plays your version.
// It is also written into the page address (?order=1.4.2…, the songs' real track
// numbers), so the link can be shared: opening it shows that order.
// Grab a row by its grip (mouse or touch), or focus the grip and use ↑ / ↓,
// or press "shuffle" for a random order.

const key = (release: string) => `ps:order:${release}`;

function setup(list: HTMLOListElement) {
  if (list.dataset.sortReady) return;
  list.dataset.sortReady = '1';
  const release = list.dataset.sortable!;
  const queueEl = document.querySelector<HTMLScriptElement>(`script[data-queue="${CSS.escape(release)}"]`);
  const reset = document.querySelector<HTMLElement>(`[data-order-reset="${CSS.escape(release)}"]`);
  // the "your own order · copy link · put it back" part, shown only once the order is yours
  const custom = reset?.querySelector<HTMLElement>('[data-order-custom]');
  const rows = () => [...list.querySelectorAll<HTMLLIElement>(':scope > li[data-row]')];
  const original = rows().map((r) => r.dataset.row!);

  // after any move: numbers, play buttons and the queue in the new order, then remember it
  function commit(save = true) {
    const order = rows().map((r) => r.dataset.row!);
    rows().forEach((row, i) => {
      const n = row.querySelector('.tl-n');
      if (n) n.textContent = String(i + 1).padStart(2, '0');
    });
    if (queueEl) {
      try {
        const items: { id: string }[] = JSON.parse(queueEl.textContent || '[]');
        items.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
        queueEl.textContent = JSON.stringify(items);
        // every play button of this record (rows, back cover, "play what exists") points into the queue
        const ids = items.map((it) => it.id);
        document.querySelectorAll<HTMLElement>(`[data-play][data-queue="${CSS.escape(release)}"]`).forEach((b) => {
          // record-level buttons ("play what exists") start from the top of your order
          if (b.dataset.record) {
            b.dataset.index = '0';
            if (ids[0]) b.dataset.id = ids[0];
            return;
          }
          const i = b.dataset.id ? ids.indexOf(b.dataset.id) : -1;
          if (i >= 0) b.dataset.index = String(i);
        });
      } catch {}
    }
    const changed = order.some((id, i) => id !== original[i]);
    if (custom) custom.hidden = !changed;
    list.classList.toggle('is-reordered', changed);
    // the address carries the order, so it can be shared as it is
    const url = new URL(location.href);
    if (changed) url.searchParams.set('order', order.map((id) => original.indexOf(id) + 1).join('.'));
    else url.searchParams.delete('order');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    if (!save) return;
    try {
      if (changed) localStorage.setItem(key(release), JSON.stringify(order));
      else localStorage.removeItem(key(release));
    } catch {}
  }

  function apply(order: string[]) {
    const byId = new Map(rows().map((r) => [r.dataset.row!, r]));
    // saved ids first (skipping songs that left the record), then any new songs
    const ids = [...order.filter((id) => byId.has(id)), ...[...byId.keys()].filter((id) => !order.includes(id))];
    for (const id of ids) list.append(byId.get(id)!);
  }

  // a shared link's order wins over the one kept in this browser (it is kept once you move a song)
  const shared = new URLSearchParams(location.search).get('order');
  try {
    const saved = JSON.parse(localStorage.getItem(key(release)) || 'null');
    if (shared) apply(shared.split('.').map((n) => original[Number(n) - 1]).filter(Boolean));
    else if (Array.isArray(saved)) apply(saved);
  } catch {}
  commit(false);

  reset?.querySelector('[data-order-back]')?.addEventListener('click', () => {
    apply(original);
    commit();
  });
  // shuffle: a random order (never the one already showing), kept like a dragged one
  reset?.querySelector('[data-order-shuffle]')?.addEventListener('click', () => {
    const now = rows().map((r) => r.dataset.row!);
    let next = now;
    while (next.every((id, i) => id === now[i])) {
      next = [...now];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
    }
    apply(next);
    commit();
  });
  const copy = reset?.querySelector<HTMLButtonElement>('[data-order-copy]');
  copy?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      copy.textContent = 'link copied';
    } catch {
      copy.textContent = 'copy failed: use the address bar';
    }
    setTimeout(() => (copy.textContent = 'copy link'), 2000);
  });

  // ---- keyboard: ↑ / ↓ on a grip
  list.addEventListener('keydown', (e) => {
    const grip = (e.target as Element).closest<HTMLElement>('[data-grip]');
    if (!grip || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const row = grip.closest('li')!;
    if (e.key === 'ArrowUp' && row.previousElementSibling) row.previousElementSibling.before(row);
    else if (e.key === 'ArrowDown' && row.nextElementSibling) row.nextElementSibling.after(row);
    else return;
    grip.focus();
    commit();
  });

  // ---- pointer: grab a grip, the row follows the pointer, the others make room
  list.addEventListener('pointerdown', (e) => {
    const grip = (e.target as Element).closest<HTMLElement>('[data-grip]');
    if (!grip || e.button !== 0) return;
    e.preventDefault();
    const row = grip.closest('li')!;
    const startY = e.clientY;
    let lastY = e.clientY;
    const startTop = row.getBoundingClientRect().top;
    row.classList.add('is-dragging');
    list.classList.add('is-sorting');

    const move = (ev: PointerEvent) => {
      lastY = ev.clientY;
      // swap with a neighbour once the pointer passes its middle
      for (;;) {
        const prev = row.previousElementSibling as HTMLElement | null;
        const next = row.nextElementSibling as HTMLElement | null;
        // (move the neighbour, not the dragged row: taking it out of the page would drop the drag)
        if (prev && lastY < prev.getBoundingClientRect().top + prev.offsetHeight / 2) row.after(prev);
        else if (next && lastY > next.getBoundingClientRect().top + next.offsetHeight / 2) row.before(next);
        else break;
      }
      // keep the row under the pointer, wherever the swaps have put it
      row.style.translate = '';
      const natural = row.getBoundingClientRect().top;
      row.style.translate = `0 ${startTop + (lastY - startY) - natural}px`;
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      row.style.translate = '';
      row.classList.remove('is-dragging');
      list.classList.remove('is-sorting');
      commit();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
}

export function initTrackOrder() {
  document.querySelectorAll<HTMLOListElement>('ol[data-sortable]').forEach(setup);
}
