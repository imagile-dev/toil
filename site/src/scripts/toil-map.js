// The toil map's wires and labels (components/ToilMap.astro). The map is
// complete without this script: every node is already a link. This draws the
// wires between who asks, toil and what it reaches, lights a node's paths and
// shows its label on hover, focus or a first tap, and, when motion is allowed,
// sends one request in and one answer back along them. It runs for a few
// seconds and stops, so nothing on the page moves for longer than five
// (WCAG 2.2.2). Like a status meeting, it is over before anyone asks for it to be.
// On a wide screen it also tells the runner (stage/runner.ts, #697) where the
// wire is and which side is being looked at, and it runs the sample trip under
// the badge, which gives the same answer whether or not he is there to fetch it.
import { openRunner } from './stage/runner.ts';
import { stampShift } from './stage/shift.ts';

const SVG = 'http://www.w3.org/2000/svg';
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
/** Less motion, by the system's setting or this site's own button. */
const calm = () => reduceMotion.matches || document.documentElement.dataset.motion === 'off';
/** How much straight wire the runner needs each side. */
const MIN_RUN = 120;
/** Half the badge's tile, as a share of its box: Logo.astro's tile is 52 of 64. */
const TILE = 26 / 64;

for (const root of document.querySelectorAll('[data-tmap]')) setUp(root);

