// IMSP 544 — Usine virtuelle TROPICAM, ligne n° 2
// Données de référence (cahier de TP IMSP 544) et variantes propres à chaque équipe.
// Toutes les valeurs attendues sont calculées ici, à partir de la graine de l'équipe :
// l'espace enseignant recalcule donc les notes à partir du seul dossier exporté.

export const VERSION = '1.1.0';

// ---------- Générateur pseudo-aléatoire déterministe ----------
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r2 = (x) => Math.round(x * 100) / 100;
const r1 = (x) => Math.round(x * 10) / 10;
const r3 = (x) => Math.round(x * 1000) / 1000;

// ---------- Constantes du cas ----------
export const CASE = {
  takt: 7.0,                 // min/lot (Direction commerciale)
  lotL: 200,                 // L par lot
  hoursYear: 7200,           // h d'ouverture / an
  weekHours: 138.5,          // h d'ouverture de la semaine type
  tarifENEO: 92,             // FCFA/kWh
  tarifThermique: 78,        // FCFA/kWh thermique évité
  tarifCDE: 520,             // FCFA/m3
  margeL: 26,                // FCFA/L marge sur coût variable
  coutRevientL: 310,         // FCFA/L
  enveloppe: 45,             // M FCFA
  tauxActu: 0.12,
  demandeCroissance: 0.09,
  ipeRef: [7.0, 8.5],
  eauRef: [0.30, 0.45],
};

// Les six postes (ordre de la ligne). id utilisé dans la scène 3D.
export const STATIONS = [
  { id: 'REC', nom: 'Réception fruits', tc: 4.0, d: 0.96 },
  { id: 'LAV', nom: 'Lavage / triage', tc: 3.2, d: 0.98 },
  { id: 'EXT', nom: 'Extraction (3 presses)', tc: 6.8, d: 0.81 },
  { id: 'PAS', nom: 'Pasteurisation HTST', tc: 5.1, d: 0.95 },
  { id: 'REM', nom: 'Remplissage aseptique', tc: 7.4, d: 0.78 },
  { id: 'ETI', nom: 'Étiquetage / palettisation', tc: 2.9, d: 0.97 },
];
export const WIP_BASE = [18, 24, 46, 12, 9];

export const ENERGY = [
  { id: 'PAS', nom: 'Pasteurisation (HTST)', pInst: 95, fc: 0.55 },
  { id: 'EXT', nom: 'Extraction (presses)', pInst: 55, fc: 0.62 },
  { id: 'REM', nom: 'Remplissage aseptique', pInst: 40, fc: 0.52 },
  { id: 'FROID', nom: 'Froid / groupe frigorifique', pInst: 30, fc: 0.71 },
  { id: 'UTIL', nom: 'Utilités (air comprimé, éclairage)', pInst: 30, fc: 0.32 },
];

export const MUDAS = ['Surproduction', 'Attente', 'Transport', 'Surprocess', 'Stock', 'Mouvement', 'Défauts'];

// Points d'observation dans l'usine (séance 1) : chaque point illustre un gaspillage.
export const OBSERVATIONS = [
  { id: 'O1', poste: 'EXT', titre: 'Caisses empilées devant les presses',
    texte: "46 lots de fruits pressés attendent devant la pasteurisation et des caisses de fruits s'empilent devant les presses. Certaines caisses sont là depuis la veille.", muda: 'Stock' },
  { id: 'O2', poste: 'REM', titre: 'Opérateur qui part chercher une clé',
    texte: "Pendant un bourrage, l'opérateur du remplissage traverse l'atelier (environ 60 m aller-retour) pour aller chercher une clé à l'outillage central.", muda: 'Mouvement' },
  { id: 'O3', poste: 'ETI', titre: "L'étiqueteuse tourne à vide",
    texte: "L'étiqueteuse est prête mais aucune bouteille n'arrive : l'opératrice regarde le remplissage, bras croisés, pendant 12 minutes.", muda: 'Attente' },
  { id: 'O4', poste: 'PAS', titre: 'Double contrôle de la température',
    texte: "La température de pasteurisation est relevée sur l'enregistreur, puis recopiée à la main sur une fiche papier, puis recopiée à nouveau dans un tableur le soir.", muda: 'Surprocess' },
  { id: 'O5', poste: 'REC', titre: 'Chariot élévateur qui fait le tour du bâtiment',
    texte: "Les palettes de fruits arrivent par le quai nord alors que le stock tampon est au sud : le chariot fait 180 m pour chaque palette.", muda: 'Transport' },
  { id: 'O6', poste: 'REM', titre: 'Bouteilles mal bouchées au rebut',
    texte: "Un bac de bouteilles mal bouchées est mis au rebut à chaque changement d'équipe : le réglage de la tête n° 4 dérive.", muda: 'Défauts' },
  { id: 'O7', poste: 'ETI', titre: "Étiquettes imprimées d'avance pour 3 semaines",
    texte: "Le magasin d'étiquettes imprime trois semaines d'étiquettes datées d'avance ; un changement de format en oblige à jeter une partie.", muda: 'Surproduction' },
];

