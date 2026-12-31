// Ceník jako kniha. Strany jsou obyčejné HTML, skript je jen poskládá do vazby.
// Otáčený list se skládá z úzkých pruhů, díky tomu se opravdu ohýbá.

const STRIPS = 9;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function initBook(root) {
  const bar = document.querySelector('[data-book-bar]');
  const status = bar.querySelector('[data-book-status]');
  const prev = bar.querySelector('[data-book-prev]');
  const next = bar.querySelector('[data-book-next]');
  const modeBtn = document.querySelector('[data-book-mode]');
  const sides = [...root.querySelectorAll('.side')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 960px)');

  const under = Object.assign(document.createElement('div'), { className: 'book-under' });
  const edgeL = Object.assign(document.createElement('div'), { className: 'book-edge' });
  const edgeR = Object.assign(document.createElement('div'), { className: 'book-edge' });
  const block = Object.assign(document.createElement('div'), { className: 'book-block' });
  // Ruka u rohu listu ukazuje, že se dá chytit. Zmizí, jakmile to návštěvník zkusí.
  const hint = Object.assign(document.createElement('div'), {
    className: 'book-hint',
    innerHTML: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>Chyťte list a\u00a0otočte',
  });
  for (const el of [under, edgeL, edgeR, hint]) el.setAttribute('aria-hidden', 'true');

  let on = false;
  let single = false;
  let cur = 0; // počet otočených listů
  let flip = null; // { from, to, t, leaf, strips, hard }
  let raf = 0;
  let grabbed = false;

  const last = () => (single ? sides.length - 2 : sides.length / 2);
  // Strana ležící vpravo a vlevo, když je otočeno c listů.
  const right = (c) => (single ? sides[c] : sides[2 * c]);
  const left = (c) => (single ? undefined : sides[2 * c - 1]);
  const width = () => root.clientWidth / (single ? 1 : 2);

  function place(l, r) {
    for (const s of sides) {
      s.classList.toggle('is-left', s === l);
      s.classList.toggle('is-right', s === r);
      s.inert = s !== l && s !== r;
    }
  }

  // Zavřená kniha leží uprostřed, otevřená je rozložená přes celou šířku.
  function layout(c) {
    const n = last();
    const open = single ? 1 : clamp(c);
    const closed = single ? 0 : clamp(c - (n - 1));
    const shift = single ? '' : `translateX(${(root.clientWidth * 0.25 * (closed - 1 + open)).toFixed(2)}px)`;
    for (const el of [block, under, edgeL, edgeR]) el.style.transform = shift;
    const w = root.clientWidth;
    const half = width();
    under.style.left = `${single ? -4 : half * (1 - open) - 6}px`;
    under.style.right = `${single ? -6 : half * closed - 6}px`;
    const thick = 10;
    const l = single ? 0 : thick * clamp((c - 1) / (n - 2)) * (1 - closed);
    const r = thick * clamp((n - 1 - c) / (n - 2)) * (single ? 1 : open);
    Object.assign(edgeL.style, { left: `${-l}px`, width: `${l}px` });
    Object.assign(edgeR.style, { left: `${w}px`, width: `${r}px` });
  }

  function update() {
    const n = last();
    prev.disabled = cur === 0;
    next.disabled = cur === n;
    if (cur === 0) status.textContent = 'Obálka';
    else if (single) status.textContent = `Strana ${cur} z ${sides.length - 2}`;
    else if (cur === n) status.textContent = 'Konec ceníku';
    else status.textContent = `Strany ${2 * cur - 1} a ${2 * cur} z ${sides.length - 2}`;
  }

  function settle(c) {
    cur = c;
    flip?.leaf.remove();
    flip = null;
    place(left(c), right(c));
    layout(c);
    update();
    hint.style.transform = '';
    hint.classList.toggle('is-shown', !grabbed && c > 0 && c < last());
  }

  function face(side, back, i, w, sw) {
    const f = document.createElement('div');
    f.className = back ? 'face face--back' : 'face';
    if (side) {
      const c = side.cloneNode(true);
      c.classList.remove('is-left', 'is-right');
      c.classList.add(back ? 'is-verso' : 'is-recto');
      const x = back ? w - (i + 1) * sw : i * sw;
      c.style.cssText = `width:${w}px;left:${-x}px`;
      f.append(c);
    } else {
      f.append(Object.assign(document.createElement('div'), { className: 'blank' }));
    }
    const shade = Object.assign(document.createElement('div'), { className: 'shade' });
    f.append(shade);
    return { f, shade };
  }

  function start(to) {
    const from = cur;
    const lo = Math.min(from, to);
    const hi = Math.max(from, to);
    const w = width();
    const hard = !single && (lo === 0 || hi === last());
    const count = hard ? 1 : STRIPS;
    const sw = w / count;
    const leaf = document.createElement('div');
    leaf.className = 'leaf';
    leaf.setAttribute('aria-hidden', 'true');
    leaf.inert = true;
    leaf.style.left = single ? '0' : '50%';
    const strips = [];
    let parent = leaf;
    for (let i = 0; i < count; i++) {
      const s = document.createElement('div');
      s.className = 'strip';
      s.style.width = `${sw}px`;
      const front = face(right(lo), false, i, w, sw);
      const back = face(left(hi), true, i, w, sw);
      s.append(front.f, back.f);
      parent.append(s);
      strips.push({ s, x: i ? sw : 0, front: front.shade, back: back.shade });
      parent = s;
    }
    flip = { from, to, lo, hi, leaf, strips, t: to > from ? 0 : 1 };
    pose(flip.t);
    block.append(leaf);
    place(left(lo), right(hi));
  }

  // t: 0 = list leží vpravo, 1 = list leží vlevo
  function pose(t) {
    flip.t = t;
    const n = flip.strips.length;
    let before = 0;
    flip.strips.forEach((p, i) => {
      const lag = n > 1 ? 0.3 * (1 - i / (n - 1)) : 0;
      const a = -180 * clamp((t * 1.3 - lag) / (n > 1 ? 1 : 1.3));
      p.s.style.transform = `translateX(${p.x}px) rotateY(${(a - before).toFixed(3)}deg)`;
      before = a;
      const lift = Math.sin((-a * Math.PI) / 180);
      p.front.style.opacity = (lift * 0.28).toFixed(3);
      p.back.style.opacity = (lift * 0.16).toFixed(3);
    });
    layout(flip.lo + (flip.hi - flip.lo) * t);
  }

  function run(target, done) {
    cancelAnimationFrame(raf);
    const a = flip.t;
    const ms = 260 + 640 * Math.abs(target - a);
    const t0 = performance.now();
    const smooth = a === 0 || a === 1 ? ease : (x) => 1 - (1 - x) ** 3;
    const step = (now) => {
      const x = clamp((now - t0) / ms);
      pose(a + (target - a) * smooth(x));
      if (x < 1) raf = requestAnimationFrame(step);
      else done();
    };
    raf = requestAnimationFrame(step);
  }

  function go(to, after) {
    to = clamp(to, 0, last());
    if (flip) {
      cancelAnimationFrame(raf);
      settle(flip.to);
    }
    if (to === cur) return;
    if (reduced.matches) return settle(to);
    start(to);
    const target = to > flip.from ? 1 : 0;
    run(target, () => {
      settle(to);
      after?.();
    });
  }

  // Jednou předvede tah: ruka list nadzvedne a zase pustí.
  function demo() {
    if (!on || flip || grabbed || cur === 0 || cur >= last()) return;
    start(cur + 1);
    flip.to = cur;
    flip.demo = true;
    const t0 = performance.now();
    const step = (now) => {
      const x = clamp((now - t0) / 1900);
      const pull = Math.sin(Math.PI * ease(x)) ** 2;
      pose(0.24 * pull);
      hint.style.transform = `translateX(${(-0.2 * width() * pull).toFixed(1)}px)`;
      if (x < 1) raf = requestAnimationFrame(step);
      else settle(cur);
    };
    raf = requestAnimationFrame(step);
  }

  // Výška podle nejdelší strany, aby se nikde nic neuřízlo.
  function measure() {
    if (!on) return;
    if (flip) {
      cancelAnimationFrame(raf);
      settle(flip.to);
    }
    const was = single;
    single = narrow.matches;
    if (was !== single) cur = single ? Math.max(0, 2 * cur - 1) : Math.ceil(cur / 2);
    cur = clamp(cur, 0, last());
    root.classList.toggle('is-single', single);
    const w = width();
    let h = 0;
    for (const s of sides) {
      s.style.cssText = `width:${w}px;height:auto`;
      h = Math.max(h, s.offsetHeight);
      s.style.cssText = '';
    }
    root.style.height = `${h}px`;
    settle(cur);
  }

  function enable() {
    on = true;
    block.append(...sides);
    root.append(under, edgeL, edgeR, block, hint);
    root.classList.add('is-book');
    bar.hidden = false;
    modeBtn.textContent = 'Zobrazit jako seznam';
    measure();
  }

  function disable() {
    if (flip) {
      cancelAnimationFrame(raf);
      settle(flip.to);
    }
    on = false;
    root.classList.remove('is-book', 'is-single');
    root.style.height = '';
    root.replaceChildren(...sides);
    for (const s of sides) {
      s.inert = false;
      s.classList.remove('is-left', 'is-right');
    }
    bar.hidden = true;
    modeBtn.textContent = 'Zobrazit jako knihu';
  }

  prev.addEventListener('click', () => go((flip ? flip.to : cur) - 1));
  next.addEventListener('click', () => go((flip ? flip.to : cur) + 1));
  modeBtn.hidden = false;
  modeBtn.addEventListener('click', () => (on ? disable() : enable()));

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-book-side]');
    if (!b) return;
    const n = Number(b.dataset.bookSide);
    opened = true;
    if (on) go(single ? n : Math.ceil(n / 2));
    else sides[n].scrollIntoView({ block: 'start' });
  });

  for (const el of [root, bar]) {
    el.addEventListener('keydown', (e) => {
      if (!on || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') go((flip ? flip.to : cur) + 1);
      else if (e.key === 'ArrowLeft') go((flip ? flip.to : cur) - 1);
      else return;
      e.preventDefault();
    });
  }

  // Tažení listu myší nebo prstem.
  let drag = null;
  root.addEventListener('pointerdown', (e) => {
    if (!on || e.button || e.target.closest('a, button')) return;
    if (flip?.demo) {
      cancelAnimationFrame(raf);
      settle(cur);
    }
    if (flip) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, live: false, at: e.timeStamp };
  });
  root.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.live) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      const to = cur + (dx < 0 ? 1 : -1);
      if (to < 0 || to > last() || reduced.matches) {
        if (reduced.matches) {
          grabbed = true;
          go(to);
        }
        drag = null;
        return;
      }
      opened = grabbed = true;
      hint.classList.remove('is-shown');
      drag.live = true;
      drag.dir = dx < 0 ? 1 : -1;
      root.setPointerCapture(e.pointerId);
      root.classList.add('is-grabbing');
      getSelection()?.removeAllRanges();
      start(to);
    }
    const part = clamp((-dx * drag.dir) / (width() * (single ? 1 : 1.7)));
    pose(drag.dir > 0 ? part : 1 - part);
    drag.part = part;
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    root.classList.remove('is-grabbing');
    if (!d.live || !flip) return;
    const quick = e.timeStamp - d.at < 300;
    const turn = e.type !== 'pointercancel' && (d.part > 0.3 || (quick && d.part > 0.04));
    const { from, to } = flip;
    const end = turn ? to : from;
    flip.to = end;
    run(turn === d.dir > 0 ? 1 : 0, () => settle(end));
  };
  root.addEventListener('pointerup', drop);
  root.addEventListener('pointercancel', drop);
  root.addEventListener('dragstart', (e) => on && e.preventDefault());

  let opened = false;
  let lastW = 0;
  enable();
  new ResizeObserver(() => {
    if (root.clientWidth === lastW) return;
    lastW = root.clientWidth;
    measure();
  }).observe(root);
  document.fonts?.ready.then(measure);

  // Kniha se sama otevře, jakmile na ni návštěvník doscrolluje.
  if (reduced.matches) {
    settle(1);
  } else {
    const io = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      setTimeout(() => {
        if (!on || opened || cur !== 0 || flip) return;
        go(1, () => setTimeout(demo, 700));
      }, 350);
    }, { rootMargin: '0px 0px -45% 0px' });
    io.observe(root);
  }
}
