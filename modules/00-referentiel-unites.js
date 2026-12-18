/* ══════════════════════════════════════════════════════════════════════
   RÉFÉRENTIEL DES UNITÉS — source unique des 14 unités militaires
   Chargé juste après 00-base.js. Ce fichier ne lance rien : il fournit
   seulement des données, lues par les autres modules.
   Ordre interne des unités (0 à 13), identique dans tous les modules :
   JSN, SN, NE, JS, S, C, CE, A, AE, SE, T, TE, TU, TUE.
   ══════════════════════════════════════════════════════════════════════ */
const ReferentielUnites = (function () {
  const fige = (t) => Object.freeze(t.slice());

  // Noms officiels, dans l'ordre interne.
  const noms = fige([
    'Jeune Soldate Naine', 'Soldate Naine', 'Naine d’Élite',
    'Jeune Soldate', 'Soldate', 'Concierge', 'Concierge d’Élite',
    'Artilleuse', 'Artilleuse d’Élite', 'Soldate d’Élite',
    'Tank', 'Tank d’Élite', 'Tueuse', 'Tueuse d’Élite'
  ]);

  // Numéro de l'unité dans les formulaires du jeu (uniteN), pour chaque rang interne.
  // Attention : ce n'est PAS l'ordre croissant (Concierge d'Élite = 14, Tank d'Élite = 13).
  const idsJeu = fige([1, 2, 3, 4, 5, 6, 14, 7, 8, 9, 10, 13, 11, 12]);

  const stats = Object.freeze({
    VIE:  fige([8, 10, 13, 16, 20, 30, 40, 10, 12, 27, 35, 50, 50, 55]),
    ATT:  fige([3, 5, 7, 10, 15, 1, 1, 30, 35, 24, 55, 80, 50, 55]),
    DEF:  fige([2, 4, 6, 9, 14, 25, 35, 15, 18, 23, 1, 1, 50, 55]),
    COUT: fige([16, 20, 26, 30, 36, 70, 100, 30, 34, 44, 100, 150, 80, 90])   // nourriture
  });

  // Temps de ponte de base, en secondes.
  const temps = fige([300, 450, 570, 740, 1000, 1410, 1410, 1440, 1520, 1450, 1860, 1860, 2740, 2740]);

  // Clé de comparaison : sans accents, sans majuscules, apostrophes unifiées, sans « s » final.
  const normaliser = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘]/g, "'").toLowerCase().trim().split(/\s+/).map((w) => w.replace(/s$/, '')).join(' ');
  const cles = noms.map(normaliser);

  // Rang interne d'une unité à partir de son nom (singulier ou pluriel), ou -1 si inconnue.
  const indexUnite = (nom) => cles.indexOf(normaliser(nom));

  return Object.freeze({ noms, idsJeu, stats, temps, normaliser, indexUnite });
})();
