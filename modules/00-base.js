// ==UserScript==
// @name         Fourmizzz - Boîte à outils
// @namespace    fourmizzz-boite-a-outils
// @version      1.20.2
// @author       Darkfourmis
// @description  Tous mes outils Fourmizzz en un seul script : prévisions, arrivées, chasse, armée, tableau de bord et horloge réglable pilotés depuis le menu Outils.
// @match        *://*.fourmizzz.fr/*
// @run-at       document-end
// @noframes
// @grant        none
// ==/UserScript==

/* ════════════════════════════════════════════════════════════════════════════
   FOURMIZZZ - BOÎTE À OUTILS  (v1.20.2)
   Pour demander une correction, il suffit de citer le NOM DU MODULE ci-dessous.
   Chaque module est indépendant (variables séparées) : une panne dans l'un
   n'empêche pas les autres de fonctionner (erreur visible dans la console).

   MODULE 1 · PREVISIONS         Famine / entrepôt plein dans l'en-tête, « disponible dans… »
                                 (Construction, Laboratoire), ouvrières à 100 % du terrain
                                 (Ressources), bandeau « Compte + » décalé.
                                 Réglages : DELAI_VALIDATION, AUTO_VALIDER, DECALAGE_COMPTE_PLUS
   MODULE 2 · ARRIVEES           Lieu visé + heure d'arrivée des attaques, retour des chasses.
   MODULE 3 · BARRE-OUTILS       Barre de mise en forme (chat, messagerie) sans Compte+,
                                 bouton « Premier post » sur le forum.
   MODULE 4 · ANALYSEUR-CHASSE   Bouton « Analyser la chasse » dans la messagerie.
   MODULE ANALYSE-RC             Analyse des rapports de combat et bilan TdC (menu Alliance → Analyse).
   MODULE 5 · SUJETS-MEMBRES     Bouton épées : un sujet de forum par membre d'alliance.
   MODULE CHAINE-TDC             Création chaîne TdC : met à jour et publie le récapitulatif (menu Alliance).
   MODULE 6 · REPLACER-ARMEE     Page Armée : bouton « Replacer l'armée » (antisonde, repris d'Outiiil).
                                 Réglages : champs Terrain / Dôme à côté du bouton (défauts DEFAUT_TERRAIN, DEFAUT_DOME)
   MODULE 7 · EXPORT-ARMEE     Page Armée : bouton « Exporter armée » autonome (lieux, Armes/Bouclier, troupes, stats).
   MODULE 8 · TRACEUR            Mouvements, vacances/bannis et suivi d'alliance (menu Communauté > Traceur).
   MODULE PROFILER               Habitudes d'un joueur et texte de guerre (onglet du Traceur, bouton sur le forum).
   MODULE TABLEAU-BORD           Ponte, construction, recherche, chasse, attaques, convois (boîte « Compte + ») + horloge réglable sous le bandeau.
   MODULE 9 · PONTE              Sous le bandeau : décompte à moins de 48 h, puis « Pontes finies ».
                                 Heure de fin relevée à chaque passage sur la page de la Reine.
   MODULE 11 · MENU              Icône « Outils » dans le bandeau : activer/désactiver chaque module, version,
                                 forcer la mise à jour par le Loader.

   ANCIENS SCRIPTS à désactiver dans Tampermonkey (sinon doublons) :
   Prévisions de ressources, Arrivées & lieu des attaques, Barre d'outils chat & messagerie,
   Analyseur de chasse Fourmizzz, Sujets par membre d'alliance, Mon Traceur (API),
   Fourmizzz - Premier post, Boîte à outils - Chaîne TdC, Boîte à outils - Analyse (RC et Bilan TdC).
   ════════════════════════════════════════════════════════════════════════════ */


