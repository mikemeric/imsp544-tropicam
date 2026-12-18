// IMSP 544 — Usine du futur TROPICAM : application étudiant
import { VERSION, CASE, makeCase, STATIONS, ENERGY, OBSERVATIONS, SMED_OPS, SMED_ACTIONS, TPM_ACTIONS, ISHIKAWA, LAYOUTS, SENSORS, AM_PARTS, futureLine, simulateYear, npv } from './data.js';
import { buildItems, itemScore, seanceScore, isCorrect, parseNum, MAX_TRIES, COEF, projectBudget, projectGains, textScore, codirQuestions } from './items.js';
import { createScene, POS } from './scene.js';
import { buildReport } from './report.js';

const KEY = 'imsp544.v1.state';
const $ = (s, r = document) => r.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};
const fmt = (x, d = 2) => (isFinite(x) ? Number(x).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');

// ---------------- État ----------------
let S = load();
let C = S ? makeCase(S.seedStr) : null;
let ITEMS = [];
let view = 'mission'; let currentPoste = null; let ultrason = false; let sensorView = false;
function blank(team, seedStr) {
  return { v: VERSION, team, seedStr, seance: 1, ans: {}, choices: {}, locks: {}, flags: {}, measured: { chrono: {}, gmao: {}, pince: {}, plaque: {}, wip: {}, misc: {} }, leaks: [], log: [], created: new Date().toISOString() };
}
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function save() { if (S) { S.saved = new Date().toISOString(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Échec de sauvegarde locale. Exportez votre dossier JSON.'); } } }
function log(type, data) { S.log.push({ t: Date.now(), s: S.seance, type, data }); if (S.log.length > 2000) S.log.shift(); }
function refreshItems() { ITEMS = C ? buildItems(C, S) : []; }
const item = (id) => ITEMS.find((i) => i.id === id);

// ---------------- Scène ----------------
const scene = createScene($('#c3d'), { onPick });
function toast(msg, ms = 3200) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms); }

function syncScene() {
  if (!C) return;
  scene.setWip(C.wip);
  for (const s of C.stations) scene.setStationTag(s.id, s.id, s.nom.split(' ')[0], '#ffd23f');
  scene.setFlow(1);
  const mk = [];
  if (S.seance === 1) {
    OBSERVATIONS.forEach((o, i) => mk.push({ kind: 'obs', id: o.id, symbol: S.ans['s1_m_' + o.id] ? '✓' : '!', color: S.ans['s1_m_' + o.id] ? '#3bb273' : '#ffd23f', x: POS[o.poste] + (i % 2 ? 1.6 : -1.6), y: 3.4, z: 1.2 }));
  }
  if (S.seance === 2) {
    mk.push({ kind: 'local', id: 'LOCAL', symbol: '⚡', color: '#4cc9f0', x: -25.5, y: 2.6, z: -6 });
    if (ultrason) for (const p of leakPoints()) mk.push({ kind: 'leak', id: p.id, symbol: S.leaks.includes(p.id) ? '✓' : '?', color: S.leaks.includes(p.id) ? '#e63946' : '#4cc9f0', x: p.x, y: p.y, z: p.z });
  }
  if (S.seance === 3 && S.flags.simulate3) {
    const fl = futureLine(C, S.choices);
    for (const s of fl.st) scene.setStationTag(s.id, s.id, `${fmt(s.debit, 2)} lot/h`, s.id === fl.goulot.id ? '#e63946' : '#3bb273');
    scene.setFlow(1.35);
  }
  if (S.seance === 4 && sensorView) {
    for (const sn of SENSORS) {
      const x = sn.poste in POS ? POS[sn.poste] : (sn.poste === 'NEP' ? POS.PAS + 2 : sn.poste === 'STK' ? 23 : -1);
      const on = (S.choices.sensors || []).includes(sn.id);
      mk.push({ kind: 'sensor', id: sn.id, symbol: on ? '◉' : '+', color: on ? '#3bb273' : '#4cc9f0', x: x + (parseInt(sn.id.slice(1)) % 3 - 1) * 1.3, y: 3.0 + (parseInt(sn.id.slice(1)) % 2) * 0.9, z: 1.6 });
    }
  }
  scene.setMarkers(mk);
}
function leakPoints() {
  // 3 vraies fuites parmi 8 points d'écoute répartis sur le réseau d'air comprimé
  const pts = [
    { id: 'F1', x: -24, y: 2.4, z: -6 }, { id: 'F2', x: POS.ETI - 1, y: 2.2, z: 0.8 }, { id: 'F3', x: POS.REM, y: 3.6, z: 0.4 },
    { id: 'X1', x: POS.REC, y: 3.2, z: 0.6 }, { id: 'X2', x: POS.LAV + 1, y: 2.6, z: 0.8 }, { id: 'X3', x: POS.EXT, y: 3.5, z: 0.6 },
    { id: 'X4', x: POS.PAS - 1.5, y: 3.6, z: 0.6 }, { id: 'X5', x: 15, y: 2.4, z: 0.8 },
  ];
  return pts;
}
function leakDb(id) { const real = C.expected.s2.leaks.find((l) => l.id === id); return real ? Math.round(62 + real.kw * 9) : 18 + (id.charCodeAt(1) % 9); }

function onPick(u) {
  if (!C) return;
  if (u.kind === 'station') { currentPoste = u.id; view = 'poste'; scene.focus(u.id); scene.highlight(u.id); render(); openPanelMobile(); }
  else if (u.kind === 'wip') {
    const i = parseInt(u.id.slice(1)); S.measured.wip[i] = C.wip[i]; log('wip', i); save();
    toast(`En-cours entre ${C.stations[i].nom.split(' ')[0]} et ${C.stations[i + 1].nom.split(' ')[0]} : ${C.wip[i]} lots`);
    if (view === 'carnet') render();
  } else if (u.kind === 'obs') openObservation(u.id);
  else if (u.kind === 'leak') openLeak(u.id);
  else if (u.kind === 'local') openLocal();
  else if (u.kind === 'sensor') toggleSensor(u.id);
}

// ---------------- Interface générale ----------------
const SEANCES = [
  { n: 1, t: 'Audit des flux', l: 'L1' }, { n: 2, t: 'Énergie', l: 'L2' }, { n: 3, t: 'Lean', l: 'L3' },
  { n: 4, t: 'Numérique', l: 'L4' }, { n: 5, t: 'Business case', l: 'L5' }, { n: 6, t: 'CODIR', l: 'L6' },
];
function renderTop() {
  const nav = $('#seances'); nav.innerHTML = '';
  for (const s of SEANCES) {
    const sc = C ? seanceScore(C, S, s.n) : null;
    nav.append(h('button', { class: S && S.seance === s.n ? 'on' : '', onclick: () => goSeance(s.n), title: s.t },
      `S${s.n} ${window.innerWidth > 1100 ? s.t : ''}`, sc && sc.answered ? h('span', { class: 'sc' }, fmt(sc.note, 1)) : null));
  }
  $('#team-chip').textContent = S ? `${S.team.groupe} · Équipe ${S.team.equipe}` : '';
  // outils HUD
  const ht = $('#hud-tools'); ht.innerHTML = '';
  if (S?.seance === 2) ht.append(h('button', { class: 'hud-btn' + (ultrason ? ' on' : ''), onclick: () => { ultrason = !ultrason; log('ultrason', ultrason); syncScene(); renderTop(); toast(ultrason ? "Détecteur à ultrasons actif : touchez les points d'écoute (?)" : 'Détecteur rangé'); } }, '◎ Ultrasons'));
  if (S?.seance === 2) ht.append(h('button', { class: 'hud-btn', onclick: openLocal }, '⚡ Local technique'));
  if (S?.seance === 4) ht.append(h('button', { class: 'hud-btn' + (sensorView ? ' on' : ''), onclick: () => { sensorView = !sensorView; syncScene(); renderTop(); } }, '◉ Capteurs'));
}
function goSeance(n) { S.seance = n; view = 'mission'; currentPoste = null; ultrason = false; sensorView = n === 4; log('seance', n); save(); scene.focus(null); scene.highlight(null); syncScene(); render(); }

function render() {
  if (!S) return;
  refreshItems(); renderTop();
  const tabs = $('#panel-tabs'); tabs.innerHTML = '';
  for (const [k, t] of [['mission', 'Mission'], ['poste', 'Poste'], ['carnet', 'Carnet'], ['dossier', 'Dossier']]) tabs.append(h('button', { class: view === k ? 'on' : '', onclick: () => { view = k; render(); } }, t));
  const b = $('#panel-body'); const keep = b.scrollTop; b.innerHTML = '';
  const add = (arr) => b.append(...arr.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
  if (view === 'mission') add(MISSION[S.seance]());
  else if (view === 'poste') add(renderPoste());
  else if (view === 'carnet') add(renderCarnet());
  else add(renderDossier());
  if (render._same === view + S.seance) b.scrollTop = keep; render._same = view + S.seance;
}
function openPanelMobile() { if (window.innerWidth <= 820) $('#panel').scrollIntoView({ block: 'nearest' }); }

function modal(...kids) { const m = $('#modal'); const b = $('#modal-body'); b.innerHTML = ''; b.append(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false)); m.classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); modalRefresh = null; if (C && S) syncScene(); }
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && S) closeModal(); });