// ---------- Séance 3 : SMED ----------
export const SMED_OPS = [
  { id: 'S1', label: 'Chercher les gabarits de format 0,33 L au magasin', min: 14, nature: 'EXT' },
  { id: 'S2', label: 'Attendre les pièces de format (bon de sortie)', min: 12, nature: 'EXT' },
  { id: 'S3', label: 'Préparer le chariot d\'outillage', min: 10, nature: 'EXT' },
  { id: 'S4', label: 'Vider et rincer les têtes de remplissage', min: 15, nature: 'INT' },
  { id: 'S5', label: 'Démonter les guides et l\'étoile de format 1 L', min: 12, nature: 'INT' },
  { id: 'S6', label: 'Monter les guides et l\'étoile de format 0,33 L', min: 13, nature: 'INT' },
  { id: 'S7', label: 'Régler la hauteur des 6 têtes par essais successifs', min: 16, nature: 'INT' },
  { id: 'S8', label: 'Stériliser la boucle (cycle automatique)', min: 6, nature: 'INT' },
];
// Actions d'amélioration proposées (séance 3)
export const SMED_ACTIONS = [
  { id: 'A1', label: 'Chariot de format dédié, préparé ligne en marche', gainExt: 28, cost: 1.0, good: true },
  { id: 'A2', label: 'Butées de hauteur codées couleur (réglage sans essais)', gainInt: 14, cost: 1.2, good: true },
  { id: 'A3', label: 'Fixations rapides quart de tour sur guides et étoile', gainInt: 12, cost: 1.6, good: true },
  { id: 'A4', label: 'Embauche d\'un 2e régleur pour travailler en parallèle', gainInt: 8, cost: 0, opex: 3.6, good: false },
  { id: 'A5', label: 'Supprimer le cycle de stérilisation', gainInt: 6, cost: 0, interdit: true, good: false },
];
export const TPM_ACTIONS = [
  { id: 'T1', poste: 'REM', label: 'Maintenance autonome : nettoyage-inspection des buses à chaque équipe', dD: 0.05, cost: 0.3, good: true },
  { id: 'T2', poste: 'REM', label: 'Remplacement préventif des joints de têtes (toutes les 500 h)', dD: 0.04, cost: 0.5, good: true },
  { id: 'T3', poste: 'REM', label: 'Détecteur de bourrage + réglage des guides bouteilles', dD: 0.03, cost: 0.3, good: true },
  { id: 'T4', poste: 'REM', label: 'Remise en état de la tête n° 4 et standard de réglage', dTC: 0.5, cost: 0.4, good: true },
  { id: 'T5', poste: 'REM', label: 'Synchronisation convoyeur entrée / remplisseuse', dTC: 0.45, cost: 0.3, good: true },
  { id: 'T6', poste: 'LAV', label: 'Ajouter un 3e opérateur au lavage', dD: 0, cost: 0, opex: 3.6, good: false },
  { id: 'T7', poste: 'ETI', label: 'Contrôle visuel supplémentaire en sortie d\'étiquetage', dD: 0, cost: 0, opex: 3.6, good: false },
  { id: 'T8', poste: 'EXT', label: 'Plan de graissage et de surveillance des presses', dD: 0.06, cost: 0.4, good: true },
];
export const ISHIKAWA = [
  { id: 'I1', label: 'Opérateurs du remplissage non formés au réglage des têtes', m: "Main d'œuvre" },
  { id: 'I2', label: 'Réglage de hauteur fait par essais successifs, sans standard', m: 'Méthode' },
  { id: 'I3', label: 'Joints de têtes usés, changés seulement à la casse', m: 'Matériel' },
  { id: 'I4', label: 'Préformes PET de deux fournisseurs aux cols légèrement différents', m: 'Matière' },
  { id: 'I5', label: 'Chaleur et humidité de la salle : condensation sur les capteurs', m: 'Milieu' },
  { id: 'I6', label: 'Pas de mesure automatique des micro-arrêts', m: 'Méthode' },
];
export const FIVE_M = ["Main d'œuvre", 'Méthode', 'Matériel', 'Matière', 'Milieu'];
export const LAYOUTS = [
  { id: 'L1', label: 'Statu quo : ligne droite, outillage central à 30 m', dist: 60, cost: 0 },
  { id: 'L2', label: 'Cellule en U autour du remplissage, outillage au poste', dist: 12, cost: 9.0, good: true },
  { id: 'L3', label: 'Déplacer toute la ligne dans le bâtiment B', dist: 10, cost: 38.0 },
];

