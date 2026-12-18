// ==UserScript==
// @name         Fourmizzz - Loader TEST - Boîte à outils
// @namespace    fourmizzz-loader-boite-outils-test
// @version      2.1.0
// @description  Charge la Boîte à outils depuis GitHub : mises à jour automatiques, sans toucher à Tampermonkey.
// @match        *://*.fourmizzz.fr/*
// @updateURL    https://raw.githubusercontent.com/Chutjetedis/Boite-a-outils/main/loader-boite-outils.user.js
// @downloadURL  https://raw.githubusercontent.com/Chutjetedis/Boite-a-outils/main/loader-boite-outils.user.js
// @run-at       document-end
// @noframes
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    /* ============ RÉGLAGES ============ */
    const URL_DEPOT = 'https://raw.githubusercontent.com/Chutjetedis/Boite-a-outils/main/';
    const BUNDLE = 'dist/boite-outils.bundle.js'; // construit par GitHub Actions
    const CLE = 'fz_loader_boite:modules';
    const VALIDITE = 2 * 60 * 1000;                // 2 min : en dessous, on réutilise le cache sans rien télécharger
    const EXPIRATION = 3 * 24 * 3600 * 1000;       // 3 jours : cache de secours si GitHub ne répond pas
    const TIMEOUT = 20000;
    /* ================================== */

    const LOG = (...a) => console.log('[Loader Boîte à outils]', ...a);

    // Petit message visible en bas de page quand quelque chose ne va pas (pas de console sur iPhone).
    function alerter(texte) {
        LOG(texte);
        try {
            const d = document.createElement('div');
            d.textContent = 'Boîte à outils : ' + texte;
            d.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:2147483647;padding:8px 12px;' +
                'background:#a32d46;color:#fff;font:13px Arial,sans-serif;border-radius:8px;text-align:center';
            document.body.appendChild(d);
            setTimeout(() => d.remove(), 10000);
        } catch (e) { /* ignoré */ }
    }
    function lireCache() {
        try {
            const c = JSON.parse(localStorage.getItem(CLE));
            return c && typeof c.source === 'string' && c.date ? c : null;
        } catch (e) { return null; }
    }
    function ecrireCache(source) {
        // Supprime l'ancien cache (fichier unique) pour libérer de la place.
        try { localStorage.removeItem('fz_loader_boite:boite-outils.js'); } catch (e) { /* ignoré */ }
        try { localStorage.setItem(CLE, JSON.stringify({ source, date: Date.now() })); } catch (e) { LOG('Cache non enregistré :', e.message); }
    }
    const age = (c) => (c ? Date.now() - c.date : Infinity);

    const version = (source) =>
        (source.match(/\/\/\s*==UserScript==([\s\S]*?)\/\/\s*==\/UserScript==/)?.[1] || '')
            .match(/^\s*\/\/\s*@version\s+(\S+)/m)?.[1] || '?';

    async function telecharger(f) {
        const controle = new AbortController();
        const timer = setTimeout(() => controle.abort(), TIMEOUT);
        try {
            const r = await fetch(URL_DEPOT + f + '?t=' + Date.now(), { cache: 'no-store', signal: controle.signal });
            if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
            const texte = await r.text();
            if (!texte.trim()) throw new Error('Fichier vide');
            return texte;
        } finally { clearTimeout(timer); }
    }

    // Télécharge le fichier unique construit par GitHub Actions.
    async function assembler() {
        const source = await telecharger(BUNDLE);
        if (!/^\s*\/\/\s*==UserScript==/m.test(source)) throw new Error('en-tête du bundle invalide');
        return { source, complet: true };
    }

    // Les modules sont exécutés ensemble : ils partagent ce qui est déclaré dans 00-base.js.
    function executer(source, origine) {
        let fn;
        try { fn = new Function('"use strict";\n' + source); }
        catch (e) { alerter('code invalide (' + e.message + ')'); return false; }
        try { fn(); }
        catch (e) { LOG('erreur à l\'exécution :', e); return true; }   // déjà lancé : on ne le relance pas
        LOG(origine, 'v' + version(source));
        return true;
    }

    async function charger() {
        const cache = lireCache();
        if (cache && age(cache) < VALIDITE) {
            if (executer(cache.source, 'cache')) return;
        }
        try {
            const { source, complet } = await assembler();
            if (executer(source, 'GitHub')) {
                if (complet) ecrireCache(source);
                return;
            }
        } catch (e) {
            alerter('téléchargement impossible (' + e.message + ')');
        }
        // Secours : dernière version connue (3 jours maximum)
        if (cache && age(cache) < EXPIRATION) executer(cache.source, 'cache de secours');
    }

    charger();
})();