// ---------------- Questions ----------------
function triesLeft(id) { return MAX_TRIES - (S.ans[id]?.tries?.length || 0); }
function solved(id) { const it = item(id); const a = S.ans[id]; return !!(a && a.tries && a.tries.some((v, i) => i < MAX_TRIES && isCorrect(it, v))); }
function feedback(it) {
  const a = S.ans[it.id];
  if (!a || !a.tries?.length) return h('div', { class: 'fb muted' }, `${MAX_TRIES} essais : 100 %, 85 %, 70 % des points`);
  if (solved(it.id)) { const i = a.tries.findIndex((v) => isCorrect(it, v)); return h('div', { class: 'fb ok' }, `✓ Juste (essai ${i + 1}, ${Math.round(COEF[i] * 100)} % des points)`); }
  if (triesLeft(it.id) > 0) return h('div', { class: 'fb ko' }, `✗ À revoir. Il reste ${triesLeft(it.id)} essai(s). Vérifiez vos données et vos unités.`);
  const shown = it.type === 'num' ? `${fmt(it.expected, Math.abs(it.expected) >= 100 ? 0 : 3)} ${it.unit}` : it.type === 'choice' ? (it.options.find((o) => o.v === it.expected)?.t) : it.type === 'rank' ? it.expected.map((v) => it.options.find((o) => o.v === v)?.t.split(' (')[0]).join(' > ') : it.expected.map((v) => it.options.find((o) => o.v === v)?.t).join(' ; ');
  return h('div', { class: 'fb info' }, `Valeur de reprise pour la suite de la mission : ${shown} (0 point sur cette question)`);
}
function submit(it, v) {
  if (triesLeft(it.id) <= 0 || solved(it.id)) return;
  if (it.type === 'num' && !isFinite(parseNum(v))) { toast('Saisissez un nombre (virgule ou point accepté).'); return; }
  S.ans[it.id] = S.ans[it.id] || { tries: [] }; S.ans[it.id].tries.push(v); S.ans[it.id].at = Date.now();
  log('answer', { id: it.id, ok: isCorrect(it, v) }); save(); render(); if (modalRefresh && !$('#modal').classList.contains('hidden')) modalRefresh();
}
function Q(id, opts = {}) {
  const it = item(id); if (!it) return null;
  const done = solved(id) || triesLeft(id) <= 0;
  const box = h('div', { class: 'q', id: 'q_' + id });
  if (!opts.nolabel) box.append(h('label', { class: 'ql' }, it.label, it.unit ? h('span', { class: 'unit' }, ` (${it.unit})`) : ''));
  if (it.needs && !S.flags[it.needs]) { box.append(h('div', { class: 'fb muted' }, 'Disponible après la simulation de la ligne future.')); return box; }
  const last = S.ans[id]?.tries?.slice(-1)[0];
  if (it.type === 'num') {
    const inp = h('input', { class: 'numin', inputmode: 'decimal', autocomplete: 'off', value: last ?? '', disabled: done, 'aria-label': it.label });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(it, inp.value); });
    box.append(h('div', { class: 'row' }, inp, h('button', { class: 'btn small', disabled: done, onclick: () => submit(it, inp.value) }, 'Vérifier')), feedback(it));
  } else if (it.type === 'choice') {
    const name = 'r_' + id; let cur = last;
    const opts2 = h('div', { class: 'opts' }, it.options.map((o) => h('label', { class: 'opt' + (cur === o.v ? ' sel' : '') }, h('input', { type: 'radio', name, value: o.v, checked: cur === o.v, disabled: done, onchange: () => { cur = o.v; } }), h('span', {}, o.t))));
    box.append(opts2, h('div', { class: 'row', style: 'margin-top:6px' }, h('button', { class: 'btn small', disabled: done, onclick: () => cur ? submit(it, cur) : toast('Choisissez une réponse.') }, 'Vérifier')), feedback(it));
  } else if (it.type === 'multi') {
    const cur = new Set(last || []);
    box.append(h('div', { class: 'opts' }, it.options.map((o) => h('label', { class: 'opt' }, h('input', { type: 'checkbox', checked: cur.has(o.v), disabled: done, onchange: (e) => e.target.checked ? cur.add(o.v) : cur.delete(o.v) }), h('span', {}, o.t)))),
      h('div', { class: 'row', style: 'margin-top:6px' }, h('button', { class: 'btn small', disabled: done, onclick: () => submit(it, [...cur]) }, 'Vérifier')), feedback(it));
  } else if (it.type === 'rank') {
    let order = last ? [...last] : it.options.map((o) => o.v);
    const ul = h('ol', { class: 'rank' });
    const draw = () => { ul.innerHTML = ''; order.forEach((v, i) => ul.append(h('li', {}, h('span', {}, it.options.find((o) => o.v === v).t), h('button', { class: 'btn sec small', disabled: done || i === 0, 'aria-label': 'Monter', onclick: () => { [order[i - 1], order[i]] = [order[i], order[i - 1]]; draw(); } }, '▲'), h('button', { class: 'btn sec small', disabled: done || i === order.length - 1, 'aria-label': 'Descendre', onclick: () => { [order[i + 1], order[i]] = [order[i], order[i + 1]]; draw(); } }, '▼')))); };
    draw(); box.append(ul, h('button', { class: 'btn small', disabled: done, onclick: () => submit(it, [...order]) }, 'Vérifier'), feedback(it));
  } else if (it.type === 'select') {
    const key = it.choiceKey; const locked = S.locks[{ smedActions: 's3', tpm: 's3', layout: 's3', sensors: 's4', amParts: 's4' }[key]];
    const cur = new Set(S.choices[key] || []);
    box.append(h('div', { class: 'opts' }, it.options.map((o) => {
      const extra = opts.extra ? opts.extra(o.v) : '';
      return h('label', { class: 'opt' + (cur.has(o.v) ? ' sel' : '') }, h('input', { type: 'checkbox', checked: cur.has(o.v), disabled: locked, onchange: (e) => { e.target.checked ? cur.add(o.v) : cur.delete(o.v); S.choices[key] = [...cur]; S.ans[id] = { value: [...cur] }; log('choice', { key, v: [...cur] }); save(); if (opts.onchange) opts.onchange(); else render(); } }), h('span', {}, o.t, extra ? h('small', { style: 'display:block' }, extra) : ''));
    })));
  } else if (it.type === 'text') {
    const ta = h('textarea', { placeholder: 'Réponse argumentée, chiffrée, en phrases complètes (au moins 25 mots).' }); ta.value = S.ans[id]?.value || '';
    const meter = h('div', { class: 'fb muted' });
    const upd = () => { const n = ta.value.trim().split(/\s+/).filter(Boolean).length; meter.textContent = `${n} mot(s)`; };
    ta.addEventListener('input', upd); ta.addEventListener('change', () => { S.ans[id] = { value: ta.value, at: Date.now() }; log('text', id); save(); renderTop(); });
    upd(); box.append(ta, meter);
  }
  return box;
}
function task(title, status, open, ...kids) { return h('details', { class: 'task', open: open || null }, h('summary', {}, h('span', {}, title), h('span', { class: 'st' }, status || '')), ...kids); }
function radio(who, text) { return h('div', { class: 'radio' }, h('div', {}, h('div', { class: 'who' }, who), h('div', {}, text))); }
function progressOf(ids) { const n = ids.filter((id) => S.ans[id]).length; return `${n}/${ids.length}`; }
function lockBtn(key, label, onLock) {
  if (S.locks[key]) return h('div', { class: 'fb ok' }, '✓ Choix validés et verrouillés.');
  return h('button', { class: 'btn', onclick: () => { if (!confirm('Valider définitivement ces choix ? Les calculs qui suivent en dépendent.')) return; S.locks[key] = true; log('lock', key); if (onLock) onLock(); save(); render(); syncScene(); } }, label);
}

