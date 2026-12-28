// The live 3D scenes: the shelf on the home page and the spinning product on product pages.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { buildModel, POSE } from './models.js';
import { COLOURS } from './data.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function makeStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.45;
  const hemi = new THREE.HemisphereLight('#ffffff', '#c9d6cf', 0.8);
  const key = new THREE.DirectionalLight('#ffffff', 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 12; key.shadow.blurSamples = 16; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.05;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: '#0b2a20', opacity: 0.22 }));
  floor.receiveShadow = true;
  scene.add(hemi, key, key.target, floor);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 100);

  let live = true, raf = 0, last = 0;
  const steps = new Set();
  const frame = now => {
    raf = 0;
    if (!live) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    for (const s of [...steps]) if (s(dt, now) === false) steps.delete(s);
    renderer.render(scene, camera);
    if (steps.size) wake(); else last = 0;
  };
  // Draws only while something moves, so an idle page costs no battery.
  const wake = () => { if (!raf && live) raf = requestAnimationFrame(frame); };
  return {
    renderer, scene, camera, key, hemi, wake,
    animate(fn) { steps.add(fn); wake(); },
    destroy() {
      live = false; cancelAnimationFrame(raf);
      scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
      scene.environment.dispose(); pm.dispose(); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}

function setShadowArea(key, x, y) {
  const c = key.shadow.camera;
  c.left = -x; c.right = x; c.top = y; c.bottom = -y; c.near = 0.1; c.far = 30; c.updateProjectionMatrix();
}

// Fall, squash, settle. Returns a step function for animate().
function drop(obj, height, delay, done) {
  let t = -delay; const base = obj.userData.base || 0;
  const fall = 0.3;
  obj.visible = false; obj.userData.waiting = true;
  return dt => {
    t += dt;
    if (t < 0) return true;
    obj.visible = true; obj.userData.waiting = false;
    if (t < fall) { obj.position.y = base + height * (1 - (t / fall) ** 2); obj.scale.set(0.97, 1.05, 0.97); return true; }
    const u = t - fall, k = Math.exp(-u * 11) * Math.cos(u * 30) * 0.16;
    obj.position.y = base; obj.scale.set(1 + k * 0.6, 1 - k, 1 + k * 0.6);
    if (u > 0.55) { obj.scale.set(1, 1, 1); done?.(); return false; }
    return true;
  };
}
function hop(obj) {
  let t = 0; const up = 0.36, base = obj.userData.base || 0;
  return dt => {
    t += dt;
    if (t < up) { const p = t / up; obj.position.y = base + 4 * 0.34 * p * (1 - p); return true; }
    const u = t - up, k = Math.exp(-u * 12) * Math.cos(u * 30) * 0.12;
    obj.position.y = base; obj.scale.set(1 + k * 0.6, 1 - k, 1 + k * 0.6);
    if (u > 0.45) { obj.scale.set(1, 1, 1); return false; }
    return true;
  };
}

const LINE_UP = [
  // id, colour, size, gap before the next one, what it stands on
  ['wiggle', 'cobalt', 1.3, 0.12], ['reel', 'moss', 1.05, 0.1], ['toot', 'sky', 0.86, 0, 'reel'],
  ['loaf', 'blush', 1.5, 0.12], ['hum', 'tomato', 1, 0.14], ['ring', 'milk', 0.86, 0, 'hum'],
  ['puff', 'moss', 1.4, 0.14], ['gumdrop', 'cobalt', 1.05, 0.12], ['noon', 'blush', 0.95, 0, 'gumdrop'], ['totem', 'sky', 1.2, 0],
];

export function heroShelf(canvas, onPick) {
  const st = makeStage(canvas), by = {};
  const items = LINE_UP.map(([id, colour, size, gap, on]) => {
    const wrap = new THREE.Group(), m = buildModel(id, COLOURS[colour].hex, COLOURS[colour].accent);
    m.scale.setScalar(size); m.rotation.y = POSE[id]; wrap.add(m);
    const b = new THREE.Box3().setFromObject(m);
    wrap.userData = { id, colour, w: b.max.x - b.min.x, h: b.max.y, cx: (b.max.x + b.min.x) / 2, gap, base: 0, on };
    if (on) { wrap.userData.base = by[on].userData.h - 0.01; wrap.position.y = wrap.userData.base; by[on].add(wrap); } else st.scene.add(wrap);
    return by[id] = wrap;
  });
  let shown = [], started = false;
  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const r = w / h;
    const pick = r < 1.25 ? ['reel', 'loaf', 'hum'] : r < 1.9 ? ['wiggle', 'reel', 'loaf', 'hum', 'puff'] : LINE_UP.map(l => l[0]);
    const row = items.filter(i => { if (i.userData.on) return false; const on = pick.includes(i.userData.id); i.visible = on && !i.userData.waiting; return on; });
    shown = items.filter(i => pick.includes(i.userData.on || i.userData.id));
    let x = 0;
    for (const i of row) { i.position.x = x - i.userData.cx + i.userData.w / 2; x += i.userData.w + i.userData.gap; }
    const total = x - row.at(-1).userData.gap;
    for (const i of row) i.position.x -= total / 2;
    const tan = Math.tan(10 * Math.PI / 180);
    const d = Math.max(total * 1.05 / (2 * tan * r), 2.75 / (2 * tan)) + 0.6;
    st.camera.aspect = r;
    const mid = tan * d - 0.42;                       // keeps the floor line near the bottom edge
    st.camera.position.set(0, mid + d * 0.16, d); st.camera.lookAt(0, mid, 0); st.camera.updateProjectionMatrix();
    st.key.position.set(-5, 9, 7); setShadowArea(st.key, total * 0.62 + 1.5, 5);
    st.renderer.setSize(w, h, false);
    st.wake();
  }
  layout();
  if (!started) {
    started = true;
    if (!calm) shown.forEach((i, n) => st.animate(drop(i, 4.2, 0.12 + n * 0.07 + (i.userData.on ? 0.16 : 0))));
  }
  const ro = new ResizeObserver(layout); ro.observe(canvas);
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  const at = e => {
    const b = canvas.getBoundingClientRect();
    pt.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
    ray.setFromCamera(pt, st.camera);
    const hit = ray.intersectObjects(shown, true)[0];
    if (!hit) return null;
    let o = hit.object; while (!items.includes(o)) o = o.parent;
    return o;
  };
  canvas.addEventListener('pointermove', e => { canvas.style.cursor = at(e) ? 'pointer' : ''; });
  canvas.addEventListener('click', e => {
    const o = at(e); if (!o) return;
    if (!calm) st.animate(hop(o));
    const top = o.getWorldPosition(new THREE.Vector3()); top.y += o.userData.h; top.project(st.camera);
    onPick(o.userData.id, o.userData.colour, (top.x + 1) / 2, (1 - top.y) / 2 * canvas.clientHeight);
  });
  return () => { ro.disconnect(); st.destroy(); };
}