// ---------- Séance 4 : IIoT et fabrication additive ----------
export const SENSORS = [
  { id: 'C1', poste: 'PAS', label: 'Sonde de température de pasteurisation + enregistrement horodaté', cost: 1.8, justif: 'HACCP et 2 destructions de cuve tampon par an', good: true },
  { id: 'C2', poste: 'REM', label: 'Compteur automatique de micro-arrêts du remplissage', cost: 1.5, justif: 'Poste goulot, TRS le plus faible (TP1)', good: true },
  { id: 'C3', poste: 'EXT', label: 'Capteurs de vibration sur les 3 presses', cost: 1.6, justif: 'Disponibilité de 81 % (TP1)', good: true },
  { id: 'C4', poste: 'ALL', label: 'Sous-comptage énergie par poste', cost: 2.4, justif: 'IPE et facteurs de charge (TP2)', good: true },
  { id: 'C5', poste: 'NEP', label: 'Débitmètre sur le nettoyage en place (NEP)', cost: 0.9, justif: 'Eau : 0,62 m³/hL, NEP = 40 % (TP2)', good: true },
  { id: 'C6', poste: 'ALL', label: 'Passerelle IIoT + plateforme de supervision', cost: 3.8, justif: 'Indispensable pour remonter les données', good: true, required: true },
  { id: 'C7', poste: 'ETI', label: "Caméra d'intelligence artificielle sur l'étiquetage", cost: 4.5, justif: 'Étiquetage déjà à 97 % de disponibilité', good: false },
  { id: 'C8', poste: 'STK', label: "Capteur d'humidité de l'entrepôt de produits finis", cost: 0.8, justif: 'Aucun problème relevé', good: false },
];
export const AM_PARTS = [
  { id: 'P1', label: 'Étoile de transfert des bouteilles 0,33 L (PA12)', structurel: false, delaiImport: 42, good: true },
  { id: 'P2', label: 'Carter de protection du convoyeur', structurel: false, delaiImport: 30, good: true },
  { id: 'P3', label: 'Arbre de vis de presse', structurel: true, delaiImport: 60, good: false },
  { id: 'P4', label: 'Roue de la pompe de transfert de jus (contact alimentaire, 3 bar)', structurel: true, delaiImport: 45, good: false },
  { id: 'P5', label: 'Support de capteur de bourrage', structurel: false, delaiImport: 21, good: true },
];

// ---------- Séance 6 : questions du CODIR ----------
export const CODIR_Q = [
  { id: 'Q1', who: 'Directeur financier', q: "Votre TRI dépasse 50 %. Pourquoi devrais-je vous croire ?",
    concepts: [['goulot', 'contrainte', 'débottlenecking'], ['sensibilité', '-20', '20 %', 'dégradé'], ['double', 'compté deux fois', 'recoup'], ['marché', 'demande', 'commercial']] },
  { id: 'Q2', who: 'Directrice industrielle', q: "Si vous améliorez le remplissage, quel poste devient le goulot ?",
    concepts: [['extraction', 'presse'], ['débit', 'lot/h', 'cadence'], ['théorie des contraintes', 'goldratt', 'goulot']] },
  { id: 'Q3', who: 'Responsable qualité', q: "En quoi votre projet améliore-t-il la sécurité alimentaire ?",
    concepts: [['haccp'], ['température', 'pasteurisation'], ['traçabilité', 'horodat', 'lot']] },
  { id: 'Q4', who: 'Directeur général', q: "Pourquoi ne pas commencer par la brique numérique, plus valorisante ?",
    concepts: [['diagnostic', 'mesurer', 'audit'], ['gadget', 'justifi'], ['flux', 'lean', 'trs']] },
  { id: 'Q5', who: 'Directeur financier', q: "Que devient votre projet si la Direction commerciale ne vend que la moitié du volume supplémentaire ?",
    concepts: [['van', 'tri'], ['positi', 'rentable', 'reste'], ['énergie', 'arrêts', 'autres gains']] },
  { id: 'Q6', who: 'Chef de maintenance', q: "Qui va entretenir vos capteurs et que se passe-t-il s'ils tombent en panne ?",
    concepts: [['étalonnage', 'maintenance'], ['gmao', 'di-mainto', 'plan'], ['charges', 'opex', 'contrat', 'coût']] },
  { id: 'Q7', who: 'Responsable énergie', q: "Pourquoi n'inscrivez-vous pas tout l'écart d'IPE au business case ?",
    concepts: [['théorique', 'installation neuve', 'référence'], ['quart', 'tiers', '30 %', 'fraction'], ['ipmvp', 'mesur', 'vérifi']] },
  { id: 'Q8', who: 'Directrice des ressources humaines', q: "Votre projet va-t-il supprimer des emplois ?",
    concepts: [['formation', 'compétence'], ['maintenance autonome', 'opérateur'], ['volume', 'croissance', 'production']] },
];