// ---------------- Séances ----------------
const MISSION = {};
MISSION[1] = () => {
  const vsmIds = C.stations.flatMap((s) => ['tc', 'd', 'q'].map((c) => `s1_${c}_${s.id}`));
  const tbl = h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Poste'), h('th', {}, 'TC moyen (min/lot)'), h('th', {}, 'D'), h('th', {}, 'Débit (lot/h)')));
  for (const s of C.stations) tbl.append(h('tr', {}, h('td', {}, s.nom.split(' (')[0]), ...['tc', 'd', 'q'].map((c) => h('td', {}, miniQ(`s1_${c}_${s.id}`)))));
  return [
    h('h2', {}, 'Séance 1 · Audit des flux et de la performance'),
    radio('Mme EKAMBI · Directrice industrielle', "Bienvenue chez TROPICAM. Avant de me proposer quoi que ce soit, allez sur le terrain : chronométrez chaque poste, consultez les relevés d'arrêts, comptez les en-cours. Je veux savoir quel poste limite la ligne, et combien cela nous coûte."),
    h('div', { class: 'card warn' }, h('b', {}, 'Takt time imposé : 7,0 min/lot'), h('div', { class: 'muted' }, '1 lot = 200 bouteilles de 1 L = 2 hL. Ouverture : 7 200 h/an. Touchez un poste dans la vue 3D pour utiliser vos instruments.')),
    task('1. Relevés de terrain et VSM', progressOf(vsmIds), true,
      h('p', { class: 'muted' }, 'Pour chaque poste : chronométrez 5 lots (moyenne), lisez le relevé GMAO de 3 semaines (D = (temps requis − arrêts) / temps requis), puis calculez le débit réel = (60 / TC) × D.'), tbl, vsmView()),
    task('2. Goulot et lead time', progressOf(['s1_goulot', 's1_lead', 's1_va', 's1_annual']), false,
      h('p', { class: 'muted' }, 'Touchez les piles de caisses entre les postes pour compter les en-cours. Lead time = total des en-cours ÷ débit du goulot. Temps à valeur ajoutée = somme des temps de cycle.'),
      Q('s1_goulot'), Q('s1_lead'), Q('s1_va'), Q('s1_annual')),
    task("3. TRS du remplissage (équipe du matin)", progressOf(['s1_D', 's1_P', 's1_Q', 's1_trs', 's1_trsOuv']), false,
      h('p', { class: 'muted' }, 'Ouvrez le relevé de l\'équipe du matin depuis le poste Remplissage.'), Q('s1_D'), Q('s1_P'), Q('s1_Q'), Q('s1_trs'), Q('s1_trsOuv')),
    task('4. Les 7 gaspillages observés', progressOf(OBSERVATIONS.map((o) => 's1_m_' + o.id)), false,
      h('p', { class: 'muted' }, 'Sept points jaunes « ! » sont placés dans l\'usine. Touchez chacun pour lire l\'observation et nommer le gaspillage.'),
      h('ul', {}, OBSERVATIONS.map((o) => h('li', {}, o.titre, ' ', S.ans['s1_m_' + o.id] ? h('span', { class: 'badge ' + (solved('s1_m_' + o.id) ? 'ok' : 'ko') }, solved('s1_m_' + o.id) ? 'juste' : 'à revoir') : h('span', { class: 'badge wait' }, 'à voir'))))),
    livrable(1, 'L1 : VSM état actuel annotée, tableau des TRS, goulot argumenté, 3 gaspillages hiérarchisés (fiche d\'une page dans le cahier de TP).'),
  ];
};
function miniQ(id) {
  const it = item(id); const done = solved(id) || triesLeft(id) <= 0; const last = S.ans[id]?.tries?.slice(-1)[0];
  const inp = h('input', { class: 'numin', inputmode: 'decimal', value: last ?? '', disabled: done, 'aria-label': it.label, title: it.label });
  const go = () => { if (inp.value.trim() !== '' && inp.value !== String(last ?? '')) submit(it, inp.value); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); inp.addEventListener('change', go);
  const st = !S.ans[id] ? '' : solved(id) ? '✓' : triesLeft(id) > 0 ? `✗${triesLeft(id)}` : `→${fmt(it.expected, 2)}`;
  return h('div', { class: 'row', style: 'flex-wrap:nowrap;gap:3px' }, inp, h('span', { class: 'fb ' + (solved(id) ? 'ok' : 'ko'), style: 'margin:0;font-size:.75rem' }, st));
}
function vsmView() {
  const box = h('div', { class: 'vsm' });
  C.stations.forEach((s, i) => {
    const v = (c) => { const a = S.ans[`s1_${c}_${s.id}`]; if (!a) return '?'; const it = item(`s1_${c}_${s.id}`); return solved(it.id) ? fmt(parseNum(a.tries.find((x) => isCorrect(it, x))), 2) : triesLeft(it.id) <= 0 ? fmt(it.expected, 2) : '?'; };
    box.append(h('div', { class: 'bx' + (S.ans.s1_goulot && solved('s1_goulot') && s.id === C.expected.s1.goulot ? ' g' : '') }, h('b', {}, s.nom.split(' ')[0]), `TC ${v('tc')}`, h('br'), `D ${v('d')}`, h('br'), `Débit ${v('q')}`));
    if (i < C.wip.length) box.append(h('div', { class: 'tri' }, '▲', h('br'), S.measured.wip[i] !== undefined ? C.wip[i] : '?'));
  });
  return h('div', {}, h('small', {}, 'VSM état actuel (se remplit avec vos valeurs justes)'), box);
}
function livrable(n, text) {
  const sc = seanceScore(C, S, n);
  return h('div', { class: 'card ok' }, h('h3', {}, 'Livrable'), h('p', {}, text),
    h('div', { class: 'kpi' }, h('div', {}, h('b', {}, `${fmt(sc.note, 1)}/20`), h('small', {}, 'note automatique (indicative)')), h('div', {}, h('b', {}, `${sc.answered}/${sc.total}`), h('small', {}, 'questions traitées'))),
    h('p', { class: 'muted' }, "La note automatique compte au plus pour 60 % de la note de séance ; le livrable papier et l'échange avec l'enseignant font le reste."));
}

MISSION[2] = () => {
  const e2 = C.expected.s2;
  const fcIds = ENERGY.map((e) => 's2_fc_' + e.id);
  const tbl = h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Poste'), h('th', {}, 'P moy. (kW)'), h('th', {}, 'P inst. (kW)'), h('th', {}, 'Facteur de charge')));
  for (const e of e2.en) tbl.append(h('tr', {}, h('td', {}, e.nom.split(' (')[0]), h('td', { class: 'n' }, S.measured.pince[e.id] !== undefined ? fmt(S.measured.pince[e.id], 1) : '?'), h('td', { class: 'n' }, S.measured.plaque[e.id] !== undefined ? S.measured.plaque[e.id] : '?'), h('td', {}, miniQ('s2_fc_' + e.id))));
  const found = S.leaks.filter((id) => id.startsWith('F')).length;
  return [
    h('h2', {}, 'Séance 2 · Diagnostic énergétique et environnemental'),
    radio('M. NJOYA · Responsable énergie', "La facture ENEO a pris 34 % en deux ans sans hausse de production. Mesurez chaque poste à la pince, comparez aux plaques signalétiques, calculez notre IPE et trouvez-moi les fuites. Et pas de chiffre sans calcul."),
    h('div', { class: 'card warn' }, h('div', {}, 'Semaine type : 138,5 h. ENEO : 92 FCFA/kWh. Thermique évité : 78 FCFA/kWh. Eau CDE : 520 FCFA/m³. Référence IPE : 7,0 à 8,5 kWh/hL.')),
    task('1. Mesures et facteurs de charge', progressOf(fcIds), true, h('p', { class: 'muted' }, 'Pince wattmétrique et plaque signalétique sur la pasteurisation, l\'extraction et le remplissage (touchez le poste) ; froid et air comprimé dans le local technique (⚡).'), tbl),
    task('2. Bilan et IPE', progressOf(['s2_kwh', 's2_ipe', 's2_surmin', 's2_surmax', 's2_fclow']), false,
      h('p', { class: 'muted' }, 'kWh de la semaine = somme des P moyennes × 138,5 h. Production de la semaine : compteur de l\'étiquetage. Surconsommation = (IPE − référence) × hL annuels × 92 FCFA.'),
      Q('s2_kwh'), Q('s2_ipe'), Q('s2_surmin'), Q('s2_surmax'), Q('s2_fclow')),
    task('3. Eau, chaleur et air comprimé', progressOf(['s2_eau', 's2_therm']) + ` · fuites ${found}/3`, false,
      Q('s2_eau'), Q('s2_therm'),
      h('p', {}, "Activez « ◎ Ultrasons » et écoutez les 8 points du réseau d'air comprimé. Une fuite dépasse 60 dB. Déclarez seulement les vraies fuites : une fausse déclaration annule une bonne."),
      h('div', { class: 'fb ' + (found ? 'ok' : 'muted') }, `Points déclarés comme fuites : ${S.leaks.length}`)),
    task('4. Trois actions chiffrées', progressOf(['s2_gain_E1', 's2_gain_E2', 's2_gain_E3', 's2_rank']), false,
      h('p', { class: 'muted' }, 'E1 : variateurs sur les presses, le facteur de charge baisse de 0,10 à production égale (investissement 3,1 M). E2 : échangeur sur la pasteurisation, 620 kWh thermiques économisés par semaine, 52 semaines (6,2 M). E3 : recyclage du dernier rinçage, l\'eau du NEP est divisée par deux, 52 semaines (4,8 M).'),
      Q('s2_gain_E1'), Q('s2_gain_E2'), Q('s2_gain_E3'), Q('s2_rank')),
    livrable(2, 'L2 : bilan énergétique par poste, IPE comparé, bilan eau, 3 actions classées par ratio économie / investissement.'),
  ];
};