export function productStage(canvas, id, colour) {
  const st = makeStage(canvas);
  const spin = new THREE.Group(); st.scene.add(spin);
  let model, yaw = 0, vel = 0, dragging = false, lit = false, size, centre;
  const bulb = new THREE.PointLight('#ffc983', 0, 9, 1.6); st.scene.add(bulb);
  const glows = [];
  function put(c) {
    if (model) { spin.remove(model); model.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
    model = buildModel(id, COLOURS[c].hex, COLOURS[c].accent); model.rotation.y = POSE[id]; spin.add(model);
    glows.length = 0;
    model.traverse(o => { if (o.material?.userData.glow) { glows.push(o); o.castShadow = false; } });
    const b = new THREE.Box3().setFromObject(model); size = b.getSize(new THREE.Vector3()); centre = b.getCenter(new THREE.Vector3());
    light(lit, true);
  }
  function light(on) {
    lit = on;
    for (const g of glows) g.material.emissiveIntensity = on ? 1.5 : 0.22;
    if (glows[0]) { const y = glows[0].getWorldPosition(new THREE.Vector3()).y; bulb.position.set(0, id === 'puff' ? y + 0.02 : y, id === 'puff' ? 0 : 0.05); }
    bulb.intensity = on ? (id === 'puff' ? 9 : 6) : 0;
    st.key.intensity = on ? 0.4 : 2.1; st.hemi.intensity = on ? 0.35 : 0.8; st.scene.environmentIntensity = on ? 0.2 : 0.45;
    st.wake();
  }
  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const r = w / h, tan = Math.tan(10 * Math.PI / 180);
    // Same framing as the still image, so swapping one for the other doesn't jump.
    const R = Math.max(size.y, size.x * 1.02) * 0.5, d = R / tan / 0.7 / Math.min(1, r), el = 0.24;
    st.camera.aspect = r; st.camera.position.set(0, centre.y + d * Math.sin(el), d * Math.cos(el));
    st.camera.lookAt(0, centre.y - size.y * 0.02, 0); st.camera.updateProjectionMatrix();
    st.key.position.set(-3.2, centre.y + 5, 3.2); st.key.target.position.set(0, centre.y, 0); setShadowArea(st.key, 2.4, 2.4);
    st.renderer.setSize(w, h, false); st.wake();
  }
  put(colour); layout();
  const ro = new ResizeObserver(layout); ro.observe(canvas);
  const glide = dt => {
    if (dragging) return false;
    vel *= Math.exp(-dt * 3.2); yaw += vel * dt; spin.rotation.y = yaw;
    return Math.abs(vel) > 0.02;
  };
  let px = 0, pt = 0;
  canvas.addEventListener('pointerdown', e => { dragging = true; px = e.clientX; pt = e.timeStamp; vel = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    const d = (e.clientX - px) * 0.011; yaw += d; vel = d / Math.max(0.008, (e.timeStamp - pt) / 1000);
    px = e.clientX; pt = e.timeStamp; spin.rotation.y = yaw; st.wake();
  });
  const end = () => { if (!dragging) return; dragging = false; vel = Math.max(-9, Math.min(9, vel)); if (!calm) st.animate(glide); };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('keydown', e => {
    const d = { ArrowLeft: -0.3, ArrowRight: 0.3 }[e.key]; if (!d) return;
    e.preventDefault(); yaw += d; spin.rotation.y = yaw; st.wake();
  });
  return {
    colour(c) { put(c); layout(); if (!calm) st.animate(hop(spin)); },
    light,
    destroy() { ro.disconnect(); st.destroy(); },
  };
}
