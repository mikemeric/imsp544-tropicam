// Scène 3D de la ligne n° 2 TROPICAM (Three.js r170, géométrie procédurale, aucune ressource distante)
import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';

const COL = {
  floor: 0x1b2a2a, wall: 0x223636, steel: 0x9fb3b8, inox: 0xc9d6d9, dark: 0x2c3e40,
  mango: 0xff9f1c, pine: 0xffd23f, leaf: 0x3bb273, red: 0xe63946, cyan: 0x4cc9f0, white: 0xf1f5f2,
};
// positions des postes le long de la ligne (x)
export const POS = { REC: -21, LAV: -13, EXT: -5, PAS: 3, REM: 11, ETI: 19 };

function mat(c, o = {}) { return new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? (o.m > 0.4 ? 0.32 : 0.64), metalness: o.m ?? 0.2, ...o.extra }); }

function labelSprite(text, sub, color = '#ffd23f', cw = 512) {
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = 160;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(11,24,24,0.88)'; g.beginPath();
  g.moveTo(18, 0); g.lineTo(cw, 0); g.lineTo(cw, 142); g.lineTo(cw - 18, 160); g.lineTo(0, 160); g.lineTo(0, 18); g.closePath(); g.fill();
  g.fillStyle = color; g.fillRect(0, 0, 10, 160);
  g.fillStyle = '#f1f5f2'; g.font = '700 54px "Barlow Condensed", sans-serif'; g.fillText(text, 30, 64);
  if (sub) { g.fillStyle = '#9fc5c0'; g.font = '500 36px "JetBrains Mono", monospace'; g.fillText(sub, 30, 124); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ toneMapped: false, map: tx, depthTest: false, transparent: true }));
  sp.scale.set(4.2, 1.31, 1); sp.renderOrder = 10;
  sp.userData.redraw = (t, s, c) => { const n = labelSprite(t, s, c, cw); sp.material.map.dispose(); sp.material.map = n.material.map; };
  return sp;
}

function markerSprite(symbol, bg) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.moveTo(64, 4); g.lineTo(124, 64); g.lineTo(64, 124); g.lineTo(4, 64); g.closePath(); g.fill();
  g.strokeStyle = '#0b1818'; g.lineWidth = 6; g.stroke();
  g.fillStyle = '#0b1818'; g.font = '700 64px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(symbol, 64, 70);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ toneMapped: false, map: tx, depthTest: false, transparent: true }));
  sp.scale.set(1.1, 1.1, 1); sp.renderOrder = 11;
  return sp;
}

function box(w, h, d, m) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); }
function cyl(rt, rb, h, m, seg = 20) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); }