MISSION[3] = () => {
  const ch = S.choices; const sm = (ch.smedActions || []);
  const fl = futureLine(C, ch);
  return [
    h('h2', {}, 'Séance 3 · Solution Lean et efficiente'),
    radio('Mme EKAMBI · Directrice industrielle', "Le remplissage nous bride. Trouvez les causes, réduisez le changement de format, fiabilisez le poste. Puis montrez-moi la ligne future : je veux voir où sera le nouveau goulot."),
    task('1. Ishikawa : causes du remplissage', progressOf(ISHIKAWA.map((i) => 's3_ish_' + i.id)), true, ISHIKAWA.map((i) => Q('s3_ish_' + i.id))),
    task('2. SMED : classer les opérations (98 min aujourd\'hui)', progressOf(SMED_OPS.map((o) => 's3_smed_' + o.id)), false,
      h('p', { class: 'muted' }, 'Interne : impossible ligne en marche. Externe : peut se préparer ligne en marche.'), SMED_OPS.map((o) => Q('s3_smed_' + o.id))),
    task('3. Plan d\'actions SMED, TPM et implantation', S.locks.s3 ? 'verrouillé' : 'à valider', false,
      h('h4', {}, 'Actions SMED'), Q('s3_smedsel', { nolabel: true, extra: (v) => { const a = SMED_ACTIONS.find((x) => x.id === v); return `${a.cost ? a.cost + ' M FCFA' : ''}${a.opex ? ' · charge ' + a.opex + ' M FCFA/an' : ''}`; } }),
      h('h4', {}, 'Plan TPM'), Q('s3_tpmsel', { nolabel: true, extra: (v) => { const a = TPM_ACTIONS.find((x) => x.id === v); return `Poste ${a.poste}${a.cost ? ' · ' + a.cost + ' M FCFA' : ''}${a.opex ? ' · charge ' + a.opex + ' M FCFA/an' : ''}`; } }),
      h('h4', {}, 'Implantation'), layoutChoice(),
      lockBtn('s3', 'Valider mes choix')),
    task('4. Ligne future', S.flags.simulate3 ? 'simulée' : '', false,
      S.locks.s3 ? [Q('s3_newtime'), Q('s3_gainweek'),
        h('button', { class: 'btn cy', onclick: () => { S.flags.simulate3 = true; log('simulate3'); save(); syncScene(); render(); scene.focus(null); toast('Ligne future simulée : débits affichés au-dessus des postes, goulot en rouge.'); } }, S.flags.simulate3 ? 'Relancer la simulation 3D' : 'Simuler la ligne future en 3D'),
        S.flags.simulate3 ? h('div', { class: 'card' }, h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Poste'), h('th', {}, 'TC futur'), h('th', {}, 'D futur')), fl.st.map((s) => h('tr', {}, h('td', {}, s.nom.split(' (')[0]), h('td', { class: 'n' }, fmt(s.tc, 2)), h('td', { class: 'n' }, fmt(s.d, 3))))), h('small', {}, 'Calculez vous-même les débits futurs avant de lire les étiquettes 3D.')) : '',
        Q('s3_remdebit'), Q('s3_newgoulot'), Q('s3_gainhl')] : h('p', { class: 'muted' }, "Validez d'abord vos choix (étape 3).")),
    livrable(3, 'L3 : VSM état futur, plan SMED/TPM hiérarchisé relié aux causes, schéma d\'implantation, gain de capacité en hL/mois.'),
  ];
};
function layoutChoice() {
  const locked = S.locks.s3; const cur = S.choices.layout;
  return h('div', { class: 'opts' }, LAYOUTS.map((l) => h('label', { class: 'opt' + (cur === l.id ? ' sel' : '') }, h('input', { type: 'radio', name: 'layout', checked: cur === l.id, disabled: locked, onchange: () => { S.choices.layout = l.id; S.ans.s3_layout = { tries: [l.id] }; save(); render(); } }), h('span', {}, `${l.label} · ${l.cost} M FCFA · ${l.dist} m de déplacement par intervention`))));
}

let dashTimer = null;
MISSION[4] = () => {
  const ch = S.choices; const sens = (ch.sensors || []).map((id) => SENSORS.find((x) => x.id === id));
  const cost = sens.reduce((a, b) => a + b.cost, 0);
  return [
    h('h2', {}, 'Séance 4 · Brique numérique et innovante'),
    radio('Ing. FOTSO · Responsable méthodes', "Chaque capteur doit répondre à un problème mesuré en séance 1 ou 2. Pas de gadget. Ensuite, branchez votre plan de maintenance sur DI-MAINTO, et choisissez les pièces qu'on peut imprimer ici à Douala au lieu d'attendre l'import."),
    task('1. Architecture IIoT', S.locks.s4 ? 'verrouillé' : `${fmt(cost, 1)} M FCFA`, true,
      h('p', { class: 'muted' }, 'Cochez les capteurs (ou touchez les « + » dans la vue 3D, bouton ◉ Capteurs). Chaque capteur indique le problème qu\'il traite.'),
      Q('s4_sensors', { nolabel: true, extra: (v) => { const x = SENSORS.find((s) => s.id === v); return `${x.cost} M FCFA · ${x.justif}`; } }),
      h('div', { class: 'kpi' }, h('div', {}, h('b', {}, `${fmt(cost, 1)} M`), h('small', {}, 'FCFA de capteurs')))),
    task('2. Fabrication additive', S.locks.s4 ? 'verrouillé' : '', false,
      h('p', { class: 'muted' }, 'Pièces non structurelles à fort impact de délai : oui. Pièces critiques en tenue mécanique ou au contact du produit sous pression : non.'),
      Q('s4_am', { nolabel: true, extra: (v) => { const p = AM_PARTS.find((x) => x.id === v); return `Délai d'import : ${p.delaiImport} jours`; } }),
      lockBtn('s4', 'Valider capteurs et pièces', () => { startDash(); })),
    task('3. Tableau de bord et alarme', '', false, S.locks.s4 ? [dashboard(), Q('s4_alarm')] : h('p', { class: 'muted' }, 'Disponible après validation des capteurs.')),
    task('4. Chiffrer les gains', progressOf(['s4_heure', 's4_amgain', 's4_iotgain']), false,
      h('p', { class: 'muted' }, `Heure d'arrêt du goulot = débit du goulot × 200 L × marge de 26 FCFA/L. Rupture de pièce importée : ${C.expected.s4.amHeures} h d'arrêt, ${C.expected.s4.amRuptures} fois par an ; pièce imprimée à Douala : ${C.expected.s4.amHeuresAvec} h. Pasteurisation : 2 cuves tampon de 5 m³ détruites par an, au coût de revient de 310 FCFA/L.`),
      Q('s4_heure'), Q('s4_amgain'), Q('s4_iotgain'), Q('s4_risk')),
    task('5. Plan de maintenance vers DI-MAINTO', S.ans.s4_export ? 'exporté' : '', false,
      h('p', { class: 'muted' }, 'Le fichier CSV reprend votre plan TPM (séance 3) et les seuils d\'alarme de vos capteurs, au format tableur à importer dans DI-MAINTO.'),
      h('button', { class: 'btn', disabled: !S.locks.s4, onclick: exportDiMainto }, 'Exporter le CSV DI-MAINTO')),
    livrable(4, 'L4 : architecture IIoT justifiée, maquette de tableau de bord, pièce imprimée en 3D et gain chiffré, limites de la solution.'),
  ];
};
function dashboard() {
  const cv = h('canvas', { class: 'chart', width: 600, height: 200 });
  setTimeout(() => drawDash(cv), 0);
  return h('div', {}, h('small', {}, 'Température de pasteurisation (°C), temps réel simulé'), cv);
}
let dashData = [];
function startDash() { dashData = []; }
function drawDash(cv) {
  clearInterval(dashTimer);
  const g = cv.getContext('2d'); let t = dashData.length;
  const step = () => {
    if (!document.body.contains(cv)) { clearInterval(dashTimer); return; }
    t++; const alarm = t > 40 && t < 48 && (!S.flags.alarm || S.flags.alarm === true && dashData.length < 60);
    dashData.push(alarm ? 89.4 + Math.random() * 0.3 : 92 + (Math.random() - 0.5) * 0.5); if (dashData.length > 120) dashData.shift();
    if (t === 41 && !S.flags.alarm) { S.flags.alarm = true; save(); toast('⚠ ALARME : température de pasteurisation sous 92 °C !', 5000); }
    g.fillStyle = '#0a1515'; g.fillRect(0, 0, 600, 200);
    g.strokeStyle = '#2a4544'; for (let y = 0; y < 200; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(600, y); g.stroke(); }
    const Y = (v) => 200 - (v - 86) / 10 * 200;
    g.strokeStyle = '#e63946'; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(0, Y(92)); g.lineTo(600, Y(92)); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#4cc9f0'; g.lineWidth = 2; g.beginPath(); dashData.forEach((v, i) => { const x = i * 5; i ? g.lineTo(x, Y(v)) : g.moveTo(x, Y(v)); }); g.stroke(); g.lineWidth = 1;
    g.fillStyle = '#f1f5f2'; g.font = '14px JetBrains Mono'; g.fillText(`${fmt(dashData[dashData.length - 1], 1)} °C`, 500, 22); g.fillStyle = '#e63946'; g.fillText('seuil 92 °C', 8, Y(92) - 6);
  };
  for (let i = 0; i < 20; i++) step();
  dashTimer = setInterval(step, 500);
}
function exportDiMainto() {
  const tpm = (S.choices.tpm || []).map((id) => TPM_ACTIONS.find((x) => x.id === id)).filter((a) => a && a.good !== undefined);
  const rows = [['code_machine', 'designation_machine', 'type_intervention', 'libelle', 'periodicite', 'unite_periodicite', 'duree_estimee_min', 'source']];
  const per = { T1: [1, 'equipe', 15], T2: [500, 'heures', 90], T3: [7, 'jours', 30], T4: [30, 'jours', 60], T5: [30, 'jours', 30], T8: [7, 'jours', 45], T6: [1, 'jours', 0], T7: [1, 'equipe', 20] };
  const mname = { REM: 'Remplisseuse aseptique L2', EXT: 'Presses a vis L2', LAV: 'Laveuse-trieuse L2', ETI: 'Etiqueteuse L2', PAS: 'Pasteurisateur HTST L2' };
  for (const a of tpm) { const p = per[a.id] || [30, 'jours', 30]; rows.push([`L2-${a.poste}`, mname[a.poste] || a.poste, 'Preventive', a.label, p[0], p[1], p[2], 'IMSP544 seance 3']); }
  const seuils = { C1: 'Alarme si temperature < 92 degC pendant plus de 15 s', C2: 'Alarme si plus de 12 micro-arrets par heure', C3: 'Alarme si vitesse vibratoire > 7,1 mm/s (ISO 10816)', C4: 'Alerte si IPE journalier > 10 kWh/hL', C5: 'Alerte si eau NEP > 200 m3/semaine' };
  for (const id of S.choices.sensors || []) if (seuils[id]) { const sn = SENSORS.find((x) => x.id === id); rows.push([`L2-${sn.poste}`, mname[sn.poste] || sn.poste, 'Conditionnelle', seuils[id], '', '', '', 'IMSP544 seance 4']); }
  const csv = '\ufeff' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  download(`DI-MAINTO_plan_L2_${S.team.groupe}_E${S.team.equipe}.csv`, csv, 'text/csv');
  S.ans.s4_export = { value: true, at: Date.now() }; log('export_dimainto'); save(); render();
}

MISSION[5] = () => {
  const ch = S.choices; const bud = projectBudget(C, ch); const gn = projectGains(C, ch);
  return [
    h('h2', {}, 'Séance 5 · Business case'),
    radio('M. ATANGANA · Directeur financier', "Enveloppe de 45 millions, pas un franc de plus. Je veux le flux net, la VAN à 12 %, le TRI, le délai de retour actualisé, et ce qui se passe si vos gains baissent de 20 %. Et montrez-moi une année simulée, avec les délestages ENEO."),
    task('1. Actions énergie retenues au projet', S.locks.s5 ? 'verrouillé' : '', true,
      h('div', { class: 'opts' }, C.expected.s2.actions2.map((a) => { const on = (ch.energy || []).includes(a.id); return h('label', { class: 'opt' + (on ? ' sel' : '') }, h('input', { type: 'checkbox', checked: on, disabled: S.locks.s5, onchange: (e) => { const s = new Set(ch.energy || []); e.target.checked ? s.add(a.id) : s.delete(a.id); S.choices.energy = [...s]; save(); render(); } }), h('span', {}, `${a.id} · ${a.label} · ${a.inv} M FCFA`)); })),
      budgetTable(bud), lockBtn('s5', 'Valider le périmètre du projet')),
    task('2. Indicateurs', progressOf(['s5_inv', 's5_env', 's5_vol', 's5_flux', 's5_van', 's5_tri', 's5_pba', 's5_sens']), false,
      S.locks.s5 ? [h('p', { class: 'muted' }, `Volume vendable la 1re année plafonné par la Direction commerciale à +9 % du volume actuel. Marge : 26 FCFA/L. Charges additionnelles de votre projet : ${fmt(bud.opex, 1)} M FCFA/an. Gains d'énergie et d'arrêts : reprenez vos calculs des séances 2 et 4.`),
        Q('s5_inv'), Q('s5_env'), Q('s5_vol'), Q('s5_flux'), Q('s5_van'), Q('s5_tri'), Q('s5_pba'), Q('s5_sens')] : h('p', { class: 'muted' }, "Validez d'abord le périmètre.")),
    task('3. Simuler 12 mois', S.ans.s5_sim ? 'fait' : '', false,
      S.locks.s5 ? simPanel(bud, gn) : h('p', { class: 'muted' }, "Validez d'abord le périmètre.")),
    task('4. Piège du double comptage', progressOf(['s5_double']), false, Q('s5_double')),
    livrable(5, 'L5 : budget détaillé, gains consolidés sans double comptage, VAN, TRI, délai de retour, sensibilité et courbe de cash-flow.'),
  ];
};
function budgetTable(bud) {
  const over = bud.total > CASE.enveloppe;
  return h('div', { class: 'card ' + (over ? 'bad' : 'ok') }, h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Poste d\'investissement'), h('th', {}, 'M FCFA')), bud.lines.map((l) => h('tr', {}, h('td', {}, l.label, h('small', { style: 'display:block' }, l.src)), h('td', { class: 'n' }, fmt(l.inv, 1))))),
    h('div', { class: over ? 'fb ko' : 'fb ok' }, over ? `Dépassement de l'enveloppe de 45 M FCFA : retirez une action.` : `Dans l'enveloppe de 45 M FCFA.`));
}
function simPanel(bud, gn) {
  const out = h('div', {});
  const btn = h('button', { class: 'btn cy', onclick: () => {
    const sans = simulateYear(C, { debitCap: C.expected.s1.debit[C.expected.s1.goulot], seedSalt: 7 });
    const avec = simulateYear(C, { debitCap: gn.fl.goulot.debit, invest: bud.total, gainsEnergieM: gn.energie, gainsArretsM: gn.arrets, opexM: bud.opex, iot: (S.choices.sensors || []).includes('C1'), seedSalt: 7 });
    S.ans.s5_sim = { value: true, at: Date.now() }; S.flags.sim5 = { sans: sans.soldTot, avec: avec.soldTot, flux: avec.flux }; log('sim5', S.flags.sim5); save();
    out.innerHTML = '';
    const cv = h('canvas', { class: 'chart', width: 640, height: 220 }); out.append(h('small', {}, 'Volume vendu par mois (millions de litres) : sans projet (gris) et avec projet (orange) ; trait jaune = demande'), cv);
    drawBars(cv, sans.months.map((m) => m.soldL / 1e6), avec.months.map((m) => m.soldL / 1e6), avec.months[0].demM / 1e6);
    const cuts = avec.months.reduce((a, b) => a + b.cuts, 0);
    out.append(h('div', { class: 'kpi' }, h('div', {}, h('b', {}, fmt(sans.soldTot / 1e6, 2)), h('small', {}, 'ML vendus sans projet')), h('div', {}, h('b', {}, fmt(avec.soldTot / 1e6, 2)), h('small', {}, 'ML vendus avec projet')), h('div', {}, h('b', {}, cuts), h('small', {}, 'délestages ENEO dans l\'année')), h('div', {}, h('b', {}, fmt(avec.flux, 1)), h('small', {}, 'M FCFA de flux net simulé'))));
    const cv2 = h('canvas', { class: 'chart', width: 640, height: 220 }); out.append(h('small', {}, 'Cash-flow cumulé actualisé sur 5 ans (M FCFA), avec le flux simulé'), cv2);
    drawCum(cv2, bud.total, avec.flux);
    out.append(h('p', { class: 'muted' }, "Comparez le flux net simulé à votre flux calculé : l'écart vient des aléas (délestages, pannes) et du plafond de demande. C'est l'argument de prudence à présenter au CODIR."));
    render._noRerender = true;
  } }, S.ans.s5_sim ? 'Relancer la simulation' : 'Simuler 12 mois avec et sans projet');
  return h('div', {}, btn, out);
}
function drawBars(cv, a, b, dem) {
  const g = cv.getContext('2d'); const W = 640, H = 220; g.fillStyle = '#0a1515'; g.fillRect(0, 0, W, H);
  const max = Math.max(...a, ...b, dem) * 1.15; const bw = (W - 60) / 12;
  const Y = (v) => H - 24 - v / max * (H - 40);
  g.fillStyle = '#9fc5c0'; g.font = '11px JetBrains Mono';
  const mois = ['jan', 'fév', 'mar', 'avr', 'mai', 'jun', 'jul', 'aoû', 'sep', 'oct', 'nov', 'déc'];
  for (let i = 0; i < 12; i++) {
    const x = 40 + i * bw;
    g.fillStyle = '#4a6463'; g.fillRect(x + 2, Y(a[i]), bw / 2 - 3, H - 24 - Y(a[i]));
    g.fillStyle = '#ff9f1c'; g.fillRect(x + bw / 2, Y(b[i]), bw / 2 - 3, H - 24 - Y(b[i]));
    g.fillStyle = '#9fc5c0'; g.fillText(mois[i], x + 4, H - 8);
  }
  g.strokeStyle = '#ffd23f'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(40, Y(dem)); g.lineTo(W - 10, Y(dem)); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#9fc5c0'; g.fillText(fmt(max, 2), 2, 14); g.fillText('0', 20, H - 24);
}
function drawCum(cv, I0, F) {
  const g = cv.getContext('2d'); const W = 640, H = 220; g.fillStyle = '#0a1515'; g.fillRect(0, 0, W, H);
  const pts = [-I0]; for (let t = 1; t <= 5; t++) pts.push(pts[t - 1] + F / Math.pow(1.12, t));
  const min = Math.min(...pts, 0), max = Math.max(...pts, 0); const Y = (v) => 14 + (max - v) / (max - min || 1) * (H - 40); const X = (t) => 50 + t * (W - 80) / 5;
  g.strokeStyle = '#4a6463'; g.beginPath(); g.moveTo(40, Y(0)); g.lineTo(W - 10, Y(0)); g.stroke();
  g.strokeStyle = '#3bb273'; g.lineWidth = 3; g.beginPath(); pts.forEach((v, t) => t ? g.lineTo(X(t), Y(v)) : g.moveTo(X(t), Y(v))); g.stroke(); g.lineWidth = 1;
  g.fillStyle = '#f1f5f2'; g.font = '11px JetBrains Mono';
  pts.forEach((v, t) => { g.beginPath(); g.arc(X(t), Y(v), 4, 0, 7); g.fill(); g.fillText(`${fmt(v, 1)}`, X(t) - 18, Y(v) - 9); g.fillText(`an ${t}`, X(t) - 12, H - 6); });
}

