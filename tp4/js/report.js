// Rapport imprimable (dossier de mission) : HTML autonome, à imprimer en PDF depuis le navigateur.
import { VERSION, CASE, OBSERVATIONS, SMED_ACTIONS, TPM_ACTIONS, LAYOUTS, SENSORS, AM_PARTS } from './data.js';
import { isCorrect, parseNum, MAX_TRIES } from './items.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f = (x, d = 2) => (isFinite(x) ? Number(x).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');

export function buildReport(C, S, api) {
  const { seanceScore, buildItems, projectBudget, projectGains, futureLine, codirQuestions } = api;
  const items = buildItems(C, S);
  const titles = ['Audit des flux et de la performance', 'Diagnostic énergétique et environnemental', 'Solution Lean et efficiente', 'Brique numérique et innovante', 'Business case', 'Soutenance CODIR'];
  const ansCell = (it) => {
    const a = S.ans[it.id]; if (!a) return '<td>—</td><td>—</td>';
    if (['num', 'choice', 'multi', 'rank'].includes(it.type)) {
      const tries = a.tries || []; const k = tries.findIndex((v, i) => i < MAX_TRIES && isCorrect(it, v));
      const show = (v) => (it.type === 'num' ? f(parseNum(v), 3) : Array.isArray(v) ? v.join(', ') : v);
      return `<td>${esc(tries.map(show).join(' → '))}</td><td>${k >= 0 ? `juste (essai ${k + 1})` : tries.length >= MAX_TRIES ? 'faux' : 'en cours'}</td>`;
    }
    if (it.type === 'select' || it.type === 'found') return `<td>${esc((a.value || []).join(', '))}</td><td>choix</td>`;
    if (it.type === 'done') return `<td>${a.value ? 'oui' : 'non'}</td><td></td>`;
    if (it.type === 'text') return `<td colspan="2">${esc(a.value)}</td>`;
    return '<td></td><td></td>';
  };
  let body = '';
  for (let s = 1; s <= 6; s++) {
    const sc = seanceScore(C, S, s);
    body += `<h2>Séance ${s} · ${titles[s - 1]} <span class="n">${f(sc.note, 1)}/20 (auto)</span></h2>`;
    body += '<table><tr><th>Question</th><th>Réponse(s)</th><th>Statut</th></tr>';
    for (const it of items.filter((i) => i.s === s)) body += `<tr><td>${esc(it.label)}${it.unit ? ` <i>(${esc(it.unit)})</i>` : ''}</td>${ansCell(it)}</tr>`;
    body += '</table>';
    if (s === 3 && S.locks.s3) {
      const fl = futureLine(C, S.choices);
      body += `<p><b>Choix :</b> SMED ${esc((S.choices.smedActions || []).join(', '))} · TPM ${esc((S.choices.tpm || []).join(', '))} · implantation ${esc(S.choices.layout || '—')}. Goulot futur : ${esc(fl.goulot.nom)} (${f(fl.goulot.debit)} lot/h).</p>`;
    }
    if (s === 5 && S.locks.s5) {
      const b = projectBudget(C, S.choices); const g = projectGains(C, S.choices);
      body += '<table><tr><th>Investissement</th><th>M FCFA</th></tr>' + b.lines.map((l) => `<tr><td>${esc(l.label)}</td><td class="n">${f(l.inv, 1)}</td></tr>`).join('') + `<tr><th>Total</th><th class="n">${f(b.total, 1)}</th></tr></table>`;
      if (S.flags.sim5) body += `<p>Année simulée : ${f(S.flags.sim5.sans / 1e6)} ML vendus sans projet, ${f(S.flags.sim5.avec / 1e6)} ML avec projet ; flux net simulé ${f(S.flags.sim5.flux, 1)} M FCFA.</p>`;
    }
  }
  const team = S.team;
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Dossier IMSP 544 · ${esc(team.groupe)} équipe ${esc(team.equipe)}</title>
<style>body{font:12px/1.4 Arial,sans-serif;color:#111;margin:18px}h1{font-size:20px;margin:0}h2{font-size:15px;border-bottom:2px solid #ff9f1c;padding-bottom:3px;margin-top:22px}
table{border-collapse:collapse;width:100%;margin:6px 0}td,th{border:1px solid #bbb;padding:3px 5px;vertical-align:top;text-align:left}th{background:#f3efe6}.n{text-align:right;font-family:monospace}
.head{display:flex;justify-content:space-between;border-bottom:4px solid #0b1818;padding-bottom:8px}.box{border:1px solid #999;padding:8px;margin:10px 0}
@media print{button{display:none}h2{page-break-after:avoid}tr{page-break-inside:avoid}}</style></head><body>
<div style="text-align:right;margin-bottom:6px"><button onclick="print()" style="padding:8px 14px">Imprimer / PDF</button></div>
<div class="head"><div><h1>Dossier de mission « Usine du futur » · TROPICAM ligne n° 2</h1>
<div>IUT de Douala · Licence GIM, parcours IMSP · EC IMSP 544 · 2026-2027</div></div>
<div style="text-align:right">${esc(team.groupe)} · Équipe ${esc(team.equipe)}<br>${team.membres.map((m) => `${esc(m.nom)} (${esc(m.mat)})`).join('<br>')}</div></div>
<div class="box">Généré le ${new Date().toLocaleString('fr-FR')} · simulateur v${VERSION}. Les notes affichées sont <b>automatiques et indicatives</b> : elles comptent au plus pour 60 % de la note de séance. Le livrable papier, l'oral et la soutenance devant le CODIR complètent l'évaluation.</div>
${body}
<h2>Validation de l'enseignant</h2><table><tr><th>Séance</th><th>Note livrable /20</th><th>Oral /20</th><th>Visa</th></tr>${[1, 2, 3, 4, 5, 6].map((s) => `<tr><td>S${s}</td><td></td><td></td><td></td></tr>`).join('')}</table>
</body></html>`;
}
