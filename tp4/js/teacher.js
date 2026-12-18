// Espace enseignant : import des dossiers .json, recalcul des notes, export CSV.
import { makeCase, VERSION } from './data.js';
import { seanceScore, buildItems } from './items.js';

const $ = (s) => document.querySelector(s);
// Empreinte SHA-256 du code enseignant (le code lui-même n'est pas dans l'application).
const PW_HASH = '36e1ce715a7de72fca835572516d2d057b29d62550ac06174760660ff789cce0';
const KEYT = 'imsp544.teacher.files';
let files = JSON.parse(sessionStorage.getItem(KEYT) || '[]');

async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
async function unlock() {
  const ok = (await sha($('#pw').value.trim().toUpperCase())) === PW_HASH;
  if (!ok) { alert('Code incorrect.'); return; }
  sessionStorage.setItem('imsp544.teacher', '1'); show();
}
function show() { $('#lock').classList.add('hidden'); $('#space').classList.remove('hidden'); draw(); }
$('#pwgo').onclick = unlock; $('#pw').addEventListener('keydown', (e) => { if (e.key === 'Enter') unlock(); });
if (sessionStorage.getItem('imsp544.teacher')) show();

function evalFile(d) {
  const S = d.state; const C = makeCase(S.seedStr);
  const notes = [1, 2, 3, 4, 5, 6].map((s) => seanceScore(C, S, s));
  const declared = d.notes || {};
  const mismatch = notes.some((n, i) => declared[`S${i + 1}`] !== undefined && Math.abs(declared[`S${i + 1}`] - n.note) > 0.05);
  const seedOk = S.seedStr === S.team.membres.map((m) => m.mat).sort().join('|') || S.seedStr === 'DEMO';
  const span = S.log.length ? (S.log[S.log.length - 1].t - S.log[0].t) / 60000 : 0;
  return { S, C, notes, mismatch, seedOk, span, exported: d.exported, version: d.version };
}
async function addFiles(list) {
  for (const f of list) {
    try { const d = JSON.parse(await f.text()); if (d.app !== 'IMSP544-TROPICAM') throw 0; files = files.filter((x) => !(x.state.team.groupe === d.state.team.groupe && x.state.team.equipe === d.state.team.equipe && x.exported < d.exported)); if (!files.some((x) => x.exported === d.exported && x.state.seedStr === d.state.seedStr)) files.push(d); }
    catch { alert(`Fichier ignoré : ${f.name}`); }
  }
  sessionStorage.setItem(KEYT, JSON.stringify(files)); draw();
}
const fmt = (x) => (isFinite(x) ? x.toFixed(2).replace('.', ',') : '');
function draw() {
  const rows = files.map(evalFile).sort((a, b) => (a.S.team.groupe + a.S.team.equipe.padStart(3, '0')).localeCompare(b.S.team.groupe + b.S.team.equipe.padStart(3, '0')));
  $('#count').textContent = `${rows.length} dossier(s)`;
  const t = $('#tab'); t.innerHTML = '<tr><th>Groupe</th><th>Équipe</th><th>Membres</th>' + [1, 2, 3, 4, 5, 6].map((s) => `<th>S${s}</th>`).join('') + '<th>Activité (min)</th><th>Contrôles</th><th></th></tr>';
  rows.forEach((r, i) => {
    const tr = document.createElement('tr');
    const warn = [!r.seedOk ? 'matricules modifiés' : '', r.mismatch ? 'note déclarée ≠ recalculée' : ''].filter(Boolean).join(' ; ');
    tr.innerHTML = `<td>${r.S.team.groupe}</td><td>${r.S.team.equipe}</td><td>${r.S.team.membres.map((m) => `${m.nom} (${m.mat})`).join('<br>')}</td>` + r.notes.map((n) => `<td class="n">${n.answered ? fmt(n.note) : '—'}</td>`).join('') + `<td class="n">${Math.round(r.span)}</td><td>${warn ? `<span class="badge ko">${warn}</span>` : '<span class="badge ok">ok</span>'}</td><td><button class="btn small sec">Détail</button></td>`;
    tr.querySelector('button').onclick = () => detail(r);
    t.append(tr);
  });
  window.__rows = rows;
}
function detail(r) {
  const items = buildItems(r.C, r.S);
  let html = `<h3>${r.S.team.groupe} · Équipe ${r.S.team.equipe}</h3>`;
  for (let s = 1; s <= 6; s++) {
    const sc = r.notes[s - 1];
    html += `<h4>Séance ${s} : ${fmt(sc.note)}/20</h4><table class="t"><tr><th>Question</th><th>Poids</th><th>Score</th></tr>` + sc.detail.map((d) => `<tr><td>${d.label}</td><td class="n">${d.weight}</td><td class="n">${d.answered ? Math.round(d.score * 100) + ' %' : '—'}</td></tr>`).join('') + '</table>';
    for (const it of items.filter((x) => x.s === s && x.type === 'text')) html += `<div class="card"><b>${it.label}</b><p>${(r.S.ans[it.id]?.value || '—').replace(/</g, '&lt;')}</p></div>`;
  }
  $('#detail').innerHTML = html; $('#detail').scrollIntoView();
}
$('#pick').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = '.json'; i.onchange = () => addFiles([...i.files]); i.click(); };
const drop = $('#drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); addFiles([...e.dataTransfer.files]); });
$('#clear').onclick = () => { if (confirm('Vider la liste ?')) { files = []; sessionStorage.removeItem(KEYT); draw(); } };
$('#csv').onclick = () => {
  const rows = window.__rows || [];
  const head = ['groupe', 'equipe', 'nom', 'matricule', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'activite_min', 'controle'];
  const lines = [head.join(';')];
  for (const r of rows) for (const m of r.S.team.membres) lines.push([r.S.team.groupe, r.S.team.equipe, m.nom, m.mat, ...r.notes.map((n) => (n.answered ? fmt(n.note) : '')), Math.round(r.span), (!r.seedOk || r.mismatch) ? 'a verifier' : 'ok'].join(';'));
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `IMSP544_notes_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
};
document.title += ` · v${VERSION}`;