MISSION[6] = () => {
  const qs = codirQuestions(C);
  return [
    h('h2', {}, 'Séance 6 · Soutenance devant le CODIR'),
    radio('M. MBARGA · Directeur général', "Vous avez 15 minutes, puis 5 minutes de questions. Le CODIR a lu votre dossier. Préparez vos réponses écrites aux questions ci-dessous : elles vous serviront à l'oral."),
    h('div', { class: 'card warn' }, 'Chaque réponse : une idée claire, un chiffre de votre dossier, la séance dont il vient. Au moins 25 mots.'),
    task('1. Questions du CODIR', progressOf(qs.map((q) => 's6_' + q.id)), true, qs.map((q) => Q('s6_' + q.id))),
    task('2. Dossier final', S.ans.s6_dossier ? 'généré' : '', true,
      h('p', { class: 'muted' }, 'Le dossier rassemble vos mesures, vos réponses justes, vos choix, votre business case et vos réponses au CODIR. Imprimez-le en PDF et remettez aussi le fichier du dossier d\'équipe (.json) à l\'enseignant.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { S.ans.s6_dossier = { value: true, at: Date.now() }; log('dossier'); save(); openReport(); } }, 'Générer le dossier final'), h('button', { class: 'btn sec', onclick: exportJson }, 'Exporter le dossier d\'équipe'))),
    livrable(6, 'L6 : dossier technique complet (L1 à L5 + synthèse exécutive + risques résiduels) et soutenance de 20 minutes notée par le jury.'),
  ];
};

