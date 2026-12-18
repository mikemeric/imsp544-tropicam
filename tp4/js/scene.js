// Scène 3D de la ligne n° 2 TROPICAM (Three.js r170, géométrie procédurale, aucune ressource distante)
import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';

import {hall, filler, machines, resin, sleeve, carton} from './atelier.js';
const COL = {
  floor: 0x8c999d, wall: 0x223636, steel: 0x9fb3b8, inox: 0xc9d6d9, dark: 0x2c3e40,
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
  g.fillStyle = '#f1f5f2'; g.font = '700 63px "Barlow Condensed", sans-serif'; g.fillText(text, 30, 67, cw-48);
  if (sub) { g.fillStyle = '#9fc5c0'; g.font = '600 44px "JetBrains Mono", monospace'; g.fillText(sub, 30, 132, cw-48); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ toneMapped: false, map: tx, depthTest: false, depthWrite: false, transparent: true }));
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
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ toneMapped: false, map: tx, depthTest: false, depthWrite: false, transparent: true }));
  sp.scale.set(.84, .84, 1); sp.renderOrder = 11;
  return sp;
}

function box(w, h, d, m) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); }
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
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd3e7ed);
  scene.fog = new THREE.Fog(0xd3e7ed, 45, 90);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
  camera.position.set(-6, 17, 26);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1, 0);
  controls.enableDamping = true; controls.dampingFactor = 0.12;
  controls.maxPolarAngle = Math.PI * 0.47; controls.minDistance = 5; controls.maxDistance = 65;
  controls.screenSpacePanning = false;

  scene.add(new THREE.HemisphereLight(0xf5fbff, 0x968974, .82));
  const rim = new THREE.DirectionalLight(0xcceaff, 0.53);
  rim.position.set(6, 8, -12);
  scene.add(rim);
  const sun = new THREE.DirectionalLight(0xffe6bd, 2.75); sun.position.set(-13, 17, 9);
  // Ombres fixes de l'architecture et des machines, recalculées au changement de lot.
  renderer.shadowMap.autoUpdate=false;
  sun.shadow.normalBias=.021; sun.shadow.bias=-.00022;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 29, bottom: -29 });
  scene.add(sun);

  const M = {
    dark: mat(COL.dark), steel: mat(COL.steel, { m: 0.6, r: 0.4 }), inox: mat(COL.inox, { m: 0.7, r: 0.3 }),
    crate: carton('#bd8750'), mango: mat(COL.mango), pine: carton('#eab448'), water: mat(0x4cc9f0, { extra: { transparent: true, opacity: 0.6 } }),
    motor: mat(0x2a6f97), panel: mat(0x1f3b3b, { extra: { emissive: 0x0a3a30 } }), red: mat(COL.red), white: mat(COL.white),
    glass: mat(0x9fe3ff, { extra: { transparent: true, opacity: 0.18 } }), pallet: mat(0x8a6a3a), film: mat(0xdfe9ea, { extra: { transparent: true, opacity: 0.75 } }),
    floor: mat(COL.floor, { r: .35, m: .14 }), belt: mat(0x263535), bottle: mat(0xff8000, { r:.27, m:.02, extra: { emissive: 0x4c1700 } }),
    hot: new THREE.MeshBasicMaterial({ color: COL.leaf, transparent: true, opacity: 0.0, depthWrite: false }),
  };

  // sol, marquages, murs
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), M.floor); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const lineM = new THREE.MeshBasicMaterial({ color: COL.pine });
  for (const z of [-3.4, 3.4]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(50, 0.12), lineM); l.rotation.x = -Math.PI / 2; l.position.set(-1, 0.01, z); scene.add(l); }
  resin(scene,M.floor); machines(scene,POS); const back = hall(scene);
  const belt = box(43,.12,.7,M.belt);belt.position.set(-.5,.75,2.6);scene.add(belt);

  const stations = {}; const pickables = [];
  for (const id of Object.keys(POS)) {
    const g = new THREE.Group(); if(id==="REM") filler(g); g.position.set(POS[id], 0, -2); scene.add(g);
    // zone cliquable (invisible) qui couvre le poste
    const hit = box(6.5, 4, 7, M.hot.clone()); hit.position.set(POS[id], 2, -0.5); hit.userData = { kind: 'station', id }; scene.add(hit); pickables.push(hit);
    const lab = labelSprite(id, '', '#ffd23f'); lab.position.set(POS[id], 5.1, -2); Object.assign(lab.userData,{kind:"station",id}); pickables.push(lab); scene.add(lab);
    // en-cours (WIP) : pile de caisses entre ce poste et le suivant
    const wip = new THREE.Group(); wip.position.set(POS[id] + 4, 0, 0.2); scene.add(wip);
    stations[id] = { group: g, hit, label: lab, wip };
  }

  // flux de bouteilles/caisses sur le convoyeur
  const profile = [[.01,0],[.105,0],[.128,.028],[.128,.065],[.119,.08],[.128,.094],
    [.128,.308],[.119,.319],[.127,.334],[.127,.36],[.12,.39],[.103,.424],[.061,.462],[.054,.49],[.054,.54],[0,.54]];
  const pet=new THREE.MeshStandardMaterial({color:0xe5faff,transparent:true,opacity:.22,roughness:.08,metalness:.53,depthWrite:false});
  const shell=new THREE.InstancedMesh(new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),16),pet,30);
  const bottles=new THREE.InstancedMesh(new THREE.LatheGeometry(profile.slice(0,13).map(([x,y])=>new THREE.Vector2(x*.94,y*.975)),16),M.bottle,30);
  const caps=new THREE.InstancedMesh(new THREE.CylinderGeometry(.062,.062,.07,16),M.white,30);
  const labels=new THREE.InstancedMesh(new THREE.CylinderGeometry(.13,.13,.21,20,1,true,Math.PI/2),sleeve(),30);
  const fruit=new THREE.InstancedMesh(new THREE.SphereGeometry(.15,10,7),new THREE.MeshStandardMaterial({roughness:.46}),24);
  for(let i=0;i<24;i++)fruit.setColorAt(i,new THREE.Color([0xffdb72,0xf5bd37,0xf77932][i%3]));
  const move=new THREE.Matrix4(),flow=[bottles,caps,labels,shell,fruit];
  for(const mesh of flow){mesh.frustumCulled=false;scene.add(mesh);}
  const fruitScale=new THREE.Vector3(1.27,1,.87);
  let travel=0;
  let flowSpeed = 1.0; // relatif

  // marqueurs (observations, fuites, capteurs)
  const markers = new THREE.Group(); scene.add(markers);

  function setWip(list) {
    const ids = Object.keys(POS);
    ids.forEach((id, i) => {
      const w = stations[id].wip;
      const n = list[i];
      if (w.userData.count === n) return;
      renderer.shadowMap.needsUpdate=true;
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
    const far = Math.max(.96, Math.min(1.65, 1.68/camera.aspect));
    const to = id ? { p: new THREE.Vector3(x - 2.75, 4.32, 7.72), t: new THREE.Vector3(x, 2.1, -1.5) } : { p: new THREE.Vector3(-1, 21 * far, 28 * far), t: new THREE.Vector3(-1, 1, 0) };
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
    const best = hits.find(h => h.object.isSprite && h.object.userData.kind !== 'station') ||
      hits.find(h => h.object.isSprite) || hits[0];
    if (best && onPick) onPick(best.object.userData);
  });

  function highlight(id) {
    for (const k of Object.keys(stations)) stations[k].hit.material.opacity = k === id ? 0.026 : 0.0;
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const pr = quality === 'bas' ? 1 : quality === 'moyen' ? Math.min(devicePixelRatio, 1.25) : Math.min(2, Math.max(1.25, devicePixelRatio));
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function apply(level) {
    quality = levels[level];
    start = performance.now(); frames = streak = 0;
    renderer.shadowMap.enabled = sun.castShadow = true;
    const size = [1024,1536,2048][level];
    if(sun.shadow.mapSize.x!==size){
      sun.shadow.map?.dispose(); sun.shadow.map=null;
      sun.shadow.mapSize.set(size,size);
    }
    renderer.shadowMap.needsUpdate=true;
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
    travel=(travel+dt*1.6*flowSpeed)%221;
    labels.count=0;
    for(let i=0;i<30;i++){
      const path=(travel+i*13/30)%13;
      const x=11+Math.max(0,path-3),z=Math.min(2.6,path-.4);
      move.makeTranslation(x,.816,z);
      bottles.setMatrixAt(i,move);shell.setMatrixAt(i,move);
      caps.setMatrixAt(i,move.makeTranslation(x,1.346,z));
      if(x>=19)labels.setMatrixAt(labels.count++,move.makeTranslation(x,1.018,z));
    }
    for(let i=0;i<24;i++){
      move.makeRotationY(i*1.8+travel*.25).scale(fruitScale);
      move.setPosition(-22+(travel+i*17/24)%17,.96,2.6+(i%2?.1:-.1));
      fruit.setMatrixAt(i,move);
    }
    for(const mesh of flow)mesh.instanceMatrix.needsUpdate=true;
    back.visible=camera.position.z>-5;
    for(const {label} of Object.values(stations)){
      const dist=label.position.distanceTo(camera.position);
      const width=Math.min(7.05,Math.max(3,dist*.157));
      label.scale.set(width,width*.3125,1);
    }
    for(const mark of markers.children){
      const size=Math.max(.65,mark.position.distanceTo(camera.position)*.043);
      mark.scale.set(size,size,1);
    }
    const sp = stations.REM.group.userData.spin; if (sp) sp.rotation.y += dt * 0.78 * flowSpeed;
    stations.REM.group.userData.fill();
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
