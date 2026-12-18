// Compare les données d'unités AVANT (copie de l'ancienne version) et APRÈS (référentiel).
// Usage : node tests/comparaison-unites.mjs <dossier-ancien-modules> <dossier-nouveau-modules>
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const [ancien, nouveau] = process.argv.slice(2);
const lire = (d, f) => readFileSync(`${d}/${f}`, 'utf8');
const ref = lire(nouveau, '00-referentiel-unites.js');

const cas = [
  ['04-analyseur-chasse.js', /const (?:UNITS = \[\n[\s\S]*?\]\];\n|R = ReferentielUnites;\nconst UNITS = [^\n]*\n)/, 'UNITS'],
  ['07-replacer-armee.js', /const ID_JEU = [^\n]*\n/, 'ID_JEU'],
  ['08-export-armee.js', /const NOMS_UNITES = (?:\[[\s\S]*?\]|ReferentielUnites[^\n]*?);\n[\s\S]*?const UNITES = \{[\s\S]*?\n    \};\n/, '({NOMS_UNITES, UNITES})'],
  ['16-chasseurs.js', /var COUT_UNITE[\s\S]*?var NOMS_UNITE = (?:\[[\s\S]*?\]|ReferentielUnites[^\n]*?);\n/, '({COUT_UNITE,VIE_UNITE,ATT_UNITE,DEF_UNITE,TEMPS_UNITE,ORDRE_POST,NOMS_UNITE})'],
  ['18-analyse-rc.js', /static UNITES = Object\.freeze\(\{[\s\S]*?\}\);\n/, null],
];
let ko = 0;
for (const [fichier, re, expr] of cas) {
  const val = (dossier) => {
    const m = lire(dossier, fichier).match(re);
    if (!m) throw new Error(`${fichier} : bloc introuvable dans ${dossier}`);
    let code = m[0];
    let sortie = expr;
    if (!expr) { code = code.replace('static UNITES =', 'const UNITES ='); sortie = 'UNITES'; }
    const ctx = vm.createContext({});
    vm.runInContext(ref + '\n' + code + '\n;globalThis.__r = ' + sortie + ';', ctx);
    return JSON.stringify(ctx.__r);
  };
  const a = val(ancien), n = val(nouveau);
  const ok = a === n;
  if (!ok) ko++;
  console.log((ok ? 'IDENTIQUE ' : 'DIFFÉRENT  ') + fichier);
}
// Contrôles internes du référentiel
const ctx = vm.createContext({}); vm.runInContext(ref + ';globalThis.R=ReferentielUnites;', ctx); const R = ctx.R;
const verif = (nom, cond) => { console.log((cond ? 'OK        ' : 'ÉCHEC     ') + nom); if (!cond) ko++; };
verif('14 unités partout', [R.noms, R.idsJeu, R.temps, ...Object.values(R.stats)].every((t) => t.length === 14));
verif('identifiants jeu 1 à 14 sans doublon', [...R.idsJeu].sort((a, b) => a - b).join() === '1,2,3,4,5,6,7,8,9,10,11,12,13,14');
verif('Concierge d’Élite = 14, Tank d’Élite = 13', R.idsJeu[6] === 14 && R.idsJeu[11] === 13);
verif('reconnaissance des noms et pluriels', R.noms.every((n, i) => R.indexUnite(n) === i && R.indexUnite(n.toUpperCase() + 's') === i) && R.indexUnite('Soldates') === 4 && R.indexUnite('Inconnue') === -1);
verif('données protégées contre la modification', Object.isFrozen(R) && Object.isFrozen(R.stats.VIE) && Object.isFrozen(R.noms));
process.exit(ko ? 1 : 0);
