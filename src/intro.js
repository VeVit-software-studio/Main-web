// Vstup do webu: scroll otevře notebook a kamera vletí do jeho obrazovky.
import {
  BoxGeometry, CanvasTexture, DirectionalLight, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShadowMaterial,
  SRGBColorSpace, TextureLoader, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp, cssColor, fit, makeRenderer, onTheme, seg, smooth, studioLight } from './scene.js';

const W = 3.3;
const D = 2.2;
const SCREEN_W = 3.1;
const SCREEN_H = 1.94;

export function initIntro(root) {
  const stage = root.querySelector('[data-intro-stage]');
  const canvas = root.querySelector('canvas');
  const text = root.querySelector('[data-intro-text]');
  const hint = root.querySelector('[data-intro-hint]');
  const skip = root.querySelector('.intro-skip');
  const html = document.documentElement;

  const renderer = makeRenderer(canvas);
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.4, 80);
  studioLight(renderer, scene, 0.5);

  const sun = new DirectionalLight('#fff8ec', 1.7);
  sun.position.set(-3.5, 6, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 6;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  scene.add(sun);

  const floor = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.32 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Tělo
  const metal = new MeshStandardMaterial({ color: '#cfd8d3', metalness: 0.85, roughness: 0.38 });
  const dark = new MeshStandardMaterial({ color: '#0d1613', metalness: 0.1, roughness: 0.6 });
  const laptop = new Group();
  scene.add(laptop);
  const base = new Mesh(new RoundedBoxGeometry(W, 0.11, D, 4, 0.05), metal);
  base.position.y = 0.055;
  base.castShadow = base.receiveShadow = true;
  laptop.add(base);

  const well = new Mesh(new BoxGeometry(2.86, 0.004, 1.0), dark);
  well.position.set(0, 0.111, -0.36);
  laptop.add(well);
  const cols = 14;
  const rows = 5;
  const keys = new InstancedMesh(new RoundedBoxGeometry(0.17, 0.02, 0.16, 2, 0.01), new MeshStandardMaterial({ color: '#25332d', roughness: 0.75 }), cols * rows);
  const m = new Matrix4();
  for (let i = 0; i < cols * rows; i++) {
    m.setPosition(((i % cols) - (cols - 1) / 2) * 0.2, 0.122, -0.36 + (Math.floor(i / cols) - (rows - 1) / 2) * 0.192);
    keys.setMatrixAt(i, m);
  }
  laptop.add(keys);
  const pad = new Mesh(new BoxGeometry(1.15, 0.004, 0.68), new MeshStandardMaterial({ color: '#bcc7c1', metalness: 0.7, roughness: 0.45 }));
  pad.position.set(0, 0.111, 0.64);
  laptop.add(pad);

  // Víko se otáčí kolem pantu vzadu
  const lid = new Group();
  lid.position.set(0, 0.115, -D / 2 + 0.03);
  laptop.add(lid);
  const shell = new Mesh(new RoundedBoxGeometry(W, 0.07, D - 0.03, 4, 0.034), metal);
  shell.position.set(0, 0.035, (D - 0.03) / 2);
  shell.castShadow = true;
  lid.add(shell);
  const bezel = new Mesh(new PlaneGeometry(W - 0.07, D - 0.1), dark);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(0, -0.001, D / 2 - 0.015);
  lid.add(bezel);

  const art = document.createElement('canvas');
  art.width = 1600;
  art.height = 1000;
  const map = new CanvasTexture(art);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const glow = new MeshBasicMaterial({ map, toneMapped: false });
  const screen = new Mesh(new PlaneGeometry(SCREEN_W, SCREEN_H), glow);
  screen.rotation.x = Math.PI / 2;
  screen.position.set(0, -0.006, D / 2 - 0.005);
  lid.add(screen);
  // Čistý list přes obrazovku, aby se kreslený úvod nepral s tím skutečným.
  const blank = new Mesh(screen.geometry, new MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false }));
  blank.rotation.copy(screen.rotation);
  blank.position.set(0, -0.012, D / 2 - 0.005);
  lid.add(blank);

  const logo = new Mesh(new PlaneGeometry(0.52, 0.52), new MeshBasicMaterial({ transparent: true, opacity: 0 }));
  logo.rotation.x = -Math.PI / 2;
  logo.position.set(0, 0.0715, D / 2);
  lid.add(logo);
  new TextureLoader().load('/logo-mark-128.png', (t) => {
    t.colorSpace = SRGBColorSpace;
    logo.material.map = t;
    logo.material.opacity = 1;
    logo.material.needsUpdate = true;
    draw();
  });

  // Na obrazovce je úvod tohoto webu, do kterého pak vletíme.
  function paint() {
    const c = art.getContext('2d');
    const col = (n) => `#${cssColor(n).getHexString()}`;
    c.fillStyle = col('--bg');
    c.fillRect(0, 0, 1600, 1000);
    c.fillStyle = col('--ink');
    c.font = '600 92px "Mona Sans", sans-serif';
    c.letterSpacing = '-3px';
    ['Weby a rezervační', 'systémy na míru,', 's cenou předem'].forEach((l, i) => c.fillText(l, 90, 360 + i * 94));
    c.fillStyle = col('--accent');
    c.beginPath();
    c.roundRect(90, 640, 330, 80, 14);
    c.fill();
    c.fillStyle = col('--on-accent');
    c.font = '600 30px "Mona Sans", sans-serif';
    c.letterSpacing = '0px';
    c.textAlign = 'center';
    c.fillText('Domluvit konzultaci', 255, 690);
    c.textAlign = 'left';
    for (let r = 0; r < 7; r++) {
      const n = 7 + r;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * 0.115;
        const R = 470 + r * 54;
        const taken = (i * 7 + r * 5) % 4 === 0;
        c.fillStyle = r === 3 && (i === 5 || i === 6) ? col('--sun') : taken ? col('--seat-taken') : col('--seat');
        c.save();
        c.translate(1180 + Math.sin(a) * R * 0.72, 1110 - Math.cos(a) * R * 0.72);
        c.rotate(a);
        c.scale(0.72, 0.72);
        c.beginPath();
        c.roundRect(-19, -17, 38, 34, 8);
        c.fill();
        c.restore();
      }
    }
    map.needsUpdate = true;
    blank.material.color = cssColor('--bg');
  }

  // Konečná poloha kamery: kolmo na otevřenou obrazovku, která vyplní okno.
  const OPEN = (108 * Math.PI) / 180;
  const end = { pos: new Vector3(), quat: new Quaternion() };
  const start = { pos: new Vector3(), look: new Vector3() };
  const helper = new Object3D();
  function aim() {
    lid.rotation.x = -OPEN;
    scene.updateMatrixWorld(true);
    const centre = screen.getWorldPosition(new Vector3());
    const normal = new Vector3(0, 0, 1).transformDirection(screen.matrixWorld);
    const up = new Vector3(0, 1, 0).transformDirection(screen.matrixWorld);
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const dist = Math.min(SCREEN_H / (2 * half), SCREEN_W / (2 * half * camera.aspect)) * 0.97;
    end.pos.copy(centre).addScaledVector(normal, dist);
    m.lookAt(end.pos, centre, up);
    end.quat.setFromRotationMatrix(m);
    const far = Math.max(1, 0.95 / camera.aspect);
    start.pos.set(-2.1, 3.1, 7.4).multiplyScalar(far);
    start.look.set(0, 0.95 * Math.min(far, 1.5), 0);
  }

  let p = -1;
  function pose(value) {
    p = value;
    const open = smooth(seg(p, 0.03, 0.46));
    const fly = smooth(seg(p, 0.4, 0.93));
    const lit = smooth(seg(p, 0.2, 0.42));
    lid.rotation.x = -OPEN * open;
    glow.color.setScalar(0.03 + 0.97 * lit);

    helper.position.copy(start.pos);
    helper.position.x *= 1 - open * 0.75;
    helper.up.set(0, 1, 0);
    m.lookAt(helper.position, start.look, helper.up);
    helper.quaternion.setFromRotationMatrix(m);
    camera.position.lerpVectors(helper.position, end.pos, fly);
    camera.quaternion.slerpQuaternions(helper.quaternion, end.quat, fly);

    blank.material.opacity = smooth(seg(p, 0.7, 0.88));
    skip.style.opacity = String(1 - seg(p, 0.5, 0.62));
    skip.style.pointerEvents = p > 0.6 ? 'none' : '';
    const away = smooth(seg(p, 0.08, 0.3));
    text.style.opacity = String(1 - away);
    text.style.transform = `translateY(${-40 * away}px)`;
    hint.style.opacity = String(1 - seg(p, 0, 0.08));
    stage.style.opacity = String(1 - seg(p, 0.9, 1));
    html.classList.toggle('in-intro', p < 0.93);
  }

  function draw() {
    renderer.render(scene, camera);
  }

  const target = () => clamp(scrollY / Math.max(1, root.offsetHeight - stage.offsetHeight));
  let raf = 0;
  let last = 0;
  function tick(now) {
    raf = 0;
    const t = target();
    const d = t - p;
    const k = 1 - Math.exp(-Math.min(120, now - last) / 90);
    last = now;
    pose(Math.abs(d) < 0.0006 ? t : p + d * k);
    if (p < 1) draw();
    if (p !== t) raf = requestAnimationFrame(tick);
  }
  const wake = () => {
    if (raf || target() === p) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  function resize() {
    if (!fit(renderer, camera, stage)) return;
    aim();
    pose(target());
    draw();
  }

  paint();
  resize();
  addEventListener('scroll', wake, { passive: true });
  new ResizeObserver(resize).observe(stage);
  document.fonts?.load('600 92px "Mona Sans"', 'ě a').then(() => {
    paint();
    draw();
  });
  onTheme(() => {
    paint();
    draw();
  });
}