// ---------- Génération du cas de l'équipe ----------
export function makeCase(seedStr) {
  const seed = hashStr(seedStr || 'DEMO');
  const R = rng(seed);
  const vary = (x, pct) => x * (1 + (R() * 2 - 1) * pct);

  // Postes : temps de cycle et disponibilité légèrement variés ; le remplissage reste le goulot.
  const st = STATIONS.map((s) => ({ ...s }));
  for (const s of st) {
    s.tc = r1(vary(s.tc, 0.03));
    s.d = r2(Math.min(0.99, vary(s.d, 0.015)));
  }
  // garantit le goulot au remplissage
  const rem = st.find((s) => s.id === 'REM');
  const ext = st.find((s) => s.id === 'EXT');
  if (60 / ext.tc * ext.d <= 60 / rem.tc * rem.d + 0.3) { ext.d = 0.82; ext.tc = 6.7; }

  // Chronométrages : 5 mesures par poste (min/lot) autour du temps de cycle
  for (const s of st) {
    const m = [];
    for (let i = 0; i < 4; i++) m.push(r1(s.tc + (R() * 2 - 1) * 0.25));
    const sum4 = m.reduce((a, b) => a + b, 0);
    m.push(r1(s.tc * 5 - sum4)); // la moyenne des 5 vaut exactement tc (à l'arrondi près)
    s.chrono = m;
    s.tcMean = r2(m.reduce((a, b) => a + b, 0) / 5);
    // Relevé GMAO sur 3 semaines : temps requis et arrêts, dont D se déduit
    s.requisH = r1(415.5);
    s.arretsH = r1(s.requisH * (1 - s.d));
    s.dCalc = r3((s.requisH - s.arretsH) / s.requisH);
    s.debit = r2(60 / s.tcMean * s.dCalc);
  }
  const wip = WIP_BASE.map((w) => Math.max(5, Math.round(w + (R() * 2 - 1) * 3)));

  // Relevé d'une équipe au remplissage (calcul du TRS détaillé)
  const ouverture = 480;
  const arretsProg = 40 + Math.round(R() * 8);
  const pannes = 80 + Math.round(R() * 20);
  const cadNom = 2000;
  const cadReelle = Math.round(1620 + R() * 80);
  const tFonct = ouverture - arretsProg - pannes;
  const produites = Math.round(cadReelle * tFonct / 60);
  const rejets = Math.round(produites * (0.004 + R() * 0.006));
  const shift = { ouverture, arretsProg, pannes, cadNom, cadReelle, produites, rejets };
  const tRequis = ouverture - arretsProg;
  const Dsh = tFonct / tRequis, Psh = cadReelle / cadNom, Qsh = (produites - rejets) / produites;
  const trsShift = Dsh * Psh * Qsh;

  const goulot = st.reduce((a, b) => (b.debit < a.debit ? b : a));
  const sumWip = wip.reduce((a, b) => a + b, 0);
  const leadH = sumWip / goulot.debit;
  const vaMin = st.reduce((a, b) => a + b.tcMean, 0);
  const annualL = goulot.debit * CASE.lotL * CASE.hoursYear;

  // ---------- Séance 2 : énergie ----------
  const en = ENERGY.map((e) => ({ ...e, fc: r2(vary(e.fc, 0.04)) }));
  for (const e of en) {
    e.pMoy = r1(e.pInst * e.fc);
    e.kwhWeek = Math.round(e.pMoy * CASE.weekHours);
  }
  const kwhWeek = en.reduce((a, b) => a + b.kwhWeek, 0);
  const hlWeek = Math.round(goulot.debit * 2 * CASE.weekHours);
  const ipe = kwhWeek / hlWeek;
  const hlYear = goulot.debit * 2 * CASE.hoursYear;
  const surMin = Math.max(0, (ipe - CASE.ipeRef[1]) * hlYear);
  const surMax = Math.max(0, (ipe - CASE.ipeRef[0]) * hlYear);
  const fcSorted = [...en].sort((a, b) => a.fc - b.fc).map((e) => e.id);
  const eauRatio = r2(0.60 + R() * 0.05);
  const eauWeek = Math.round(eauRatio * hlWeek);
  const nepWeek = Math.round(eauWeek * 0.40);
  const tPasOut = Math.round(55 + R() * 5);
  // Actions d'économie (séance 2)
  const extE = en.find((e) => e.id === 'EXT');
  const vsdKwh = Math.round(extE.pInst * 0.10 * CASE.hoursYear);
  const actions2 = [
    { id: 'E1', label: 'Variateurs de vitesse sur les 3 presses (facteur de charge −0,10)', inv: 3.1, gain: vsdKwh * CASE.tarifENEO / 1e6, calc: `${extE.pInst} kW × 0,10 × 7 200 h = ${vsdKwh} kWh × 92 FCFA` },
    { id: 'E2', label: 'Échangeur de récupération de chaleur sur la pasteurisation (620 kWh th/semaine)', inv: 6.2, gain: 620 * 52 * CASE.tarifThermique / 1e6, calc: '620 × 52 = 32 240 kWh × 78 FCFA' },
    { id: 'E3', label: 'Recyclage du dernier rinçage NEP (eau NEP ÷ 2)', inv: 4.8, gain: (nepWeek / 2) * 52 * CASE.tarifCDE / 1e6, calc: `${nepWeek}/2 × 52 m³ × 520 FCFA` },
  ];
  for (const a of actions2) { a.ratio = a.gain / a.inv; }
  const rank2 = [...actions2].sort((a, b) => b.ratio - a.ratio).map((a) => a.id);
  // Fuites d'air comprimé détectables aux ultrasons
  const leaks = [
    { id: 'F1', where: 'Raccord de la vanne de purge du compresseur', kw: r1(0.8 + R() * 0.6) },
    { id: 'F2', where: "Flexible d'alimentation du vérin de l'étiqueteuse", kw: r1(0.5 + R() * 0.5) },
    { id: 'F3', where: 'Collecteur au-dessus du remplissage', kw: r1(1.0 + R() * 0.8) },
  ];

  // ---------- Séance 4 : fabrication additive ----------
  const amHeures = Math.round(60 + R() * 20); // h d'attente pièce par rupture
  const amRuptures = 2;
  const amHeuresAvec = 6;
  const coutHeureGoulot = Math.round(goulot.debit * CASE.lotL * CASE.margeL); // FCFA/h perdue
  const amGain = (amRuptures * (amHeures - amHeuresAvec) * coutHeureGoulot) / 1e6;
  const iotGain = (2 * 5000 * CASE.coutRevientL) / 1e6; // 2 destructions de cuve de 5 m3

  return {
    seed, seedStr, stations: st, wip, shift,
    expected: {
      s1: {
        tcMean: Object.fromEntries(st.map((s) => [s.id, s.tcMean])),
        d: Object.fromEntries(st.map((s) => [s.id, s.dCalc])),
        debit: Object.fromEntries(st.map((s) => [s.id, s.debit])),
        goulot: goulot.id,
        D: Dsh, P: Psh, Q: Qsh, trs: trsShift, trsOuv: trsShift * tRequis / ouverture,
        leadH, vaPct: vaMin / (leadH * 60) * 100, annualML: annualL / 1e6,
        mudas: Object.fromEntries(OBSERVATIONS.map((o) => [o.id, o.muda])),
      },
      s2: { en, kwhWeek, hlWeek, ipe, surMin, surMax, surFcfaMin: surMin * CASE.tarifENEO / 1e6, surFcfaMax: surMax * CASE.tarifENEO / 1e6,
        fcLow2: fcSorted.slice(0, 2), eauRatio, eauWeek, nepWeek, tPasOut, actions2, rank2, leaks },
      s4: { amHeures, amRuptures, amHeuresAvec, coutHeureGoulot, amGain, iotGain },
    },
  };
}

