// Questions, valeurs attendues et notation automatique, séance par séance.
// Même code dans l'application étudiant et dans l'espace enseignant : la note est recalculée à partir des réponses brutes.
import {
  CASE, OBSERVATIONS, MUDAS, SMED_OPS, SMED_ACTIONS, TPM_ACTIONS, ISHIKAWA, FIVE_M, LAYOUTS, SENSORS, AM_PARTS, CODIR_Q,
  futureLine, smedResult, npv, irr, paybackActu, rng,
} from './data.js';

export const COEF = [1, 0.85, 0.7]; // 1er, 2e, 3e essai
export const MAX_TRIES = 3;

const N = (id, s, label, unit, expected, tol = 0.02, weight = 1, extra = {}) => ({ id, s, label, unit, type: 'num', expected, tol, weight, ...extra });
const CH = (id, s, label, options, expected, weight = 1, extra = {}) => ({ id, s, label, type: 'choice', options, expected, weight, ...extra });

export function parseNum(v) {
  if (v === null || v === undefined) return NaN;
  const t = String(v).replace(/\s/g, '').replace(/\u202f/g, '').replace(',', '.');
  if (t === '' || !/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(t)) return NaN;
  return parseFloat(t);
}

// --------- Investissement et gains selon les choix de l'équipe ---------
export function projectBudget(C, ch = {}) {
  const lines = [];
  const add = (label, inv, src) => { if (inv > 0) lines.push({ label, inv, src }); };
  const smed = smedResult(ch.smedActions || []);
  const tpmCost = (ch.tpm || []).reduce((a, id) => a + (TPM_ACTIONS.find((x) => x.id === id)?.cost || 0), 0);
  add('Chantier SMED, 5S et outillage dédié', smed.cost + tpmCost, 'Séance 3');
  const lay = LAYOUTS.find((l) => l.id === ch.layout); if (lay) add(`Implantation : ${lay.label}`, lay.cost, 'Séance 3');
  for (const id of ch.energy || []) { const a = C.expected.s2.actions2.find((x) => x.id === id); if (a) add(a.label, a.inv, 'Séance 2'); }
  const sens = (ch.sensors || []).map((id) => SENSORS.find((x) => x.id === id)).filter(Boolean);
  if (sens.length) add('Capteurs, passerelle et supervision IIoT', sens.reduce((a, b) => a + b.cost, 0), 'Séance 4');
  if ((ch.amParts || []).length) add('Imprimante 3D, matière et formation', 8.0, 'Séance 4');
  const total = lines.reduce((a, b) => a + b.inv, 0);
  let opex = 0;
  if (sens.length) opex += 1.6; // maintenance, étalonnage, abonnement plateforme
  if ((ch.amParts || []).length) opex += 1.8; // contrat prestataire d'impression
  opex += smed.opex;
  for (const id of ch.tpm || []) opex += TPM_ACTIONS.find((x) => x.id === id)?.opex || 0;
  return { lines, total, opex };
}

export function projectGains(C, ch = {}) {
  const fl = futureLine(C, ch);
  const e1 = C.expected.s1;
  const capL = fl.goulot.debit * CASE.lotL * CASE.hoursYear;
  const demL = e1.annualML * 1e6 * (1 + CASE.demandeCroissance);
  const volL = Math.max(0, Math.min(capL, demL) - e1.annualML * 1e6);
  const vol = volL * CASE.margeL / 1e6;
  const energie = (ch.energy || []).reduce((a, id) => a + (C.expected.s2.actions2.find((x) => x.id === id)?.gain || 0), 0);
  const goodAM = (ch.amParts || []).some((id) => AM_PARTS.find((p) => p.id === id)?.good);
  const arrets = (goodAM ? C.expected.s4.amGain : 0) + ((ch.sensors || []).includes('C1') ? C.expected.s4.iotGain : 0);
  return { fl, capL, demL, volL, vol, energie, arrets, brut: vol + energie + arrets };
}