// ---------------- Vue poste (instruments) ----------------
function renderPoste() {
  if (!currentPoste) return [h('p', { class: 'muted' }, 'Touchez un poste dans la vue 3D pour utiliser vos instruments.')];
  const s = C.stations.find((x) => x.id === currentPoste); const out = [h('h2', {}, s.nom)];
  const tool = (label, fn) => h('button', { class: 'btn sec', onclick: fn }, label);
  if (S.seance === 1) {
    const ch = S.measured.chrono[s.id];
    out.push(h('div', { class: 'card' }, h('h3', {}, 'Chronomètre'), ch ? h('div', { class: 'meas' }, ch.map((v, i) => `Lot ${i + 1} : ${fmt(v, 1)} min`).join(' · ')) : tool('Chronométrer 5 lots', () => chrono(s))));
    const gm = S.measured.gmao[s.id];
    out.push(h('div', { class: 'card' }, h('h3', {}, 'Relevé GMAO (3 semaines)'), gm ? h('div', { class: 'meas' }, `Temps requis : ${fmt(s.requisH, 1)} h · Arrêts (pannes + micro-arrêts) : ${fmt(s.arretsH, 1)} h`) : tool('Consulter le relevé', () => { S.measured.gmao[s.id] = true; log('gmao', s.id); save(); render(); })));
    if (s.id === 'REM') {
      const sh = C.shift;
      out.push(h('div', { class: 'card' }, h('h3', {}, "Relevé de l'équipe du matin"), S.measured.misc.shift ? h('table', { class: 't' },
        [['Temps d\'ouverture', `${sh.ouverture} min`], ['Arrêts programmés (pause, format)', `${sh.arretsProg} min`], ['Pannes et micro-arrêts', `${sh.pannes} min`], ['Cadence nominale', `${sh.cadNom} bouteilles/h`], ['Cadence réelle observée', `${sh.cadReelle} bouteilles/h`], ['Bouteilles produites', `${sh.produites}`], ['Bouteilles rejetées', `${sh.rejets}`]].map(([a, b]) => h('tr', {}, h('td', {}, a), h('td', { class: 'n' }, b))))
        : tool('Ouvrir le relevé', () => { S.measured.misc.shift = true; log('shift'); save(); render(); })));
    }
  } else if (S.seance === 2) {
    const e = ENERGY.find((x) => x.id === s.id);
    if (e) {
      const en = C.expected.s2.en.find((x) => x.id === s.id);
      out.push(h('div', { class: 'card' }, h('h3', {}, 'Pince wattmétrique'), S.measured.pince[s.id] !== undefined ? h('div', { class: 'meas' }, `Puissance moyenne sur la semaine : ${fmt(en.pMoy, 1)} kW`) : tool('Mesurer', () => { S.measured.pince[s.id] = en.pMoy; log('pince', s.id); save(); render(); })));
      out.push(h('div', { class: 'card' }, h('h3', {}, 'Plaque signalétique'), S.measured.plaque[s.id] !== undefined ? h('div', { class: 'meas' }, `Puissance installée : ${en.pInst} kW`) : tool('Lire la plaque', () => { S.measured.plaque[s.id] = en.pInst; log('plaque', s.id); save(); render(); })));
    } else out.push(h('p', { class: 'muted' }, 'Pas de sous-compteur sur ce poste : sa consommation est comprise dans les utilités.'));
    if (s.id === 'PAS') {
      out.push(h('div', { class: 'card' }, h('h3', {}, 'Caméra thermique'), S.measured.misc.therm ? h('div', { class: 'meas' }, `Eau de refroidissement en sortie : ${C.expected.s2.tPasOut} °C, rejetée à l'égout`) : tool('Observer', () => { S.measured.misc.therm = true; log('therm'); save(); render(); })));
      out.push(h('div', { class: 'card' }, h('h3', {}, 'Compteur d\'eau de process'), S.measured.misc.eau ? h('div', { class: 'meas' }, `Semaine : ${C.expected.s2.eauWeek} m³ dont NEP ${C.expected.s2.nepWeek} m³`) : tool('Relever', () => { S.measured.misc.eau = true; log('eau'); save(); render(); })));
    }
    if (s.id === 'ETI') out.push(h('div', { class: 'card' }, h('h3', {}, 'Compteur de production'), S.measured.misc.prod ? h('div', { class: 'meas' }, `Semaine type : ${C.expected.s2.hlWeek} hL de jus fini`) : tool('Relever', () => { S.measured.misc.prod = true; log('prod'); save(); render(); })));
  } else if (S.seance === 3) {
    const fl = futureLine(C, S.choices); const f = fl.st.find((x) => x.id === s.id);
    out.push(h('div', { class: 'card' }, h('table', { class: 't' }, h('tr', {}, h('th', {}, ''), h('th', {}, 'Actuel'), h('th', {}, 'Futur (vos choix)')), h('tr', {}, h('td', {}, 'TC (min/lot)'), h('td', { class: 'n' }, fmt(s.tcMean, 2)), h('td', { class: 'n' }, fmt(f.tc, 2))), h('tr', {}, h('td', {}, 'D'), h('td', { class: 'n' }, fmt(s.dCalc, 3)), h('td', { class: 'n' }, fmt(f.d, 3))))));
    const acts = TPM_ACTIONS.filter((a) => a.poste === s.id); if (acts.length) out.push(h('p', {}, 'Actions TPM possibles sur ce poste : ', acts.map((a) => a.label).join(' ; ')));
  } else if (S.seance === 4) {
    const list = SENSORS.filter((x) => x.poste === s.id);
    out.push(list.length ? h('div', {}, list.map((x) => h('div', { class: 'card' }, h('b', {}, x.label), h('div', { class: 'muted' }, `${x.cost} M FCFA · ${x.justif}`), h('button', { class: 'btn small ' + ((S.choices.sensors || []).includes(x.id) ? '' : 'sec'), disabled: S.locks.s4, onclick: () => toggleSensor(x.id) }, (S.choices.sensors || []).includes(x.id) ? 'Retirer' : 'Installer')))) : h('p', { class: 'muted' }, 'Aucun capteur proposé sur ce poste.'));
  } else out.push(h('p', { class: 'muted' }, 'Cette séance se joue surtout dans l\'onglet Mission.'));
  out.push(h('button', { class: 'btn sec', onclick: () => { view = 'mission'; render(); } }, '← Retour à la mission'));
  return out;
}
function chrono(s) {
  toast(`Chronométrage de 5 lots au poste ${s.nom}…`, 1800);
  setTimeout(() => { S.measured.chrono[s.id] = s.chrono; log('chrono', s.id); save(); render(); }, 1600);
}
function toggleSensor(id) {
  if (S.locks.s4) { toast('Capteurs déjà validés.'); return; }
  const set = new Set(S.choices.sensors || []); set.has(id) ? set.delete(id) : set.add(id);
  S.choices.sensors = [...set]; S.ans.s4_sensors = { value: [...set] }; save(); syncScene(); render();
}
let modalRefresh = null;
function openObservation(id) {
  const o = OBSERVATIONS.find((x) => x.id === id);
  log('obs', id); save();
  const qWrap = h('div', {}, Q('s1_m_' + id));
  modalRefresh = () => { qWrap.innerHTML = ''; qWrap.append(Q('s1_m_' + id)); };
  modal(h('h3', {}, o.titre), h('p', {}, o.texte), qWrap,
    h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn sec', onclick: () => { modalRefresh = null; closeModal(); syncScene(); render(); } }, 'Fermer')));
}
function openLeak(id) {
  const db = leakDb(id); const on = S.leaks.includes(id);
  modal(h('h3', {}, "Point d'écoute aux ultrasons"), h('p', { class: 'meas' }, `Niveau mesuré : ${db} dB`),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { const s = new Set(S.leaks); on ? s.delete(id) : s.add(id); S.leaks = [...s]; S.ans.s2_leaks = { value: S.leaks }; log('leak', { id, on: !on }); save(); closeModal(); syncScene(); render(); } }, on ? 'Retirer la déclaration' : 'Déclarer une fuite'), h('button', { class: 'btn sec', onclick: closeModal }, 'Fermer')));
}
function openLocal() {
  const rows = C.expected.s2.en.filter((e) => e.id === 'FROID' || e.id === 'UTIL');
  const body = h('div', {}, h('h3', {}, 'Local technique : groupe froid et compresseur d\'air'));
  for (const e of rows) {
    body.append(h('div', { class: 'card' }, h('b', {}, e.nom), h('div', { class: 'row', style: 'margin-top:6px' },
      S.measured.pince[e.id] !== undefined ? h('span', { class: 'meas' }, `P moyenne : ${fmt(e.pMoy, 1)} kW`) : h('button', { class: 'btn sec small', onclick: () => { S.measured.pince[e.id] = e.pMoy; save(); openLocal(); render(); } }, 'Pince wattmétrique'),
      S.measured.plaque[e.id] !== undefined ? h('span', { class: 'meas' }, ` · P installée : ${e.pInst} kW`) : h('button', { class: 'btn sec small', onclick: () => { S.measured.plaque[e.id] = e.pInst; save(); openLocal(); render(); } }, 'Plaque signalétique'))));
  }
  body.append(h('button', { class: 'btn sec', onclick: closeModal }, 'Fermer'));
  modal(body);
}