function buildStation(id, M) {
  const g = new THREE.Group();
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; };
  switch (id) {
    case 'REC': {
      add(box(5, 0.15, 4, M.dark), 0, 0.08, 0);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        add(box(1.1, 0.7, 0.8, M.crate), -1.5 + i * 1.3, 0.5, -0.8 + j * 1.2);
        add(box(1.0, 0.15, 0.7, i % 2 ? M.pine : M.mango), -1.5 + i * 1.3, 0.92, -0.8 + j * 1.2);
      }
      add(box(1.2, 1.6, 1.2, M.steel), 1.9, 0.8, 0); // trémie
      break;
    }
    case 'LAV': {
      add(box(4.5, 1.1, 1.8, M.inox), 0, 0.55, 0);
      add(box(4.3, 0.08, 1.6, M.water), 0, 1.12, 0);
      for (let i = 0; i < 5; i++) add(cyl(0.05, 0.05, 0.9, M.steel, 8), -1.8 + i * 0.9, 1.6, 0);
      add(box(4.5, 0.06, 0.2, M.steel), 0, 2.05, 0);
      break;
    }
    case 'EXT': {
      for (let i = 0; i < 3; i++) {
        const p = add(cyl(0.55, 0.55, 3.2, M.inox), -1.6 + i * 1.6, 1.2, 0);
        p.rotation.z = Math.PI / 2; p.scale.set(1, 0.42, 1);
        add(box(0.4, 0.8, 0.6, M.dark), -1.6 + i * 1.6, 0.4, 0);
        add(cyl(0.3, 0.3, 0.5, M.motor), -1.6 + i * 1.6, 1.9, 0.0);
      }
      break;
    }
    case 'PAS': {
      add(box(1.6, 2.2, 1.0, M.inox), -1.2, 1.1, 0); // échangeur à plaques
      for (let i = 0; i < 9; i++) add(box(0.05, 1.9, 0.9, M.steel), -1.85 + i * 0.16, 1.1, 0);
      add(cyl(0.9, 0.9, 3.2, M.inox), 1.3, 1.6, 0); // cuve tampon aseptique
      add(cyl(0.9, 0.9, 0.1, M.steel), 1.3, 3.25, 0);
      add(cyl(0.08, 0.08, 2.6, M.steel, 8), 0.1, 2.6, 0).rotation.z = Math.PI / 2;
      add(box(0.6, 0.9, 0.3, M.panel), -1.2, 1.2, 0.7);
      break;
    }
    case 'REM': {
      add(cyl(1.4, 1.4, 1.0, M.inox), 0, 0.5, 0);
      const heads = new THREE.Group(); heads.position.set(0, 1.0, 0); g.add(heads);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2;
        const h = cyl(0.12, 0.12, 0.9, i === 3 ? M.red : M.steel, 10); h.position.set(Math.cos(a) * 1.0, 0.5, Math.sin(a) * 1.0); h.castShadow = true; heads.add(h);
      }
      g.userData.spin = heads;
      add(box(3.2, 0.1, 3.2, M.glass), 0, 2.2, 0);
      add(box(0.7, 1.2, 0.4, M.panel), 1.9, 0.9, 1.1);
      break;
    }
    case 'ETI': {
      add(box(2.0, 1.2, 1.4, M.steel), -1.3, 0.6, 0);
      add(cyl(0.35, 0.35, 0.4, M.white), -1.3, 1.5, 0);
      for (let i = 0; i < 3; i++) add(box(1.2, 0.15 + i * 0.4, 1.0, M.pallet), 1.4, 0.1 + i * 0.25, 0);
      add(box(1.2, 0.9, 1.0, M.film), 1.4, 0.9, 0);
      break;
    }
  }
  return g;
}