// --------- Définition des questions ---------
export function buildItems(C, state = {}) {
  const e1 = C.expected.s1, e2 = C.expected.s2, e4 = C.expected.s4;
  const ch = state.choices || {};
  const items = [];
  // Séance 1
  for (const s of C.stations) {
    items.push(N(`s1_tc_${s.id}`, 1, `${s.nom} : temps de cycle moyen`, 'min/lot', e1.tcMean[s.id], 0.02, 0.5, { group: 'vsm', col: 'tc', poste: s.id }));
    items.push(N(`s1_d_${s.id}`, 1, `${s.nom} : disponibilité D`, '(0 à 1)', e1.d[s.id], 0.01, 0.5, { group: 'vsm', col: 'd', poste: s.id }));
    items.push(N(`s1_q_${s.id}`, 1, `${s.nom} : débit réel (60/TC) × D`, 'lot/h', e1.debit[s.id], 0.025, 0.5, { group: 'vsm', col: 'debit', poste: s.id }));
  }
  items.push(CH('s1_goulot', 1, 'Quel est le poste goulot ?', C.stations.map((s) => ({ v: s.id, t: s.nom })), e1.goulot, 2));
  items.push(N('s1_lead', 1, "Temps d'écoulement (lead time) au rythme du goulot", 'h', e1.leadH, 0.03, 1));
  items.push(N('s1_va', 1, 'Part du temps à valeur ajoutée dans le lead time', '%', e1.vaPct, 0.05, 1));
  items.push(N('s1_D', 1, 'Remplissage, équipe du matin : disponibilité D', '(0 à 1)', e1.D, 0.01, 1, { group: 'trs' }));
  items.push(N('s1_P', 1, 'Remplissage : performance P', '(0 à 1)', e1.P, 0.01, 1, { group: 'trs' }));
  items.push(N('s1_Q', 1, 'Remplissage : qualité Q', '(0 à 1)', e1.Q, 0.005, 1, { group: 'trs' }));
  items.push(N('s1_trs', 1, 'Remplissage : TRS (base temps requis)', '(0 à 1)', e1.trs, 0.015, 1.5, { group: 'trs' }));
  items.push(N('s1_trsOuv', 1, "Remplissage : TRS rapporté au temps d'ouverture", '(0 à 1)', e1.trsOuv, 0.015, 1, { group: 'trs' }));
  items.push(N('s1_annual', 1, 'Production annuelle permise par le goulot (7 200 h)', 'millions de litres', e1.annualML, 0.02, 1.5));
  for (const o of OBSERVATIONS) items.push(CH(`s1_m_${o.id}`, 1, `Observation « ${o.titre} » : quel gaspillage ?`, MUDAS.map((m) => ({ v: m, t: m })), o.muda, 0.5, { group: 'muda', obs: o.id }));

  // Séance 2
  for (const e of e2.en) items.push(N(`s2_fc_${e.id}`, 2, `${e.nom} : facteur de charge`, '(0 à 1)', e.pMoy / e.pInst, 0.02, 0.5, { group: 'energie', poste: e.id }));
  items.push(N('s2_kwh', 2, 'Consommation électrique de la semaine type (138,5 h)', 'kWh', e2.kwhWeek, 0.02, 1));
  items.push(N('s2_ipe', 2, 'IPE de la ligne', 'kWh/hL', e2.ipe, 0.02, 2));
  items.push(N('s2_surmin', 2, 'Surconsommation annuelle, borne basse (réf. 8,5 kWh/hL)', 'M FCFA/an', e2.surFcfaMin, 0.04, 1));
  items.push(N('s2_surmax', 2, 'Surconsommation annuelle, borne haute (réf. 7,0 kWh/hL)', 'M FCFA/an', e2.surFcfaMax, 0.04, 1));
  items.push({ id: 's2_fclow', s: 2, label: 'Les deux postes au facteur de charge le plus faible', type: 'multi', options: e2.en.map((e) => ({ v: e.id, t: e.nom })), expected: e2.fcLow2, weight: 1.5 });
  items.push(N('s2_eau', 2, "Ratio d'eau de process", 'm³/hL', e2.eauRatio, 0.03, 1));
  for (const a of e2.actions2) items.push(N(`s2_gain_${a.id}`, 2, `Économie annuelle : ${a.label}`, 'M FCFA/an', a.gain, 0.03, 1));
  items.push({ id: 's2_rank', s: 2, label: 'Classez les trois actions par ratio économie annuelle / investissement (meilleure en premier)', type: 'rank', options: e2.actions2.map((a) => ({ v: a.id, t: a.label })), expected: e2.rank2, weight: 2 });
  items.push(CH('s2_therm', 2, `La caméra thermique montre l'eau de refroidissement du pasteurisateur à ${e2.tPasOut} °C en sortie. Que proposez-vous ?`, [
    { v: 'a', t: "Rien : c'est normal pour un pasteurisateur" },
    { v: 'b', t: "Préchauffer l'eau de process ou de NEP avec un échangeur à plaques" },
    { v: 'c', t: 'Baisser la température de pasteurisation à 80 °C' },
    { v: 'd', t: "Rejeter l'eau plus vite pour refroidir l'atelier" }], 'b', 1.5));
  items.push({ id: 's2_leaks', s: 2, label: "Fuites d'air comprimé localisées aux ultrasons", type: 'found', expected: e2.leaks.map((l) => l.id), weight: 1.5 });

  // Séance 3
  for (const i of ISHIKAWA) items.push(CH(`s3_ish_${i.id}`, 3, `Cause : ${i.label}`, FIVE_M.map((m) => ({ v: m, t: m })), i.m, 0.5, { group: 'ishikawa' }));
  for (const o of SMED_OPS) items.push(CH(`s3_smed_${o.id}`, 3, o.label, [{ v: 'INT', t: 'Interne (ligne arrêtée)' }, { v: 'EXT', t: 'Externe (ligne en marche)' }], o.nature, 0.5, { group: 'smedclass' }));
  const sm = smedResult(ch.smedActions || []);
  items.push({ id: 's3_smedsel', s: 3, label: 'Actions SMED retenues', type: 'select', options: SMED_ACTIONS.map((a) => ({ v: a.id, t: a.label })), expected: SMED_ACTIONS.filter((a) => a.good).map((a) => a.id), forbidden: ['A5'], weight: 2, choiceKey: 'smedActions' });
  items.push(N('s3_newtime', 3, 'Durée du changement de format après vos actions (ligne arrêtée)', 'min', sm.total, 0.01, 1));
  items.push(N('s3_gainweek', 3, 'Temps rendu au goulot par semaine (3 changements de format)', 'min/semaine', 3 * (98 - sm.total), 0.01, 1));
  items.push({ id: 's3_tpmsel', s: 3, label: 'Plan TPM retenu', type: 'select', options: TPM_ACTIONS.map((a) => ({ v: a.id, t: a.label })), expected: TPM_ACTIONS.filter((a) => a.good).map((a) => a.id), weight: 2, choiceKey: 'tpm' });
  items.push(CH('s3_layout', 3, 'Implantation retenue', LAYOUTS.map((l) => ({ v: l.id, t: `${l.label} (${l.cost} M FCFA)` })), 'L2', 1, { choiceKey: 'layout' }));
  const fl = futureLine(C, ch);
  const rem = fl.st.find((s) => s.id === 'REM');
  items.push(N('s3_remdebit', 3, 'Débit réel futur du remplissage', 'lot/h', rem.debit, 0.025, 1.5, { needs: 'simulate3' }));
  items.push(CH('s3_newgoulot', 3, 'Après vos actions, quel poste devient le goulot ?', C.stations.map((s) => ({ v: s.id, t: s.nom })), fl.goulot.id, 2, { needs: 'simulate3' }));
  items.push(N('s3_gainhl', 3, 'Gain de capacité de la ligne', 'hL/mois', (fl.goulot.debit - e1.debit[e1.goulot]) * 2 * 600, 0.03, 1.5, { needs: 'simulate3' }));

  // Séance 4
  items.push({ id: 's4_sensors', s: 4, label: 'Capteurs IIoT retenus', type: 'select', options: SENSORS.map((x) => ({ v: x.id, t: x.label })), expected: SENSORS.filter((x) => x.good).map((x) => x.id), weight: 3, choiceKey: 'sensors' });
  items.push({ id: 's4_am', s: 4, label: 'Pièces candidates à la fabrication additive', type: 'select', options: AM_PARTS.map((x) => ({ v: x.id, t: x.label })), expected: AM_PARTS.filter((x) => x.good).map((x) => x.id), weight: 2, choiceKey: 'amParts' });
  items.push(N('s4_heure', 4, "Coût d'une heure d'arrêt du goulot (marge perdue)", 'FCFA/h', e4.coutHeureGoulot, 0.02, 1));
  items.push(N('s4_amgain', 4, 'Gain annuel de la fabrication additive (arrêts évités)', 'M FCFA/an', e4.amGain, 0.03, 1.5));
  items.push(N('s4_iotgain', 4, 'Gain annuel de la surveillance de la température de pasteurisation', 'M FCFA/an', e4.iotGain, 0.02, 1.5));
  items.push(CH('s4_alarm', 4, "Alarme : la température de pasteurisation est descendue à 89,4 °C pendant 40 s sur le lot en cours. Que faites-vous ?", [
    { v: 'a', t: 'Rien : 89,4 °C est proche de 92 °C' },
    { v: 'b', t: 'Isoler et bloquer le lot concerné, déclencher une demande d\'intervention, analyser la cause' },
    { v: 'c', t: 'Augmenter la consigne à 100 °C pour compenser' },
    { v: 'd', t: "Arrêter les capteurs qui donnent de fausses alarmes" }], 'b', 2));
  items.push({ id: 's4_export', s: 4, label: 'Plan de maintenance exporté vers DI-MAINTO (fichier CSV)', type: 'done', expected: true, weight: 1 });
  items.push({ id: 's4_risk', s: 4, label: 'Limites de la solution numérique identifiées', type: 'multi', options: [
    { v: 'cyber', t: 'Cybersécurité de la passerelle' }, { v: 'etal', t: 'Étalonnage et maintenance des capteurs' },
    { v: 'presta', t: "Dépendance à un prestataire" }, { v: 'couleur', t: 'Couleur des boîtiers' }], expected: ['cyber', 'etal', 'presta'], weight: 1 });

  // Séance 5
  const bud = projectBudget(C, ch); const gn = projectGains(C, ch);
  const F = gn.brut - bud.opex;
  items.push(N('s5_inv', 5, 'Investissement total du projet', 'M FCFA', bud.total, 0.01, 1));
  items.push(CH('s5_env', 5, "L'investissement respecte-t-il l'enveloppe de 45 M FCFA ?", [{ v: 'oui', t: 'Oui' }, { v: 'non', t: 'Non' }], bud.total <= CASE.enveloppe ? 'oui' : 'non', 0.5));
  items.push(N('s5_vol', 5, 'Gain de marge sur volume supplémentaire vendu', 'M FCFA/an', gn.vol, 0.03, 1.5));
  items.push(N('s5_flux', 5, 'Flux net annuel (gains − charges additionnelles)', 'M FCFA/an', F, 0.03, 2));
  items.push(N('s5_van', 5, 'VAN sur 5 ans à 12 %', 'M FCFA', npv(bud.total, F, CASE.tauxActu), 0.03, 2));
  items.push(N('s5_tri', 5, 'TRI', '%', irr(bud.total, F) * 100, 0.03, 2));
  items.push(N('s5_pba', 5, 'Délai de retour actualisé', 'ans', paybackActu(bud.total, F, CASE.tauxActu), 0.04, 1.5));
  items.push(N('s5_sens', 5, 'VAN si tous les gains baissent de 20 %', 'M FCFA', npv(bud.total, gn.brut * 0.8 - bud.opex, CASE.tauxActu), 0.04, 1.5));
  items.push({ id: 's5_sim', s: 5, label: 'Année simulée avec et sans projet', type: 'done', expected: true, weight: 1 });
  items.push(CH('s5_double', 5, "Une équipe ajoute 3 points de disponibilité au remplissage « grâce à l'IIoT » en plus du gain SMED/TPM. Que dites-vous ?", [
    { v: 'a', t: "C'est juste : chaque technologie apporte son gain" },
    { v: 'b', t: 'Double comptage : le même gain de disponibilité au goulot est compté deux fois' },
    { v: 'c', t: "C'est prudent : il faut toujours ajouter une marge" }], 'b', 1.5));

  // Séance 6
  const qs = codirQuestions(C);
  for (const q of qs) items.push({ id: `s6_${q.id}`, s: 6, label: `${q.who} : ${q.q}`, type: 'text', concepts: q.concepts, weight: 3 });
  items.push({ id: 's6_dossier', s: 6, label: 'Dossier final généré', type: 'done', expected: true, weight: 2 });

  return items;
}