// ---------------- Carnet ----------------
function renderCarnet() {
  const out = [h('h2', {}, 'Carnet de terrain'), h('p', { class: 'muted' }, 'Toutes vos mesures, à recopier dans le cahier de TP.')];
  const t = h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Poste'), h('th', {}, 'Chronométrages (min/lot)'), h('th', {}, 'GMAO')));
  for (const s of C.stations) t.append(h('tr', {}, h('td', {}, s.id), h('td', { class: 'meas' }, S.measured.chrono[s.id] ? S.measured.chrono[s.id].map((v) => fmt(v, 1)).join(' ; ') : '—'), h('td', { class: 'meas' }, S.measured.gmao[s.id] ? `${fmt(s.requisH, 1)} h / ${fmt(s.arretsH, 1)} h` : '—')));
  out.push(h('h3', {}, 'Séance 1'), t, h('p', {}, 'En-cours (lots) : ', h('span', { class: 'meas' }, C.wip.map((w, i) => S.measured.wip[i] !== undefined ? w : '?').join(' · '))));
  if (S.measured.misc.shift) { const sh = C.shift; out.push(h('p', { class: 'meas' }, `Équipe du matin : ouverture ${sh.ouverture} min, arrêts programmés ${sh.arretsProg} min, pannes ${sh.pannes} min, cadence ${sh.cadReelle}/${sh.cadNom} b/h, ${sh.produites} produites, ${sh.rejets} rejetées`)); }
  const t2 = h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Poste'), h('th', {}, 'P moy. (kW)'), h('th', {}, 'P inst. (kW)')));
  for (const e of C.expected.s2.en) t2.append(h('tr', {}, h('td', {}, e.nom), h('td', { class: 'n' }, S.measured.pince[e.id] !== undefined ? fmt(e.pMoy, 1) : '—'), h('td', { class: 'n' }, S.measured.plaque[e.id] !== undefined ? e.pInst : '—')));
  out.push(h('h3', {}, 'Séance 2'), t2);
  const m = S.measured.misc; out.push(h('p', { class: 'meas' }, [m.prod ? `Production semaine : ${C.expected.s2.hlWeek} hL` : '', m.eau ? `Eau : ${C.expected.s2.eauWeek} m³ (NEP ${C.expected.s2.nepWeek} m³)` : '', m.therm ? `Sortie pasteurisateur : ${C.expected.s2.tPasOut} °C` : ''].filter(Boolean).join(' · ') || '—'));
  return out;
}

// ---------------- Dossier, sauvegarde ----------------
function renderDossier() {
  const out = [h('h2', {}, "Dossier d'équipe")];
  out.push(h('div', { class: 'card' }, h('b', {}, `${S.team.groupe} · Équipe ${S.team.equipe}`), h('div', {}, S.team.membres.map((m) => `${m.nom} (${m.mat})`).join(', ')), h('small', {}, `Données propres à l'équipe · version ${VERSION}`)));
  const t = h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Séance'), h('th', {}, 'Avancement'), h('th', {}, 'Note auto /20')));
  for (const s of SEANCES) { const sc = seanceScore(C, S, s.n); t.append(h('tr', {}, h('td', {}, `S${s.n} ${s.t}`), h('td', {}, h('div', { class: 'bar' }, h('i', { style: `width:${Math.round(100 * sc.answered / sc.total)}%` }))), h('td', { class: 'n' }, fmt(sc.note, 1)))); }
  out.push(t);
  out.push(h('div', { class: 'row', style: 'margin-top:10px' },
    h('button', { class: 'btn', onclick: exportJson }, 'Exporter le dossier (.json)'),
    h('button', { class: 'btn sec', onclick: openReport }, 'Rapport imprimable'),
    h('button', { class: 'btn sec', onclick: importJson }, 'Importer un dossier')));
  out.push(h('div', { class: 'card warn' }, h('b', {}, 'Changer d\'appareil ou de navigateur'), h('p', {}, "Exportez le dossier à la fin de chaque séance et envoyez-le à l'enseignant. Pour reprendre ailleurs, importez ce fichier. Ne travaillez pas en navigation privée.")));
  return out;
}
function download(name, content, type = 'application/json') {
  const blob = new Blob([content], { type }); const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
async function digest(txt) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16); } catch { return 'na'; } }
async function exportJson() {
  const notes = Object.fromEntries(SEANCES.map((s) => [`S${s.n}`, Math.round(seanceScore(C, S, s.n).note * 100) / 100]));
  const payload = { app: 'IMSP544-TROPICAM', version: VERSION, exported: new Date().toISOString(), notes, state: S };
  payload.empreinte = await digest(JSON.stringify(payload.state));
  download(`IMSP544_${S.team.groupe}_E${S.team.equipe}_S${S.seance}.json`, JSON.stringify(payload));
  log('export'); save(); toast('Dossier exporté. Transmettez le fichier à votre enseignant.');
}
function importJson() {
  const inp = h('input', { type: 'file', accept: '.json,application/json' });
  inp.onchange = async () => {
    try {
      const d = JSON.parse(await inp.files[0].text());
      if (d.app !== 'IMSP544-TROPICAM' || !Array.isArray(d.state?.team?.membres) || !d.state.team.membres.length ||
          typeof d.state.seedStr !== 'string' || ![1,2,3,4,5,6].includes(d.state.seance) ||
          !Array.isArray(d.state.log) || !Array.isArray(d.state.leaks) ||
          !['ans','choices','flags','locks','measured'].every(k => d.state[k] && typeof d.state[k] === 'object' && !Array.isArray(d.state[k])) ||
          !Object.keys(blank().measured).every(k => d.state.measured[k])) throw new Error('format');
      if (S && !confirm(`Remplacer le dossier de « ${S.team.groupe} · Équipe ${S.team.equipe} » sur cet appareil par celui de « ${d.state.team.groupe} · Équipe ${d.state.team.equipe} » ?`)) return;
      const candidate = makeCase(d.state.seedStr);
      buildItems(candidate, d.state);
      S = d.state; C = candidate; log('import'); save(); closeModal(); syncScene(); render(); toast('Dossier importé.');
    } catch { toast("Ce fichier n'est pas un dossier IMSP 544 valide."); }
  };
  inp.click();
}
function openReport() {
  const w = window.open('', '_blank');
  const html = buildReport(C, S, { seanceScore, buildItems, solved, projectBudget, projectGains, futureLine, codirQuestions });
  if (!w) { download(`Rapport_IMSP544_${S.team.groupe}_E${S.team.equipe}.html`, html, 'text/html'); return; }
  w.document.write(html); w.document.close();
}