// Modules que l'on peut activer / désactiver depuis le menu « Outils » (le menu lui-même reste toujours actif).
const MODULES = [
    {nom: "EXPORT-TDC", icone: "📊", titre: "Export des chasses", aide: "Envoie les chasses vers ta feuille", ou: "Sujet du forum d’alliance, à côté de « Répondre »"},
    {nom: "PREVISIONS", icone: "📈", titre: "Prévisions", aide: "Famine, entrepôt plein, date de disponibilité, conseil Armes / Bouclier", ou: "Automatique : en-tête, Construction, Laboratoire, Ressources"},
    {nom: "ARRIVEES", icone: "⚔️", titre: "Arrivées", aide: "Lieu et heure d’arrivée", ou: "Automatique, à côté des attaques et chasses en cours"},
    {nom: "BARRE-OUTILS", icone: "✏️", titre: "Mise en forme des messages", aide: "Barre de mise en forme et bouton « Premier post »", ou: "Chat, messagerie et forum d’alliance"},
    {nom: "ANALYSEUR-CHASSE", icone: "🔍", titre: "Analyseur de chasse", aide: "Bilan des rapports", ou: "Messagerie, bouton « Analyser la chasse »"},
    {nom: "ANALYSE-RC", icone: "⚖️", titre: "Analyse RC et bilan TdC", aide: "Rapports de combat et bilan des terrains de chasse", ou: "Menu Alliance → Analyse"},
    {nom: "SUJETS-MEMBRES", icone: "📋", titre: "Préparation de guerre", aide: "Un sujet par membre", ou: "Forum d’alliance, bouton aux épées"},
    {nom: "CHAINE-TDC", icone: "🔗", titre: "Création chaîne TdC", aide: "Met à jour et publie le récapitulatif de la chaîne", ou: "Menu Alliance → Chaîne TdC, sujet de la chaîne ouvert"},
    {nom: "REPLACER-ARMEE", icone: "🛡️", titre: "Replacer l'armée", aide: "Antisonde en un clic", ou: "Page Armée"},
    {nom: "EXPORT-ARMEE", icone: "📤", titre: "Exporter armée", aide: "Texte à copier", ou: "Page Armée, bouton « Exporter armée »"},
    {nom: "TRACEUR", icone: "🔎", titre: "Traceur", aide: "Mouvements, vacances, bannis, alliances", ou: "Menu Communauté → Traceur"},
    {nom: "PROFILER", icone: "🕵️", titre: "Profiler", aide: "Habitudes d’un joueur et texte de guerre", ou: "Forum d’alliance, bouton « Profiler » (ou Communauté → Traceur, onglet Profiler)"},
    {nom: "TABLEAU-BORD", icone: "🗂️", titre: "Tableau de bord + horloge", aide: "Activités en cours et heure HH:MM:SS réglable", ou: "Boîte « Compte + » et sous le bandeau"},
    {nom: "PONTE", icone: "🥚", titre: "Pontes", aide: "Alerte de fin. Ponte selon une durée.", ou: "Sous le bandeau et page de la Reine"},
    {nom: "AUTO-OUVRIERES", icone: "🐜", titre: "Validation auto des ouvrières", aide: "Valide la répartition pour toi", ou: "Automatique, page Ressources"},
    {nom: "INSPECTEUR", icone: "🧰", titre: "Inspecteur de page", aide: "Copie les infos d’une page", ou: "En bas à gauche de l’écran"},
    {nom: "CHASSEURS", icone: "🎯", titre: "Chasseurs", aide: "File de chasse, stats armée, synchro/flood et multiflood", ou: "Menu Alliance → Chasseurs, Armée, Attaquer"},
];
const CLE_MODULES = "fz_boite_modules";
function lireDesactives() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(CLE_MODULES)); } catch (e) {}
    if (!d || typeof d !== "object") d = {};
    if (!("AUTO-OUVRIERES" in d)) d["AUTO-OUVRIERES"] = true; // coupée par défaut
    if (!("INSPECTEUR" in d)) d["INSPECTEUR"] = true;
    return d;
}
// Partagé entre Traceur et Profiler.
const ESPIONNAGE = {};
function ecrireDesactives(d) { try { localStorage.setItem(CLE_MODULES, JSON.stringify(d)); } catch (e) {} }

// Lance un module en isolant ses erreurs (sauf s'il a été désactivé dans le menu « Outils »).
function lancer(nom, fonction) {
    if (MODULES.some((m) => m.nom === nom) && lireDesactives()[nom]) {
        console.info("[Fourmizzz - Boîte à outils] module " + nom + " désactivé (menu Outils)");
        return;
    }
    try { fonction(); }
    catch (e) { console.error("[Fourmizzz - Boîte à outils] module " + nom + " :", e); }
}