export function codirQuestions(C) {
  const R = rng(C.seed ^ 0x5eed);
  const pool = [...CODIR_Q];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  // Q1 (TRI) toujours posée, puis 3 autres
  const q1 = CODIR_Q[0];
  return [q1, ...pool.filter((q) => q.id !== 'Q1').slice(0, 3)];
}

// --------- Contrôle d'une réponse ---------
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function textScore(item, text, others = []) {
  const words = norm(text).split(/[^a-z0-9%]+/).filter(Boolean);
  if (words.length < 8) return { score: 0, hit: [], miss: item.concepts.map((c) => c[0]) };
  const uniq = new Set(words);
  if (uniq.size / words.length < 0.45) return { score: 0, hit: [], miss: [], note: 'mots répétés' };
  if (others.some((o) => o && norm(o).trim() === norm(text).trim())) return { score: 0, hit: [], miss: [], note: 'copie' };
  const t = norm(text);
  const hit = [], miss = [];
  for (const group of item.concepts) (group.some((k) => t.includes(norm(k))) ? hit : miss).push(group[0]);
  const gate = Math.min(1, words.length / 25);
  return { score: 0.3 * gate + 0.7 * hit.length / item.concepts.length, hit, miss };
}

export function isCorrect(item, v) {
  switch (item.type) {
    case 'num': {
      const x = parseNum(v); if (!isFinite(x)) return false;
      const e = item.expected; if (!isFinite(e)) return false;
      if (Math.abs(e) < 1e-9) return Math.abs(x) < 1e-6;
      return Math.abs(x - e) / Math.abs(e) <= item.tol;
    }
    case 'choice': return v === item.expected;
    case 'multi': { const a = [...(v || [])].sort().join('|'); return a === [...item.expected].sort().join('|'); }
    case 'rank': return (v || []).join('|') === item.expected.join('|');
    default: return false;
  }
}