// ---------- Modèle de la ligne (séances 3 et 5) ----------
// state.s3 contient les choix ; renvoie la ligne future.
export function futureLine(C, choices) {
  const st = C.stations.map((s) => ({ id: s.id, nom: s.nom, tc: s.tcMean, d: s.dCalc }));
  const by = Object.fromEntries(st.map((s) => [s.id, s]));
  const ch = choices || {};
  // SMED
  const smed = smedResult(ch.smedActions || []);
  // TPM
  for (const id of ch.tpm || []) {
    const a = TPM_ACTIONS.find((x) => x.id === id); if (!a) continue;
    const s = by[a.poste]; if (!s) continue;
    if (a.dD) s.d = Math.min(0.97, s.d + a.dD);
    if (a.dTC) s.tc = Math.max(5.6, s.tc - a.dTC);
  }
  // Le temps de changement de format gagné (3 changements/semaine) rend du temps disponible au remplissage
  const gainWeekMin = 3 * (98 - smed.total);
  by.REM.d = Math.min(0.97, by.REM.d + gainWeekMin / (CASE.weekHours * 60));
  for (const s of st) s.debit = 60 / s.tc * s.d;
  const goulot = st.reduce((a, b) => (b.debit < a.debit ? b : a));
  return { st, goulot, smed, gainWeekMin };
}

