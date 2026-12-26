// 図の案内と強調。相関図・格子の流れ図・発売順の図で共通に使う。
// - [data-node] に触れる・押す: その相手と線だけを残す（押すと固定し、案内に関係を文で出す）
// - 「順に見る」: 線を1本ずつたどる。縮めて出している図では、選んだ所へ図を寄せる（ZoomPane の zp-focus）
// - [data-kind-filter]: その種類の線だけを残す

type Sel = { t: 'node'; id: string } | { t: 'step'; i: number } | { t: 'kind'; k: string } | null;

export function setupGuide(fig: HTMLElement) {
  const canvas = fig.querySelector<HTMLElement>('[data-canvas]');
  if (!canvas) return;
  const pane = canvas.closest<HTMLElement>('.zp');
  const parts = [...canvas.querySelectorAll<HTMLElement | SVGElement>('[data-a]')];
  const nodes = [...canvas.querySelectorAll<HTMLElement>('[data-node]')];
  const guide = fig.querySelector<HTMLElement>('[data-guide]');
  const filters = [...fig.querySelectorAll<HTMLButtonElement>('[data-kind-filter]')];
  const steps = [...(guide?.querySelectorAll<HTMLElement>('[data-steps] > li') ?? [])];
  const q = <T extends HTMLElement>(s: string) => guide?.querySelector<T>(s) ?? null;
  const out = q('[data-out]'), hint = q('[data-hint]'), count = q('[data-count]'), all = q<HTMLButtonElement>('[data-g=all]'), playLabel = q('[data-play-label]');
  const total = count?.textContent ?? '';
  let sel: Sel = null, last = -1, timer = 0;

  const matches = (p: HTMLElement | SVGElement, s: Exclude<Sel, null>) => {
    if (s.t === 'node') return p.dataset.a === s.id || p.dataset.b === s.id;
    if (s.t === 'kind') return p.dataset.kind === s.k;
    const li = steps[s.i];
    return p.dataset.a === li.dataset.a && p.dataset.b === li.dataset.b;
  };

  /** 線と人物の濃さを s に合わせる。残した人物を返す */
  function paint(s: Sel) {
    const near = new Set<string>();
    // 描いている途中でも、選んだらすぐに反応させる
    if (s) canvas!.closest('[data-draw]')?.classList.add('is-in', 'is-done');
    if (s?.t === 'node') near.add(s.id);
    for (const p of parts) {
      const on = !!s && matches(p, s);
      p.classList.toggle('is-on', on);
      p.classList.toggle('is-dim', !!s && !on);
      if (on) { near.add(p.dataset.a!); near.add(p.dataset.b!); }
    }
    for (const n of nodes) {
      const on = near.has(n.dataset.node!);
      n.classList.toggle('is-on', on);
      n.classList.toggle('is-dim', !!s && !on);
    }
    return nodes.filter((n) => near.has(n.dataset.node!));
  }

  const show = (...els: Node[]) => {
    if (!out) return;
    out.replaceChildren(...els);
    out.firstElementChild?.classList.add('fresh');
  };
  const listOf = (items: HTMLElement[]) => {
    const ul = document.createElement('ul');
    ul.append(...items.map((li) => li.cloneNode(true)));
    return ul;
  };

  function select(s: Sel) {
    sel = s;
    const kept = paint(s);
    filters.forEach((f) => f.setAttribute('aria-pressed', String(s?.t === 'kind' && s.k === f.dataset.kindFilter)));
    nodes.forEach((n) => { if (n.hasAttribute('aria-pressed')) n.setAttribute('aria-pressed', String(s?.t === 'node' && s.id === n.dataset.node)); });
    if (all) all.hidden = !s;
    guide?.classList.toggle('is-active', !!s);
    if (count) count.textContent = s?.t === 'step' ? `${s.i + 1} / ${steps.length}` : total;
    if (!s) { if (hint) show(hint); last = -1; }
    else if (s.t === 'step') { last = s.i; show(listOf([steps[s.i]])); }
    else if (s.t === 'node') {
      const n = nodes.find((x) => x.dataset.node === s.id)!;
      const head = document.createElement('p');
      head.className = 'pick';
      const name = document.createElement('strong');
      name.textContent = n.dataset.name ?? '';
      head.append(name);
      if (n.dataset.href && guide?.dataset.more) {
        const a = document.createElement('a');
        a.href = n.dataset.href; a.textContent = guide.dataset.more;
        head.append(a);
      }
      const rel = steps.filter((li) => li.dataset.a === s.id || li.dataset.b === s.id);
      if (rel.length) show(head, listOf(rel));
      else { const p = document.createElement('p'); p.textContent = 'この図では、ほかとつながる線はありません。'; show(head, p); }
    } else show(listOf(steps.filter((li) => parts.some((p) => p.dataset.kind === s.k && p.dataset.a === li.dataset.a && p.dataset.b === li.dataset.b))));
    // 縮めて出している図を、選んだ所へ寄せる
    const box = s && kept.length ? kept.reduce((r, n) => ({
      x1: Math.min(r.x1, n.offsetLeft), y1: Math.min(r.y1, n.offsetTop),
      x2: Math.max(r.x2, n.offsetLeft + n.offsetWidth), y2: Math.max(r.y2, n.offsetTop + n.offsetHeight),
    }), { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity }) : null;
    pane?.dispatchEvent(new CustomEvent('zp-focus', { detail: box }));
    // 順にたどっているとき、いまの線が画面の外にあれば、見える所まで送る（寄せて出している図では、図の枠ごと）
    if (s?.t === 'step' && kept.length) {
      const rects = (pane?.style.height ? [pane] : kept).map((n) => n.getBoundingClientRect());
      const top = Math.min(...rects.map((r) => r.top)) - 72, over = Math.max(...rects.map((r) => r.bottom)) + 16 - (guide?.getBoundingClientRect().top ?? innerHeight);
      if (top < 0) scrollBy({ top }); else if (over > 0) scrollBy({ top: Math.min(over, top) });
    }
  }

  function stop() {
    clearTimeout(timer); timer = 0;
    guide?.classList.remove('is-playing');
    if (playLabel) playLabel.textContent = '順に見る';
  }
  function tick(i: number) {
    select({ t: 'step', i });
    // 文の長さに合わせて待つ。最後まで来たら、その場で止める
    timer = window.setTimeout(() => (i + 1 < steps.length ? tick(i + 1) : stop()), 2200 + (steps[i].textContent ?? '').replace(/\s/g, '').length * 45);
  }
  const go = (d: number) => { stop(); select({ t: 'step', i: last < 0 ? (d > 0 ? 0 : steps.length - 1) : (last + d + steps.length) % steps.length }); };

  const pick = (n: HTMLElement) => { stop(); const id = n.dataset.node!; select(sel?.t === 'node' && sel.id === id ? null : { t: 'node', id }); };
  for (const n of nodes) {
    n.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !sel) paint({ t: 'node', id: n.dataset.node! }); });
    n.addEventListener('pointerleave', () => { if (!sel) paint(null); });
    if (!guide) continue;
    // カードの中のリンクは、そのまま使えるようにする
    n.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).closest('a');
      if ((a && a !== n) || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault(); pick(n);
    });
    if (n.dataset.pick === undefined) continue;
    n.setAttribute('role', 'button'); n.setAttribute('aria-pressed', 'false'); n.tabIndex = 0;
    n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(n); } });
  }
  filters.forEach((f) => f.addEventListener('click', () => { stop(); const k = f.dataset.kindFilter!; select(sel?.t === 'kind' && sel.k === k ? null : { t: 'kind', k }); }));
  fig.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel) { stop(); select(null); } });

  if (!guide || !steps.length) return;
  guide.hidden = false;
  guide.addEventListener('click', (e) => {
    const g = (e.target as HTMLElement).closest('button')?.dataset.g;
    if (g === 'play') {
      if (timer) return stop();
      guide.classList.add('is-playing');
      if (playLabel) playLabel.textContent = '止める';
      tick(last < 0 || last === steps.length - 1 ? 0 : last + 1);
    } else if (g === 'prev') go(-1);
    else if (g === 'next') go(1);
    else if (g === 'all') { stop(); select(null); guide.querySelector<HTMLElement>('[data-g=play]')?.focus({ preventScroll: true }); }
  });
}