// Note d'un item à partir de l'historique des essais (ans = { tries: [...], ... })
export function itemScore(item, ans, ctx = {}) {
  if (!ans) return 0;
  switch (item.type) {
    case 'num': case 'choice': case 'multi': case 'rank': {
      const tries = ans.tries || [];
      for (let i = 0; i < Math.min(tries.length, MAX_TRIES); i++) if (isCorrect(item, tries[i])) return COEF[i];
      return 0;
    }
    case 'select': {
      const sel = new Set(ans.value || []); const exp = new Set(item.expected);
      let ok = 0; for (const o of item.options) if (sel.has(o.v) === exp.has(o.v)) ok++;
      let s = ok / item.options.length;
      if ((item.forbidden || []).some((f) => sel.has(f))) s = Math.min(s, 0.3);
      return s;
    }
    case 'found': { const f = new Set(ans.value || []); const good = item.expected.filter((x) => f.has(x)).length; const bad = [...f].filter((x) => !item.expected.includes(x)).length; return Math.max(0, good - bad) / item.expected.length; }
    case 'done': return ans.value ? 1 : 0;
    case 'text': return textScore(item, ans.value || '', ctx.others || []).score;
    default: return 0;
  }
}

export function seanceScore(C, state, s) {
  const items = buildItems(C, state).filter((i) => i.s === s);
  const texts = items.filter((i) => i.type === 'text').map((i) => state.ans?.[i.id]?.value || '');
  let tot = 0, w = 0; const detail = [];
  let ti = -1;
  for (const it of items) {
    const a = state.ans?.[it.id];
    if (it.type === 'text') ti++;
    const others = it.type === 'text' ? texts.filter((_, k) => k !== ti) : [];
    const sc = itemScore(it, a, { others });
    tot += sc * it.weight; w += it.weight;
    detail.push({ id: it.id, label: it.label, weight: it.weight, score: sc, answered: !!a });
  }
  return { note: w ? (20 * tot / w) : 0, detail, answered: detail.filter((d) => d.answered).length, total: detail.length };
}