export function smedResult(actions) {
  let ext = 36, int = 62, interdit = false, opex = 0, cost = 0;
  for (const id of actions) {
    const a = SMED_ACTIONS.find((x) => x.id === id); if (!a) continue;
    if (a.gainExt) ext -= a.gainExt;
    if (a.gainInt) int -= a.gainInt;
    if (a.interdit) interdit = true;
    opex += a.opex || 0; cost += a.cost || 0;
  }
  ext = Math.max(ext, 0); int = Math.max(int, 20);
  // L'externe préparé ligne en marche ne compte plus dans l'arrêt, sauf s'il reste mal préparé
  const extInStop = actions.includes('A1') ? 0 : ext;
  return { ext, int, total: int + extInStop, interdit, opex, cost };
}

// ---------- Simulation d'une année (séance 5) ----------
// Simulation mensuelle simple et explicable, avec aléas (pannes, délestages ENEO).
export function simulateYear(C, opts) {
  const { debitCap, invest = 0, gainsEnergieM = 0, gainsArretsM = 0, opexM = 0, iot = false, seedSalt = 1 } = opts;
  const R = rng(C.seed ^ (seedSalt * 2654435761));
  const months = [];
  const demandeL = C.expected.s1.annualML * 1e6 * (1 + CASE.demandeCroissance);
  let cumCash = -invest;
  for (let m = 0; m < 12; m++) {
    const h = CASE.hoursYear / 12;
    // délestages : 0 à 3 par mois en saison sèche (déc.–mars), 40 à 50 min de redémarrage pasteurisateur
    const dry = m <= 2 || m === 11;
    const cuts = Math.floor(R() * (dry ? 4 : 2));
    const cutLossH = cuts * 0.75;
    // panne majeure aléatoire au goulot
    const bigFail = R() < 0.18 ? (iot ? 4 : 10 + R() * 10) : 0;
    const prodL = Math.max(0, (h - cutLossH - bigFail)) * debitCap * CASE.lotL;
    const demM = demandeL / 12;
    const soldL = Math.min(prodL, demM);
    months.push({ m, prodL, soldL, demM, cuts, bigFail });
  }
  const baseL = C.expected.s1.annualML * 1e6;
  const soldTot = months.reduce((a, b) => a + b.soldL, 0);
  const volGainM = Math.max(0, soldTot - baseL) * CASE.margeL / 1e6;
  const flux = volGainM + gainsEnergieM + gainsArretsM - opexM;
  return { months, soldTot, prodTot: months.reduce((a, b) => a + b.prodL, 0), volGainM, flux, demandeL };
}

export function npv(I0, F, r, n = 5) {
  let v = -I0;
  for (let t = 1; t <= n; t++) v += F / Math.pow(1 + r, t);
  return v;
}
export function irr(I0, F, n = 5) {
  let lo = -0.9, hi = 5;
  if (npv(I0, F, hi, n) > 0) return hi;
  for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (npv(I0, F, mid, n) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
export function paybackActu(I0, F, r, n = 5) {
  let cum = -I0;
  for (let t = 1; t <= n; t++) {
    const f = F / Math.pow(1 + r, t);
    if (cum + f >= 0) return t - 1 + (-cum) / f;
    cum += f;
  }
  return Infinity;
}