function setUp(root) {
  const svg = root.querySelector('.tmap__wires');
  const hub = root.querySelector('[data-hub]');
  const logo = hub.querySelector('.logo') ?? hub;
  const core = root.querySelector('.tmap__core');
  const reachBox = root.querySelector('.tmap__reach');
  const cats = [...root.querySelectorAll('.tmap__cat')];
  const lanes = [...root.querySelectorAll('.tmap__lane')];
  const tip = root.querySelector('.tmap__tip');
  const nodes = [...root.querySelectorAll('.tmap__node')];
  /** @type {{ side: 'ask' | 'reach', key: string, wire: SVGPathElement, flow: SVGPathElement }[]} */
  let edges = [];
  let active = null;
  /** The outer ends of the straight wire, where the map runs across. */
  let across = null;
  // The intro runs on a clock from load, not on the first draw: the resize
  // observer's first callback and the fonts arriving both redraw, and a redraw
  // inside the intro picks the animation up where it was.
  const introStart = calm() ? -Infinity : performance.now();
  const INTRO_MS = 4500;
  let touchTap = false;
  const runner = openRunner(root);

  // Positions come from offsets, not bounding boxes, so the nodes' entrance
  // (a short rise) can't skew a wire drawn while they are still moving.
  const place = (el) => {
    let x = 0;
    let y = 0;
    for (let n = el; n && n !== root; n = n.offsetParent) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    return box(x, y, el.offsetWidth, el.offsetHeight);
  };
  const box = (x, y, w, h) => ({ l: x, t: y, r: x + w, b: y + h, w, cx: x + w / 2, cy: y + h / 2 });
  /** The badge is SVG, which has no offsets: place it by where it sits inside its link, which moves with it. */
  const placeLogo = () => {
    const at = place(hub);
    const a = hub.getBoundingClientRect();
    const b = logo.getBoundingClientRect();
    return box(at.l + b.left - a.left, at.t + b.top - a.top, b.width, b.height);
  };

  // A wire runs from who asks to toil, or from toil to a category: a curve
  // across the gutter and a straight run to the badge, so no wire crosses the
  // words in the middle column. Stacked, it is a curve from bottom to top.
  const toHub = (x1, y1, x2, y2, x3) => {
    const dx = (x2 - x1) / 2;
    return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2} L${x3},${y2}`;
  };
  const fromHub = (x0, y0, x1, x2, y2) => {
    const dx = (x2 - x1) / 2;
    return `M${x0},${y0} L${x1},${y0} C${x1 + dx},${y0} ${x2 - dx},${y2} ${x2},${y2}`;
  };
  const down = (x1, y1, x2, y2) => {
    const dy = (y2 - y1) / 2;
    return `M${x1},${y1} C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}`;
  };

  function draw() {
    const width = root.offsetWidth;
    const height = root.offsetHeight;
    if (!width) return;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.replaceChildren();
    edges = [];
    const row = getComputedStyle(root).getPropertyValue('--tmap-flow').trim() === 'row';
    const h = placeLogo();
    const c = place(core);
    const gap = 8;
    const add = (side, key, d) => {
      const wire = document.createElementNS(SVG, 'path');
      wire.setAttribute('class', 'tmap__wire');
      wire.setAttribute('d', d);
      const flow = document.createElementNS(SVG, 'path');
      flow.setAttribute('class', 'tmap__flow');
      flow.setAttribute('d', d);
      svg.append(wire, flow);
      const len = Math.ceil(wire.getTotalLength());
      wire.style.setProperty('--len', `${len}`);
      flow.style.setProperty('--len', `${len}`);
      edges.push({ side, key, wire, flow });
    };

    // The runner needs a straight wire each side of the badge: the wires' own straight run, drawn out a little into the
    // gutter where the middle column is narrow. Stacked, no wire runs across, so there is none for him and none is drawn.
    const near = place(lanes[0]).r;
    const far = place(reachBox).l;
    const reachOut = Math.max(0, MIN_RUN - (h.l - c.l));
    const from = Math.max(near + (c.l - near) * 0.35, c.l - reachOut);
    const to = Math.min(far - (far - c.r) * 0.35, c.r + reachOut);
    const tall = Number(getComputedStyle(root).getPropertyValue('--tmap-crate')) || undefined;
    across = row ? { from, to } : null;
    runner.lay(row ? { y: h.cy, x: h.cx, half: h.w * TILE, from, to, tall } : null);

    for (const lane of lanes) {
      const a = place(lane);
      if (row) add('ask', lane.dataset.lane, toHub(a.r, a.cy, from, h.cy, h.l - gap));
      else add('ask', lane.dataset.lane, down(a.cx, a.b, h.cx, h.t - gap));
    }
    if (row) {
      for (const cat of cats) {
        const title = place(cat.querySelector('.tmap__group'));
        add('reach', cat.dataset.cat, fromHub(h.r + gap, h.cy, to, title.l - gap, title.cy));
      }
    } else {
      const r = place(reachBox);
      add('reach', '*', `M${h.cx},${c.b + gap} L${h.cx},${r.t - gap}`);
    }

    const since = performance.now() - introStart;
    if (since < INTRO_MS) {
      for (const e of edges) {
        e.wire.style.setProperty('--delay', `${(e.side === 'ask' ? 500 : 900) - since}ms`);
        e.wire.classList.add('is-drawing');
        e.wire.addEventListener('animationend', () => e.wire.classList.remove('is-drawing'), { once: true });
      }
      flow(edges, 1500 - since);
    }
    if (active) light(active);
  }

  /** One request in along ask wires, then out along reach wires; then the answer back the same way. */
  function flow(list, start = 0) {
    if (calm()) return;
    const step = 800;
    for (const e of list) {
      const first = e.side === 'ask' ? 0 : step;
      const back = e.side === 'ask' ? step * 3 : step * 2;
      e.flow.style.setProperty('--in', `${start + first}ms`);
      e.flow.style.setProperty('--back', `${start + back}ms`);
      e.flow.classList.remove('is-flowing');
      void e.flow.getBoundingClientRect();
      e.flow.classList.add('is-flowing');
    }
  }

  function related(node) {
    const lane = node.closest('.tmap__lane')?.dataset.lane;
    const cat = node.closest('.tmap__cat')?.dataset.cat;
    const all = node.hasAttribute('data-hub') || node.closest('.tmap__core') !== null;
    return { lane, cat, all };
  }

  function light(node) {
    const { lane, cat, all } = related(node);
    root.classList.add('is-lit');
    for (const l of lanes) l.classList.toggle('is-on', all || cat !== undefined || l.dataset.lane === lane);
    for (const c of cats) c.classList.toggle('is-on', all || lane !== undefined || c.dataset.cat === cat);
    const lit = [];
    for (const e of edges) {
      const on = all || (lane !== undefined && (e.side === 'reach' || e.key === lane)) || (cat !== undefined && (e.side === 'ask' || e.key === cat || e.key === '*'));
      e.wire.classList.toggle('is-lit', on);
      if (on) lit.push(e);
    }
    return lit;
  }

  function activate(node) {
    if (active === node) return;
    active?.classList.remove('is-active');
    active = node;
    node.classList.add('is-active');
    flow(light(node));
    showTip(node);
    // The middle is where he passes through, not somewhere he goes.
    const { lane, cat } = related(node);
    if (lane !== undefined) runner.visit('ask');
    else if (cat !== undefined) runner.visit('reach', node.dataset.text);
  }

  function clear() {
    active?.classList.remove('is-active');
    active = null;
    root.classList.remove('is-lit');
    for (const el of [...lanes, ...cats]) el.classList.remove('is-on');
    for (const e of edges) e.wire.classList.remove('is-lit');
    tip.hidden = true;
  }

  function showTip(node) {
    tip.querySelector('b').textContent = node.dataset.name;
    tip.querySelector('span').textContent = node.dataset.label;
    tip.hidden = false;
    const n = place(node);
    // Across, a label keeps to its own side of the wire, off the runner.
    const { lane, cat } = related(node);
    const low = across && cat !== undefined ? across.to + 8 : 0;
    const high = across && lane !== undefined ? across.from : root.offsetWidth;
    tip.style.maxWidth = across && lane !== undefined ? `${high}px` : '';
    const w = tip.offsetWidth;
    const th = tip.offsetHeight;
    const left = Math.max(low, Math.min(n.cx - w / 2, high - w));
    const above = n.t - th - 8;
    tip.style.left = `${left}px`;
    tip.style.top = `${above >= 0 ? above : n.b + 8}px`;
  }

  root.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const node = e.target.closest('.tmap__node');
    if (node) activate(node);
  });
  root.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    const focused = root.contains(document.activeElement) && document.activeElement.matches(':focus-visible') ? document.activeElement.closest('.tmap__node') : null;
    if (focused) activate(focused);
    else clear();
  });
  root.addEventListener('pointerdown', (e) => {
    touchTap = e.pointerType === 'touch';
  });
  root.addEventListener('focusin', (e) => {
    if (touchTap) return;
    const node = e.target.closest('.tmap__node');
    if (node) activate(node);
  });
  root.addEventListener('focusout', (e) => {
    if (!root.contains(e.relatedTarget)) clear();
  });
  // On touch there is no hover, so the first tap on a node lights it and shows
  // its label, and a second tap on the same node follows its link.
  root.addEventListener('click', (e) => {
    const node = e.target.closest('.tmap__node');
    const wasTouch = touchTap;
    touchTap = false;
    if (!node) {
      if (wasTouch) clear();
      return;
    }
    if (wasTouch && active !== node) {
      e.preventDefault();
      activate(node);
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (active && !root.contains(e.target)) clear();
  });
  // A touch that scrolls never becomes a click, so the flag is also dropped
  // when the pointer is cancelled or a key is pressed; keyboard focus must
  // never wait on a tap that isn't coming.
  root.addEventListener('pointercancel', () => {
    touchTap = false;
  });
  document.addEventListener('keydown', () => {
    touchTap = false;
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active) clear();
  });

  // The level filter on the full map: chips at other levels step back.
  for (const button of root.querySelectorAll('.tmap__level')) {
    button.addEventListener('click', () => {
      const level = button.dataset.level;
      for (const b of root.querySelectorAll('.tmap__level')) b.setAttribute('aria-pressed', String(b === button));
      for (const chip of root.querySelectorAll('.tmap__chip[data-status]')) chip.classList.toggle('is-out', level !== '' && chip.dataset.status !== level);
    });
  }

  // The sample trip. The words and the answer are the point and never wait on the 3D: with no runner they print at once.
  const trip = root.querySelector('[data-try]');
  const send = trip.querySelector('button');
  const said = root.querySelector('[data-said]');
  const still = root.querySelector('.tmap__still');
  const chip = [...root.querySelectorAll('.tmap__chip')].find((n) => n.dataset.text === trip.dataset.area);
  let going = false;
  trip.dataset.ready = '';
  send.addEventListener('click', async () => {
    if (going) return;
    going = true;
    said.textContent = said.dataset.going;
    said.dataset.is = 'going';
    send.setAttribute('aria-disabled', 'true');
    clear();
    const wires = (side, key) => edges.filter((e) => e.side === side && (key === undefined || e.key === key || e.key === '*'));
    const cat = chip?.closest('.tmap__cat')?.dataset.cat;
    pulse(wires('ask', 'agents'), 'in');
    const fetched = await runner.fetch(trip.dataset.area, {
      out: () => pulse(wires('reach', cat), 'in'),
      back: () => pulse(wires('reach', cat), 'back'),
    });
    if (fetched) pulse(wires('ask', 'agents'), 'back');
    else if (root.dataset.runner === 'still' && still.dataset.open) still.src = still.dataset.open;
    said.replaceChildren(...root.querySelector('[data-answer]').cloneNode(true).childNodes);
    said.dataset.is = 'answer';
    trip.dataset.answered = '';
    send.removeAttribute('aria-disabled');
    send.firstElementChild.textContent = 'Send it again';
    going = false;
    stampShift('read');
  });

  /** One run of light along some wires, at once: a request going, or an answer coming. */
  function pulse(list, way) {
    if (calm()) return;
    for (const e of list) {
      e.flow.classList.remove('is-flowing', 'is-in', 'is-back');
      void e.flow.getBoundingClientRect();
      e.flow.classList.add(`is-${way}`);
    }
  }

  let frame = 0;
  const redraw = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  };
  new ResizeObserver(redraw).observe(root);
  document.fonts?.ready.then(redraw);
  draw();
}
