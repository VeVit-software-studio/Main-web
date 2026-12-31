// Model sálu v úvodu. Sedadla jdou vybírat myší, prstem i klávesnicí.
import {
  Color, DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D,
  PerspectiveCamera, Raycaster, Scene, Shape, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cssColor, fit, makeRenderer, onTheme, smooth, seg, studioLight } from './scene.js';

const PRICE = 420;
const MAX = 6;
const ROWS = 'ABCDEFG';
const SPAN = 1.25;
const radius = (r) => 6.4 + r * 1.3;
const level = (r) => 0.3 + r * 0.5;

export function initHall(root) {
  const canvas = root.querySelector('canvas');
  const seatsOut = root.querySelector('[data-hall-seats]');
  const priceOut = root.querySelector('[data-hall-price]');
  const card = root.querySelector('.hall-card');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = makeRenderer(canvas);
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  studioLight(renderer, scene, 0.45);
  const sun = new DirectionalLight('#fff8ec', 1.9);
  sun.position.set(-9, 15, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, far: 50 });
  scene.add(sun);

  const model = new Group();
  scene.add(model);

  // Stupně hlediště a jeviště
  const tierMat = new MeshStandardMaterial({ roughness: 0.9 });
  const arc = (inner, outer, height) => {
    const a = SPAN / 2 + 0.045;
    const s = new Shape();
    s.absarc(0, 0, outer, Math.PI / 2 - a, Math.PI / 2 + a, false);
    if (inner) s.absarc(0, 0, inner, Math.PI / 2 + a, Math.PI / 2 - a, true);
    const g = new ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments: 40 });
    g.rotateX(-Math.PI / 2);
    return g;
  };
  [...ROWS].forEach((_, r) => {
    const tier = new Mesh(arc(radius(r) - 0.62, radius(r) + 0.68, level(r)), tierMat);
    tier.castShadow = tier.receiveShadow = true;
    model.add(tier);
  });
  const stageMat = new MeshStandardMaterial({ roughness: 0.7 });
  const podium = new Mesh(arc(2.2, 4.9, 0.42), stageMat);
  podium.castShadow = podium.receiveShadow = true;
  model.add(podium);

  // Sedadla
  const list = [];
  [...ROWS].forEach((name, r) => {
    const n = Math.round((radius(r) * SPAN) / 1.02);
    for (let i = 0; i < n; i++) {
      list.push({
        row: name, r, no: i + 1, n, a: ((i - (n - 1) / 2) * SPAN) / n,
        taken: (i * 13 + r * 7 + ((i * r) % 5)) % 9 < 3, picked: false, up: 0,
      });
    }
  });
  for (const s of list) {
    if (s.row === 'D' && (s.no === 8 || s.no === 9)) {
      s.taken = false;
      s.picked = true;
    }
  }
  const cushion = new RoundedBoxGeometry(0.78, 0.24, 0.62, 3, 0.09);
  cushion.translate(0, 0.42, 0.06);
  const back = new RoundedBoxGeometry(0.78, 0.86, 0.17, 3, 0.08);
  back.rotateX(-0.14);
  back.translate(0, 0.78, -0.3);
  const leg = new RoundedBoxGeometry(0.5, 0.34, 0.3, 1, 0.03);
  leg.translate(0, 0.17, -0.04);
  const seats = new InstancedMesh(mergeGeometries([cushion, back, leg]), new MeshStandardMaterial({ roughness: 0.62 }), list.length);
  seats.castShadow = seats.receiveShadow = true;
  model.add(seats);

  let colors;
  function theme() {
    colors = { free: cssColor('--seat'), taken: cssColor('--seat-taken'), mine: cssColor('--sun') };
    tierMat.color = cssColor('--tier');
    stageMat.color = new Color('#0f3d30');
  }

  const o = new Object3D();
  const tint = new Color();
  let hover = -1;
  let intro = reduced ? 1 : 0;
  function lay() {
    list.forEach((s, i) => {
      const grow = smooth(seg(intro, s.r * 0.09, s.r * 0.09 + 0.42));
      o.position.set(radius(s.r) * Math.sin(s.a), level(s.r) + s.up * 0.34 - (1 - grow) * 0.9, -radius(s.r) * Math.cos(s.a));
      o.rotation.y = -s.a;
      o.scale.setScalar(Math.max(0.001, grow));
      o.updateMatrix();
      seats.setMatrixAt(i, o.matrix);
      tint.copy(s.picked ? colors.mine : s.taken ? colors.taken : colors.free);
      if (i === hover && !s.taken && !s.picked) tint.lerp(colors.mine, 0.45);
      seats.setColorAt(i, tint);
    });
    seats.instanceMatrix.needsUpdate = true;
    seats.instanceColor.needsUpdate = true;
  }

  // Kreslí se jen, když se něco mění.
  const turn = { x: 0, to: 0 };
  let raf = 0;
  let seen = false;
  let t0 = 0;
  function frame(now) {
    raf = 0;
    let busy = false;
    if (seen && intro < 1) {
      t0 ||= now;
      intro = Math.min(1, (now - t0) / 1300);
      busy = true;
    }
    list.forEach((s, i) => {
      const goal = s.picked ? 1 : i === hover && !s.taken ? 0.6 : 0;
      if (Math.abs(goal - s.up) > 0.004) {
        s.up += (goal - s.up) * (reduced ? 1 : 0.24);
        busy = true;
      } else s.up = goal;
    });
    if (Math.abs(turn.to - turn.x) > 0.0005) {
      turn.x += (turn.to - turn.x) * 0.08;
      busy = true;
    }
    model.rotation.y = turn.x;
    lay();
    renderer.render(scene, camera);
    if (busy) wake();
  }
  const wake = () => {
    raf ||= requestAnimationFrame(frame);
  };

  const box = [];
  for (const r of [0, 6]) for (const a of [-SPAN / 2, 0, SPAN / 2]) box.push(new Vector3(radius(r) * Math.sin(a) * 1.05, level(r) + (r ? 1.6 : 0), -radius(r) * Math.cos(a)));
  box.push(new Vector3(-3, 0, -3.2), new Vector3(3, 0, -3.2));
  function resize() {
    if (!fit(renderer, camera, root)) return;
    // Oddaluje, dokud se celý sál nevejde do okna.
    const wide = camera.aspect > 1;
    const look = new Vector3(0, wide ? 0.5 : -0.9, -8.4);
    const dir = new Vector3(wide ? -0.34 : -0.16, 0.74, 1).normalize();
    const v = new Vector3();
    for (let d = 14; d < 70; d += 0.5) {
      camera.position.copy(look).addScaledVector(dir, d);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      if (box.every((b) => { v.copy(b).project(camera); return Math.abs(v.x) < 0.93 && v.y < 0.9 && v.y > (wide ? -0.8 : -0.5); })) break;
    }
    // Karta s cenou sedí těsně pod předním okrajem jeviště.
    const low = Math.min(...[-1.4, 1.4].map((x) => v.set(x, 0, -1.72).project(camera).y));
    v.set(0, 0, -2.2).project(camera);
    const { clientWidth: w, clientHeight: h } = root;
    const half = card.offsetWidth / 2 + 20;
    root.style.setProperty('--card-x', `${Math.max(half, Math.min(w - half, ((v.x + 1) / 2) * w))}px`);
    root.style.setProperty('--card-y', `${Math.min(((1 - low) / 2) * h + 16, h - card.offsetHeight - 20)}px`);
    root.style.setProperty('--card-b', 'auto');
    wake();
  }

  function say() {
    const mine = list.filter((s) => s.picked);
    const byRow = [...ROWS].map((r) => [r, mine.filter((s) => s.row === r).map((s) => s.no)]).filter(([, n]) => n.length);
    const join = (n) => (n.length > 1 ? `${n.slice(0, -1).join(', ')} a ${n.at(-1)}` : n[0]);
    seatsOut.textContent = byRow.length
      ? byRow.map(([r, n], i) => `${i ? 'řada' : 'Řada'} ${r}, ${n.length > 1 ? 'místa' : 'místo'} ${join(n)}`).join('; ')
      : 'Zatím nic nevybráno';
    priceOut.textContent = `${(mine.length * PRICE).toLocaleString('cs-CZ')}\u00a0Kč`;
  }
  function toggle(i) {
    const s = list[i];
    if (!s) return;
    if (s.taken) {
      seatsOut.textContent = `Řada ${s.row}, místo ${s.no} je obsazené`;
      return;
    }
    if (!s.picked && list.filter((x) => x.picked).length >= MAX) {
      seatsOut.textContent = `Najednou jde vybrat nejvýš ${MAX} míst`;
      return;
    }
    s.picked = !s.picked;
    say();
    wake();
  }

  const ray = new Raycaster();
  const mouse = new Vector2();
  function hit(e) {
    const b = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    ray.setFromCamera(mouse, camera);
    seats.computeBoundingSphere();
    return ray.intersectObject(seats)[0]?.instanceId ?? -1;
  }
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const i = hit(e);
    canvas.style.cursor = i < 0 ? '' : list[i].taken ? 'not-allowed' : 'pointer';
    hover = i;
    if (!reduced) turn.to = mouse.x * 0.07;
    wake();
  });
  canvas.addEventListener('pointerleave', () => {
    hover = -1;
    turn.to = 0;
    wake();
  });
  canvas.addEventListener('click', (e) => toggle(hit(e)));
  canvas.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (move) {
      const s = list[hover] ?? list.find((x) => x.picked) ?? list[0];
      const r = Math.min(ROWS.length - 1, Math.max(0, s.r + move[1]));
      const row = list.filter((x) => x.r === r);
      const at = move[1] ? Math.round(((s.no - 0.5) / s.n) * row.length - 0.5) : s.no - 1 + move[0];
      const to = row[Math.min(row.length - 1, Math.max(0, at))];
      hover = list.indexOf(to);
      seatsOut.textContent = `Řada ${to.row}, místo ${to.no}${to.taken ? ', obsazené' : to.picked ? ', vybrané' : ', volné'}`;
      wake();
    } else if (e.key === ' ' || e.key === 'Enter') toggle(hover);
    else return;
    e.preventDefault();
  });
  canvas.addEventListener('blur', () => {
    hover = -1;
    say();
    wake();
  });

  theme();
  canvas.hidden = false;
  root.querySelector('.hall-map').remove();
  say();
  resize();
  new ResizeObserver(resize).observe(root);
  onTheme(() => {
    theme();
    wake();
  });

  // Sedadla vyrostou, až když je úvod opravdu vidět.
  const begin = () => {
    if (document.documentElement.classList.contains('in-intro')) return false;
    seen = true;
    wake();
    return true;
  };
  if (!begin()) {
    const mo = new MutationObserver(() => begin() && mo.disconnect());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
}