// ---------------- Accueil et menu ----------------
function welcome() {
  const membres = [0, 1, 2, 3].map(() => ({ nom: h('input', { placeholder: 'Nom et prénom' }), mat: h('input', { placeholder: 'Matricule', autocapitalize: 'characters' }) }));
  const grp = h('select', {}, ['G1', 'G2', 'G3'].map((g) => h('option', { value: g }, g)));
  const eq = h('input', { inputmode: 'numeric', placeholder: 'ex. 4' });
  const go = () => {
    if (membres.some(m => Boolean(m.nom.value.trim()) !== Boolean(m.mat.value.trim()))) {
      toast('Complétez le nom et le matricule de chaque membre ou laissez la ligne vide.');
      return;
    }
    const ms = membres.map((m) => ({ nom: m.nom.value.trim(), mat: m.mat.value.trim().toUpperCase() })).filter((m) => m.nom && m.mat);
    if (ms.length < 1 || !eq.value.trim()) { toast('Indiquez le numéro d\'équipe et au moins un membre avec son matricule.'); return; }
    const seedStr = ms.map((m) => m.mat).sort().join('|');
    S = blank({ groupe: grp.value, equipe: eq.value.trim(), membres: ms }, seedStr); C = makeCase(seedStr); log('start'); save(); closeModal(); syncScene(); render();
    setTimeout(() => toast('Touchez un poste de la ligne pour commencer vos relevés.'), 600);
  };
  modal(
    h('h2', {}, 'Mission « Usine du futur »'),
    h('p', {}, "TROPICAM SA, Douala-Bassa. La ligne de conditionnement n° 2 plafonne alors que la demande progresse de 9 % par an. Votre équipe d'ingénieurs juniors a 6 séances pour diagnostiquer, concevoir, chiffrer et convaincre le CODIR."),
    h('div', { class: 'grid2' }, h('label', {}, 'Groupe', grp), h('label', {}, "N° d'équipe", eq)),
    h('h4', {}, 'Membres de l\'équipe (jusqu’à 4)'),
    membres.map((m) => h('div', { class: 'member' }, m.nom, m.mat)),
    h('p', { class: 'muted' }, "Les données de l'usine dépendent de vos matricules : chaque équipe a son propre cas. Tout reste sur cet appareil, sans connexion."),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: go }, 'Commencer la mission'), h('button', { class: 'btn sec', onclick: importJson }, 'Reprendre un dossier (.json)'),
      h('button', { class: 'btn sec', onclick: () => { S = blank({ groupe: 'DEMO', equipe: '0', membres: [{ nom: 'Démonstration', mat: 'DEMO' }] }, 'DEMO'); C = makeCase('DEMO'); save(); closeModal(); syncScene(); render(); } }, 'Mode démonstration')),
  );
}
function menu() {
  modal(h('h2', {}, 'Menu'),
    h('div', { class: 'opts' },
      h('h3', {}, `Graphismes · ${scene.quality} · ${Math.round(scene.fps) || '…'} i/s`),
      h('div', { class: 'row' }, ['auto','bas','moyen','haut'].map(q =>
        h('button', { class: 'btn' + (scene.mode === q ? '' : ' sec'), onclick: () => { scene.setQuality(q); closeModal(); toast('Graphismes · ' + q); } }, q))),
      h('button', { class: 'btn sec', onclick: () => { closeModal(); help(); } }, 'Aide et commandes'),
      h('button', { class: 'btn sec', onclick: () => { closeModal(); exportJson(); } }, 'Exporter le dossier d\'équipe'),
      h('button', { class: 'btn sec', onclick: () => { closeModal(); importJson(); } }, 'Importer un dossier'),
      h('button', { class: 'btn sec', onclick: () => { if (confirm('Commencer une nouvelle équipe sur cet appareil ? Exportez d\'abord le dossier actuel.')) { localStorage.removeItem(KEY); S = null; C = null; welcome(); } } }, 'Nouvelle équipe'),
      h('a', { class: 'btn sec', href: 'enseignant.html', style: 'text-align:center;text-decoration:none' }, 'Espace enseignant'),
      h('button', { class: 'btn', onclick: closeModal }, 'Fermer')),
    h('p', { class: 'muted' }, `Version ${VERSION} · IUT de Douala · Licence GIM, parcours IMSP · fonctionne hors ligne`));
}
function help() {
  modal(h('h2', {}, 'Aide'), h('ul', {},
    h('li', {}, 'Tourner la vue : glisser (un doigt ou clic gauche). Zoomer : pincer ou molette. Se déplacer : deux doigts ou clic droit.'),
    h('li', {}, 'Touchez un poste pour ouvrir ses instruments (onglet Poste). Touchez les piles de caisses pour compter les en-cours.'),
    h('li', {}, 'Chaque question numérique a 3 essais (100 %, 85 %, 70 % des points). Après 3 échecs, la valeur de reprise s\'affiche pour continuer la mission.'),
    h('li', {}, 'La virgule et le point sont acceptés. Indiquez les taux entre 0 et 1 (0,78), sauf quand l\'unité est %.'),
    h('li', {}, 'Si la 3D est lente : Menu > Graphismes > bas.'),
    h('li', {}, 'Exportez le dossier (.json) à la fin de chaque séance.')), h('button', { class: 'btn', onclick: closeModal }, 'Compris'));
}
$('#menu-btn').addEventListener('click', menu);
$('#brand').addEventListener('click', () => { if (S) { view = 'mission'; scene.focus(null); scene.highlight(null); render(); } });
$('#hud-overview').addEventListener('click', () => { scene.focus(null); scene.highlight(null); });
$('#grab').addEventListener('click', () => $('#panel').classList.toggle('max'));
window.addEventListener('resize', () => renderTop());

// ---------------- Démarrage ----------------
if (S && S.v && C) { syncScene(); render(); } else { S = null; welcome(); }
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const sw = navigator.serviceWorker;
  let notice;
  sw.addEventListener('message', event => {
    const {type, version} = event.data || {};
    if (type !== 'VERSION' || typeof version !== 'string' || notice || version.split('-')[0] === VERSION) return;
    notice = h('div', { class:'update-notice', role:'status' },
      h('span', {}, 'Nouvelle version disponible'),
      h('button', {class:'btn small', onclick:() => {
        if (confirm('Les saisies non validées seront perdues. Si vous avez commencé, exportez votre dossier avant la mise à jour. Recharger maintenant ?')) location.reload();
      }}, 'Actualiser'),
      h('button', {class:'btn small sec', onclick:() => notice.remove()}, 'Plus tard'));
    document.body.append(notice);
  });
  sw.register('sw.js', {updateViaCache:'none'}).then(reg => {
    const ask = () => reg.active?.postMessage('VERSION');
    ask();
    let last = Date.now();
    const check = () => {
      if (document.hidden || !navigator.onLine || Date.now()-last < 60000) return;
      last = Date.now();
      reg.update().then(ask).catch(() => {});
    };
    document.addEventListener('visibilitychange',check);
    window.addEventListener('online',check);
    setInterval(check, 15*60*1000);
  }).catch(() => {});
}
window.__imsp544 = { scene, get S() { return S; }, get C() { return C; }, pick: onPick, go: goSeance, render: () => render() };