export function createScene(canvas, { onPick } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const levels = ['bas','moyen','haut'];
  let mode = 'auto';
  try {
    const old = localStorage.getItem('imsp544.quality');
    mode = old === 'eco' ? 'bas' : levels.includes(old) ? old : 'auto';
  } catch {}
  const cores = navigator.hardwareConcurrency || 4;
  const initial = navigator.deviceMemory <= 3 || cores <= 4 ? 0 :
    cores >= 8 && innerWidth >= 1000 ? 2 : 1;
  let quality, start, frames, streak, fps = 0;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0e1c1c);
  scene.fog = new THREE.Fog(0x0e1c1c, 45, 90);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
  camera.position.set(-6, 17, 26);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1, 0);
  controls.enableDamping = true; controls.dampingFactor = 0.12;
  controls.maxPolarAngle = Math.PI * 0.47; controls.minDistance = 5; controls.maxDistance = 55;
  controls.screenSpacePanning = false;

  scene.add(new THREE.HemisphereLight(0xcfe8e4, 0x536164, 1.6));
  const rim = new THREE.DirectionalLight(0xbdeaff, 0.85);
  rim.position.set(6, 8, -12);
  scene.add(rim);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-10, 22, 14);
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 15, bottom: -15 });
  scene.add(sun);

  const M = {
    dark: mat(COL.dark), steel: mat(COL.steel, { m: 0.6, r: 0.4 }), inox: mat(COL.inox, { m: 0.7, r: 0.3 }),
    crate: mat(0x6b4f2a), mango: mat(COL.mango), pine: mat(COL.pine), water: mat(0x4cc9f0, { extra: { transparent: true, opacity: 0.6 } }),
    motor: mat(0x2a6f97), panel: mat(0x1f3b3b, { extra: { emissive: 0x0a3a30 } }), red: mat(COL.red), white: mat(COL.white),
    glass: mat(0x9fe3ff, { extra: { transparent: true, opacity: 0.18 } }), pallet: mat(0x8a6a3a), film: mat(0xdfe9ea, { extra: { transparent: true, opacity: 0.75 } }),
    floor: mat(COL.floor, { r: 0.9 }), belt: mat(0x263535), bottle: mat(COL.mango, { extra: { emissive: 0x331a00 } }),
    hot: new THREE.MeshBasicMaterial({ color: COL.leaf, transparent: true, opacity: 0.0, depthWrite: false }),
  };

  // sol, marquages, murs
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), M.floor); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const lineM = new THREE.MeshBasicMaterial({ color: COL.pine });
  for (const z of [-3.4, 3.4]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(50, 0.12), lineM); l.rotation.x = -Math.PI / 2; l.position.set(-1, 0.01, z); scene.add(l); }
  const grid = new THREE.GridHelper(80, 40, 0x2f4a48, 0x223836); grid.position.y = 0.005; scene.add(grid);
  const wall = box(80, 8, 0.4, mat(COL.wall)); wall.position.set(0, 4, -12); scene.add(wall);
  // panneau TROPICAM
  const sign = labelSprite('TROPICAM · LIGNE N° 2', 'Douala-Bassa · Usine du futur', '#ff9f1c', 900); sign.scale.set(12, 2.13, 1); sign.position.set(-1, 6.6, -11.5); sign.material.depthTest = true; scene.add(sign);

  // convoyeur principal
  const belt = box(44, 0.12, 0.7, M.belt); belt.position.set(-1, 0.75, 2.6); scene.add(belt);
  for (let x = -22; x <= 20; x += 2) { const leg = box(0.1, 0.75, 0.6, M.steel); leg.position.set(x, 0.37, 2.6); scene.add(leg); }

  const stations = {}; const pickables = [];
  for (const id of Object.keys(POS)) {
    const g = buildStation(id, M); g.position.set(POS[id], 0, -2); scene.add(g);
    // zone cliquable (invisible) qui couvre le poste
    const hit = box(6.5, 4, 7, M.hot.clone()); hit.position.set(POS[id], 2, -0.5); hit.userData = { kind: 'station', id }; scene.add(hit); pickables.push(hit);
    const lab = labelSprite(id, '', '#ffd23f'); lab.position.set(POS[id], 4.6, -2); scene.add(lab);
    // en-cours (WIP) : pile de caisses entre ce poste et le suivant
    const wip = new THREE.Group(); wip.position.set(POS[id] + 4, 0, 0.2); scene.add(wip);
    stations[id] = { group: g, hit, label: lab, wip };
  }

  // flux de bouteilles/caisses sur le convoyeur
  const items = [];
  const itemGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
  for (let i = 0; i < 40; i++) { const b = new THREE.Mesh(itemGeo, M.bottle); b.position.set(-22 + i * 1.1, 0.98, 2.6); scene.add(b); items.push(b); }
  let flowSpeed = 1.0; // relatif

  // marqueurs (observations, fuites, capteurs)
  const markers = new THREE.Group(); scene.add(markers);

  function setWip(list) {
    const ids = Object.keys(POS);
    ids.forEach((id, i) => {
      const w = stations[id].wip;
      const n = list[i];
      if (w.userData.count === n) return;
      w.userData.count = n;
      for (const child of [...w.children]) {
        w.remove(child);
        child.geometry.dispose();
        if (child.isInstancedMesh) child.dispose();
        else {
          child.material.dispose();
          const index = pickables.indexOf(child);
          if (index >= 0) pickables.splice(index, 1);
        }
      }
      if (i >= list.length) return;
      const show = Math.min(n, 48);
      for (const material of [M.crate, M.pine]) {
        const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(.42,.32,.42), material, 48);
        batch.count = 0;
        for (let k = 0; k < show; k++) {
          if ((k % 3 ? M.crate : M.pine) !== material) continue;
          batch.setMatrixAt(batch.count++, new THREE.Matrix4().makeTranslation(
            k % 4 * .45 - .7, .16 + Math.floor(k / 12) * .33, Math.floor(k / 4) % 3 * .45 - .45));
        }
        batch.castShadow = true;
        w.add(batch);
      }
      const hit = box(2.2, 2, 1.8, M.hot.clone()); hit.position.set(0, 1, 0); hit.userData = { kind: 'wip', id: 'W' + i, n }; w.add(hit); pickables.push(hit);
    });
  }

  function setMarkers(list) {
    while (markers.children.length) { const c = markers.children[0]; markers.remove(c); c.material.map.dispose(); c.material.dispose(); const i = pickables.indexOf(c); if (i >= 0) pickables.splice(i, 1); }
    for (const mk of list) {
      const sp = markerSprite(mk.symbol || '!', mk.color || '#ffd23f');
      sp.position.set(mk.x, mk.y ?? 3.2, mk.z ?? 0.5);
      sp.userData = { kind: mk.kind, id: mk.id };
      markers.add(sp); pickables.push(sp);
    }
  }

  function setStationTag(id, text, sub, color) { stations[id]?.label.userData.redraw(text, sub, color); }

  // caméra : focus animé
  let tween = null;
  function focus(id) {
    const x = id && POS[id] !== undefined ? POS[id] : 0;
    const far = camera.aspect < 0.8 ? 1.9 : camera.aspect < 1.2 ? 1.65 : camera.aspect < 1.5 ? 0.95 : 0.85;
    const to = id ? { p: new THREE.Vector3(x - 2, 7 * Math.min(far, 1.4), 11 * Math.min(far, 1.4)), t: new THREE.Vector3(x, 1.2, -1) } : { p: new THREE.Vector3(-3, 18 * far, 28 * far), t: new THREE.Vector3(-1, 1, 0) };
    tween = { from: { p: camera.position.clone(), t: controls.target.clone() }, to, k: 0 };
  }

  // sélection
  const ray = new THREE.Raycaster(); const ptr = new THREE.Vector2(); let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); const dt = performance.now() - down.t; down = null;
    if (moved > 8 || dt > 600) return;
    const r = canvas.getBoundingClientRect();
    ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ptr, camera);
    const hits = ray.intersectObjects(pickables, false);
    // priorité aux marqueurs
    const best = hits.find((h) => h.object.isSprite) || hits[0];
    if (best && onPick) onPick(best.object.userData);
  });

  function highlight(id) {
    for (const k of Object.keys(stations)) stations[k].hit.material.opacity = k === id ? 0.10 : 0.0;
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const pr = quality === 'bas' ? 0.85 : quality === 'moyen' ? Math.min(devicePixelRatio, 1.25) : Math.min(2, Math.max(1.25, devicePixelRatio));
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function apply(level) {
    quality = levels[level];
    start = performance.now(); frames = streak = 0;
    renderer.shadowMap.enabled = sun.castShadow = level === 2;
    rim.visible = level > 0;
    scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    resize();
  }
  function setQuality(q) {
    mode = levels.includes(q) ? q : 'auto';
    try { localStorage.setItem('imsp544.quality', mode); } catch {}
    apply(mode === 'auto' ? initial : levels.indexOf(mode));
  }
  apply(mode === 'auto' ? initial : levels.indexOf(mode));
  function sample(now) {
    frames++;
    if (now - start < 3000) return;
    fps = 1000 * frames / (now - start);
    start = now; frames = 0;
    if (mode !== 'auto') return;
    const i = levels.indexOf(quality);
    const dir = fps < (i === 2 ? 52 : 32) && i > 0 ? -1 :
      fps > 58 && i < 2 ? 1 : 0;
    streak = Math.sign(streak) === dir ? streak + dir : dir;
    if (streak <= -2 || streak >= 5) apply(i + dir);
  }
  new ResizeObserver(() => { const first = !camera.userData.ready; resize(); if (first && canvas.clientWidth) { camera.userData.ready = true; focus(null); } }).observe(canvas);

  let last = performance.now(), paused = false;
  renderer.setAnimationLoop((now) => {
    if (paused) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    sample(now);
    if (tween) {
      tween.k = Math.min(1, tween.k + dt * 1.8); const e = 1 - Math.pow(1 - tween.k, 3);
      camera.position.lerpVectors(tween.from.p, tween.to.p, e); controls.target.lerpVectors(tween.from.t, tween.to.t, e);
      if (tween.k >= 1) tween = null;
    }
    for (const b of items) { b.position.x += dt * 1.6 * flowSpeed; if (b.position.x > 22) b.position.x -= 44; }
    const sp = stations.REM.group.userData.spin; if (sp) sp.rotation.y += dt * 1.2 * flowSpeed;
    controls.update();
    renderer.render(scene, camera);
  });
  document.addEventListener('visibilitychange', () => { paused = document.hidden; frames = streak = 0; start = last = performance.now(); });

  return {
    focus, highlight, setWip, setMarkers, setStationTag, setQuality, resize,
    setFlow(v) { flowSpeed = v; },
    get mode() { return mode; }, get fps() { return fps; }, get quality() { return quality; },
  };
}
