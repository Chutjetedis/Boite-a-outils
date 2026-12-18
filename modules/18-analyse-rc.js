/* ════════════════════════════════════════════════════════════════════════════
   MODULE ANALYSE-RC — Analyse des rapports de combat et bilan TdC
   ════════════════════════════════════════════════════════════════════════════ */
lancer('ANALYSE-RC', function () {
'use strict';
const NOM_SCRIPT = 'Boîte à outils - Analyse (RC et Bilan TdC)';
const VERSION_SCRIPT = '1.19.0';
function lancer(nom, fonction) {
    try { fonction(); }
    catch (e) { console.error('[' + NOM_SCRIPT + '] ' + nom + ' :', e); }
}
class Configuration {
    static estActif() { return true; }
    static lancer(nom, module) { lancer(nom, () => module.init()); }
}

class Commun {
    static get page() { return location.pathname.split("/").filter(Boolean).pop()?.toLowerCase() || ""; }
    static NIVEAU_MAX_DEFAUT = 55;
    static NIVEAU_MAX_CLE = 'fz_rc_niveau_max';
    static niveauMaxValide(n) { return Number.isSafeInteger(n) && n >= 10 && n <= 100; }
    static lireNiveauMax() {
        try {
            const valeur = localStorage.getItem(this.NIVEAU_MAX_CLE);
            if (valeur !== null && this.niveauMaxValide(Number(valeur))) return Number(valeur);
        } catch (e) { /* stockage indisponible */ }
        return this.NIVEAU_MAX_DEFAUT;
    }
    static NIVEAU_MAX = this.lireNiveauMax();
    static NOMS = Object.freeze(['Jeune Soldate Naine', 'Soldate Naine', 'Naine d’Élite', 'Jeune Soldate', 'Soldate', 'Concierge', 'Concierge d’Élite', 'Artilleuse', 'Artilleuse d’Élite', 'Soldate d’Élite', 'Tank', 'Tank d’Élite', 'Tueuse', 'Tueuse d’Élite']);
    static NOMS_PLURIELS = Object.freeze(['Jeunes Soldates Naines', 'Soldates Naines', 'Naines d’Élites', 'Jeunes Soldates', 'Soldates', 'Concierges', 'Concierges d’Élites', 'Artilleuses', 'Artilleuses d’Élites', 'Soldates d’Élites', 'Tanks', 'Tanks d’Élites', 'Tueuses', 'Tueuses d’Élites']);
    static ALIAS = Object.freeze([
        ['jeune soldate naine', 'jeunes soldates naines', 'jsn'], ['soldate naine', 'soldates naines', 'sn'], ["naine d'elite", "naines d'elite", 'ne'],
        ['jeune soldate', 'jeunes soldates', 'js'], ['soldate', 'soldates', 's'], ['concierge', 'concierges', 'c'],
        ["concierge d'elite", "concierges d'elite", 'ce'], ['artilleuse', 'artilleuses', 'a'], ["artilleuse d'elite", "artilleuses d'elite", 'ae'],
        ["soldate d'elite", "soldates d'elite", 'se'], ['tank', 'tanks', 'tk'], ["tank d'elite", "tanks d'elite", 'tke'],
        ['tueuse', 'tueuses', 'tu'], ["tueuse d'elite", "tueuses d'elite", 'tue']
    ]);
    static INDEX_UNITES = new Map(this.ALIAS.flatMap((items, i) => items.map(a => [a, i])));
    static fmt(n) { return Number.isFinite(n) ? Math.round(n).toLocaleString('fr-FR') : '—'; }
    static somme(a) { return a.reduce((s, v) => s + v, 0); }
    static norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim(); }
    static echapper(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    static indexUnite(libelle) {
        const s = this.norm(libelle).replace(/\.$/, '').replace(/d'\s*elites\b/g, "d'elite");
        return this.INDEX_UNITES.get(s) ?? -1;
    }
    static armee(texte) {
        const resultat = Array(this.NOMS.length).fill(0), inconnues = [];
        for (const morceau of texte.replace(/\.$/, '').split(/\s*,\s*/)) {
            const m = morceau.trim().match(/^([\d\s\u00a0\u202f]+)\s+(.+)$/);
            if (!m) { if (morceau.trim()) inconnues.push(morceau.trim()); continue; }
            const i = this.indexUnite(m[2]);
            if (i < 0) inconnues.push(morceau.trim()); else resultat[i] += this.nombre(m[1]);
        }
        return { unites: resultat, inconnues };
    }
    static retirerPerte(unites, pertes) {
        const a = unites.slice();
        let reste = pertes;
        for (let i = 0; i < a.length && reste > 0; i++) {
            const n = Math.min(a[i], reste);
            a[i] -= n; reste -= n;
        }
        return { unites: a, excedent: reste };
    }
    static nettoyer(texte) {
        let s = String(texte || '');
        if (/<(?:br|div|p|td|tr|table|span|a)\b/i.test(s)) {
            const doc = new DOMParser().parseFromString(s, 'text/html');
            doc.querySelectorAll('br').forEach((e) => e.replaceWith('\n'));
            doc.querySelectorAll('tr,p,div').forEach((e) => e.append('\n'));
            s = doc.body.textContent || '';
        }
        return s.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, '$1').replace(/\*\*/g, '').replace(/<br\s*\/?\s*>/gi, '\n').replace(/\r/g, '\n').replace(/[\u00a0\u202f]/g, ' ');
    }
    static lireDate(texte) {
        const re = /(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})[^\d]{0,12}?(\d{1,2})\s*[h:]\s*(\d{2})/g;
        let m, dernier = null;
        while ((m = re.exec(String(texte || '')))) dernier = m;
        if (!dernier) return null;
        const annee = Number(dernier[3]) < 100 ? 2000 + Number(dernier[3]) : Number(dernier[3]);
        const [jour, mois, heure, minute] = [dernier[1], dernier[2], dernier[4], dernier[5]].map(Number);
        const ms = Date.UTC(annee, mois - 1, jour, heure, minute);
        const d = new Date(ms);
        if (d.getUTCFullYear() !== annee || d.getUTCMonth() !== mois - 1 || d.getUTCDate() !== jour || d.getUTCHours() !== heure || d.getUTCMinutes() !== minute) return null;
        return { ms, texte: `${String(jour).padStart(2, '0')}/${String(mois).padStart(2, '0')}/${annee} ${String(heure).padStart(2, '0')}:${String(minute).padStart(2, '0')}` };
    }
    static UNITES = Object.freeze({
        VIE: Object.freeze([8, 10, 13, 16, 20, 30, 40, 10, 12, 27, 35, 50, 50, 55]),
        ATT: Object.freeze([3, 5, 7, 10, 15, 1, 1, 30, 35, 24, 55, 80, 50, 55]),
        DEF: Object.freeze([2, 4, 6, 9, 14, 25, 35, 15, 18, 23, 1, 1, 50, 55]),
        COUT: Object.freeze([16, 20, 26, 30, 36, 70, 100, 30, 34, 44, 100, 150, 80, 90])
    });
    static nombre(texte) { return parseInt(String(texte ?? '').replace(/\D/g, ''), 10) || 0; }
    static pseudo = '';
    static alliance = '';
    static initialiser() {
        this.pseudo = document.getElementById('pseudo')?.textContent.trim() ?? '';
        this.alliance = document.getElementById('tag_alliance')?.textContent.trim() ?? '';
    }
    static get comptePlus() { return document.querySelector('#menuComptePlus a.boutonStatJoueur')?.textContent.trim() === 'Stat'; }
    static mutationConcerne(mutations, selecteur) {
        return mutations.some(m => {
            if (m.target.nodeType === 1 && m.target.closest(selecteur)) return true;
            return [...m.addedNodes, ...m.removedNodes].some(n => n.nodeType === 1 && (n.matches(selecteur) || n.querySelector(selecteur)));
        });
    }
    static attaqueAutorisee(attaquant, cible) { return cible * 2 >= attaquant && cible < attaquant * 3; }

    static sommeStat(unites, coefficients) { return unites.reduce((total, effectif, index) => total + effectif * coefficients[index], 0); }
    static appliquerNiveau(base, niveau) {
        return Number.isFinite(niveau) ? base + Math.round(base * niveau / 10) : base;
    }
    static appliquerProtection(base, bouclier, lieu = 0, niveauLieu = null) {
        let vie = this.appliquerNiveau(base, bouclier);
        if (Number.isFinite(niveauLieu)) {
            if (lieu === 1) vie += Math.round(base * ((niveauLieu + 2) / 20));
            else if (lieu === 2) vie += Math.round(base * (((niveauLieu + 2) * 3) / 20));
        }
        return vie;
    }
    static statTotale(unites, coefficients, niveau) {
        return this.appliquerNiveau(this.sommeStat(unites, coefficients), niveau);
    }
    static vieTotale(unites, bouclier, lieu = 0, niveauLieu = null) {
        return this.appliquerProtection(this.sommeStat(unites, this.UNITES.VIE), bouclier, lieu, niveauLieu);
    }
    static lieuCourt(lieu) {
        return {'fourmiliere': 'Dôme', 'loge imperiale': 'Loge', 'terrain de chasse': 'TdC'}[this.norm(lieu)] || lieu;
    }
}

class SourceDonnees {
    static get estForum() { return location.pathname === '/alliance.php' && new URLSearchParams(location.search).has('forum_menu'); }
    static get estMessagerie() { return location.pathname === '/messagerie.php'; }
    static get pageDisponible() { return this.estForum || this.estMessagerie; }
    static page() { if (this.estForum) return this.texteForum(); if (this.estMessagerie) return this.texteMessages(); return ''; }
    static texteMessages() { const rapports = [...document.querySelectorAll('#table_liste_conversations tr[id^="message_"] .contenuJoueur')].filter((element) => { const ligne = element.closest('tr[id^="message_"]'); return ligne && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'; }).map((element) => { const copie = element.cloneNode(true); copie.querySelectorAll('br').forEach((br) => br.replaceWith('\n')); let ligne = element.closest('tr[id^="message_"]'); let date = null; for (let i = 0; ligne && i < 3 && !date; i++, ligne = ligne.previousElementSibling) { const meta = ligne.cloneNode(true); meta.querySelectorAll('.contenuJoueur').forEach((n) => n.remove()); date = Commun.lireDate(meta.textContent); } return (date ? date.texte + '\n' : '') + (copie.textContent || ''); }).filter((texte) => /Troupes en attaque\s*:/i.test(texte) && /Troupes en d[eé]fense\s*:/i.test(texte)); return rapports.join('\n\n'); }
    static texteForum() { const root = document.getElementById('forum'); if (!root) return ''; const out = []; var BLOCK = /^(DIV|P|LI|UL|OL|TR|TABLE|TBODY|H[1-6]|SECTION|ARTICLE|BLOCKQUOTE|FORM|TD|TH)$/; (function walk(n) { if (n.nodeType === 3) { out.push(n.nodeValue); return; } if (n.nodeType !== 1) return; if (n.id === 'tdc-panel' || n.id === 'fz_boutonBilanTdC') return; var tag = n.tagName; if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA' || tag === 'SELECT') return; if (tag === 'BR') { out.push('\n'); return; } if (tag === 'A' && /Membre\.php\?Pseudo=/i.test(n.getAttribute('href') || '')) { out.push('\n[' + n.textContent.trim() + '](x)'); return; } var block = BLOCK.test(tag); if (block) out.push('\n'); for (var c = n.firstChild; c; c = c.nextSibling) walk(c); if (block) out.push('\n'); })(root); return out.join(''); }
    static moisIndex(texte) { const mois = Commun.norm(texte).replace(/\./g, ''); if (mois.startsWith('juin')) return 5; if (mois.startsWith('juil')) return 6; return ['jan', 'fev', 'mar', 'avr', 'mai', 'juin', 'juil', 'aou', 'sep', 'oct', 'nov', 'dec'].indexOf(mois.slice(0, 3)); }
    static dateForum(texte, now = new Date()) { const s = Commun.norm(texte); const relatif = s.match(/^(hier|aujourd'hui)\s+a\s+(\d{1,2})h(\d{2})$/); if (relatif) { const date = new Date(now); if (relatif[1] === 'hier') date.setDate(date.getDate() - 1); date.setHours(+relatif[2], +relatif[3], 0, 0); return date; } const m = s.match(/^(\d{1,2})\s+([a-z.]+)(?:\s+(\d{4}))?\s+a\s+(\d{1,2})h(\d{2})$/); if (!m) return null; const mois = this.moisIndex(m[2]); if (mois < 0 || +m[4] > 23 || +m[5] > 59) return null; let annee = m[3] ? +m[3] : now.getFullYear(); let date = new Date(annee, mois, +m[1], +m[4], +m[5]); if (!m[3] && date.getTime() > now.getTime() + 86400000) date = new Date(--annee, mois, +m[1], +m[4], +m[5]); if (date.getMonth() !== mois || date.getDate() !== +m[1]) return null; return date; }
    static blocsAuteur(lignes, auteur, date) { const blocs = []; let bloc = { auteurPost: auteur, auteur, datePost: date, date, lignes: [] }; for (let i = 0; i < lignes.length; i++) { const ligne = lignes[i].trim().replace(/^Modifier\s*/, '').trim(); if (!ligne) continue; const pseudo = ligne.replace(/^\[([^\]]+)\]\([^)]*\)$/, '$1'); const dateSuivante = this.dateForum(lignes[i + 1] || '', date || new Date()); if (/^[\p{L}\p{N}_.-]+$/u.test(pseudo) && dateSuivante) { if (bloc.lignes.length) blocs.push(bloc); bloc = { auteurPost: auteur, auteur: pseudo, datePost: date, date: dateSuivante, lignes: [] }; i++; } else { bloc.lignes.push(ligne); } } if (bloc.lignes.length) blocs.push(bloc); return blocs; }
    static contexte() { return JSON.stringify([location.href, this.page()]); }
    static postsForum(texte, now = new Date()) { const lignes = texte.replace(/\r/g, '').split('\n').map(l => l.replace(/[\u00a0\u202f]/g, ' ').trim()).filter(Boolean); const posts = []; let post = null; for (let i = 0; i < lignes.length; i++) { const m = lignes[i].match(/^\[([^\]]+)\]\([^)]*\)(.*)$/); if (m) { let reste = m[2].trim(), tag = ''; const tm = reste.match(/^\(([^)]+)\)/); if (tm) { tag = tm[1].trim(); reste = reste.slice(tm[0].length).trim(); } let j = i + 1; if (!tag && !reste && /^\([^)]+\)$/.test(lignes[j] || '')) { tag = lignes[j].slice(1, -1).trim(); j++; } const date = this.dateForum(reste || lignes[j] || '', now); if (date) { post = { author: m[1], tag, date, lines: [] }; posts.push(post); i = reste ? i : j; continue; } if (post) { const texte = (m[1] + m[2]).trim(); if (post.lines.length) post.lines[post.lines.length - 1] += ' ' + texte; else post.lines.push(texte); } } else if (post && lignes[i] !== 'Corbeille') { post.lines.push(lignes[i]); } } return posts; }
    static contenusForum(texte, now = new Date()) { const posts = this.postsForum(texte, now); return posts.flatMap(p => this.blocsAuteur(p.lines, p.author, p.date).map(b => ({ author: b.auteur, authorPost: p.author, date: b.date, datePost: p.date, tag: b.auteur === p.author ? p.tag : '', tagPost: p.tag, lines: b.lignes }))); }
    static dateCivile(date) {
        return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());
    }
    static dateDepuisPublication(publication, heure, relatif = null) {
        if (!Number.isFinite(publication) || !Number.isInteger(heure) || heure < 0 || heure >= 86400000) return null;
        const d = new Date(publication);
        let ms = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + heure;
        if (relatif !== null) ms += relatif * 86400000;
        else if (ms > publication) ms -= 86400000;
        if (ms > publication) return null;
        const date = new Date(ms);
        return {ms, texte: date.toLocaleDateString('fr-FR', {timeZone:'UTC'}) + ' ' + date.toLocaleTimeString('fr-FR', {timeZone:'UTC',hour:'2-digit',minute:'2-digit'})};
    }
}

class InterfaceGraphique {
    static init() {
        if (document.getElementById('fz-style-commun')) return;
        const style = document.createElement('style');
        style.id = 'fz-style-commun';
        style.textContent = `
            :root {
                --fz-fond: #dfc28a;
                --fz-titre: #d6a54b;
                --fz-carte: #d3ac65;
                --fz-succes: #69a849;
                --fz-echec: #d77959;
                --fz-neutre: #c9b083;
                --fz-bordure: #88602c;
                --fz-texte: #38240e;
                --fz-texte-secondaire: #725d34;
                --fz-alerte: #a32d46;
                --fz-saisie: #eddbaf;
                --fz-gradient-fond:
                    radial-gradient(ellipse at top, #ead4a0, transparent 80%),
                    linear-gradient(145deg, #dfc28a, #bc9455);
                --fz-gradient-titre:
                    linear-gradient(180deg, #f4d58b, #d6a54b 48%, #b78330);
                --fz-gradient-carte:
                    linear-gradient(150deg, #f3dba3, #d3ac65);
                --fz-gradient-bouton:
                    linear-gradient(180deg, #f5d99b, #c99b4e);
                --fz-gradient-survol:
                    linear-gradient(180deg, #ffe4ac, #dab064);
                --fz-gradient-succes:
                    linear-gradient(180deg, #a5d17c, #69a849 48%, #488333);
                --fz-gradient-echec:
                    linear-gradient(180deg, #edaa8b, #d77959 48%, #b9573d);
                --fz-gradient-neutre:
                    linear-gradient(180deg, #e5d0a6, #c9b083, #ad9366);
                --fz-ombre-relief:
                    inset 0 1px 2px #ffffff90,
                    inset 0 -1px 3px #00000015,
                    0 3px 5px #67491d50;
                --fz-ombre-panneau: 0 8px 26px #38240e80;
                --fz-ombre-creuse: inset 0 1px 3px #67491d55;
                --fz-ombre-texte: 0 1px 0 #ffffff66;
                --fz-rayon-panneau: 16px;
                --fz-rayon-carte: 10px;
                --fz-rayon-bouton: 8px;
                --fz-espacement: 8px;
                --fz-padding: 10px;
                --fz-police: Arial, sans-serif;
                --fz-taille-ajustement: 1px;
                --fz-taille-11: calc(11px + var(--fz-taille-ajustement));
                --fz-taille-12: calc(12px + var(--fz-taille-ajustement));
                --fz-taille-13: calc(13px + var(--fz-taille-ajustement));
                --fz-taille-14: calc(14px + var(--fz-taille-ajustement));
                --fz-taille-15: calc(15px + var(--fz-taille-ajustement));
                --fz-taille-16: calc(16px + var(--fz-taille-ajustement));
                --fz-taille-18: calc(18px + var(--fz-taille-ajustement));
                --fz-taille-texte: var(--fz-taille-14);
            }
            .fz-panneau,
            .fz-panneau * { box-sizing: border-box; }
            .fz-panneau[hidden],
            .fz-panneau [hidden] { display: none !important; }
            .fz-panneau { position: fixed; top: 3vh; left: 0; right: 0; margin: 0 auto; width: 92vw; max-width: 920px; height: 92vh; max-height: 92vh; z-index: 2147483646; background: var(--fz-gradient-fond); color: var(--fz-texte); border: 2px solid var(--fz-bordure); border-radius: var(--fz-rayon-panneau); box-shadow: var(--fz-ombre-panneau); display: flex; flex-direction: column; overflow: hidden; font: var(--fz-taille-texte) var(--fz-police); text-align: left; }
            .fz-entete { position: relative; display: flex; align-items: center; justify-content: center; flex-shrink: 0; padding: 10px 85px; }
            .fz-version { position: absolute; left: 10px; color: var(--fz-texte-secondaire); font-size: var(--fz-taille-11); }
            .fz-titre { background: var(--fz-gradient-titre); box-shadow: var(--fz-ombre-relief); text-shadow: var(--fz-ombre-texte); border: 1px solid var(--fz-bordure); border-radius: 30px; padding: 7px 20px; min-width: 55%; font-size: var(--fz-taille-15); font-weight: 600; text-align: center; text-transform: uppercase; }
            .fz-corps { flex: 1 1 auto; overflow: auto; min-height: 0; padding: var(--fz-padding); }
            .fz-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--fz-espacement); margin-bottom: 8px; }
            .fz-panneau button.fz-bouton { background: var(--fz-gradient-bouton); box-shadow: var(--fz-ombre-relief); text-shadow: var(--fz-ombre-texte); transition: box-shadow 0.15s, transform 0.15s; color: var(--fz-texte); border: 1px solid var(--fz-bordure); border-radius: var(--fz-rayon-bouton); padding: 7px 12px; font: 600 var(--fz-taille-13) var(--fz-police); cursor: pointer; }
            .fz-panneau button.fz-bouton:hover { background: var(--fz-gradient-survol); }
            .fz-panneau button.fz-bouton:active { box-shadow: var(--fz-ombre-creuse); transform: translateY(1px); }
            .fz-fermer { position: absolute; right: 10px; }
            .fz-cartes { display: grid; grid-template-columns: repeat( auto-fit, minmax(100px, 1fr) ); gap: var(--fz-espacement); margin-bottom: 10px; }
            .fz-carte { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 8px; background: var(--fz-gradient-carte); border: 1px solid #b89a5e; box-shadow: var(--fz-ombre-relief); text-shadow: var(--fz-ombre-texte); border-radius: var(--fz-rayon-carte); text-align: center; }
            .fz-carte strong { font-size: var(--fz-taille-16); font-weight: 600; }
            .fz-detail { margin: 7px 0; border-radius: var(--fz-rayon-carte); overflow: hidden; box-shadow: 0 2px 4px #5b431c33; }
            .fz-detail > summary { padding: 8px 12px;  background: var(--fz-gradient-carte); border-radius: var(--fz-rayon-carte); box-shadow: inset 0 1px 2px #ffffff80; text-shadow: var(--fz-ombre-texte); cursor: pointer; overflow-wrap: anywhere; }
            .fz-detail[open] { box-shadow: inset 0 0 0 1px var(--fz-bordure); }
            .fz-succes,
            .fz-detail.fz-succes > summary { background: var(--fz-gradient-succes); }
            .fz-echec,
            .fz-detail.fz-echec > summary { background: var(--fz-gradient-echec); }
            .fz-neutre,
            .fz-detail.fz-neutre > summary { background: var(--fz-gradient-neutre); }
            .fz-panneau textarea.fz-saisie { width: 100%; min-height: 150px; resize: vertical; background: var(--fz-saisie); color: var(--fz-texte); border: 1px solid var(--fz-bordure); border-radius: var(--fz-rayon-carte); padding: 10px; font: var(--fz-taille-13) Consolas, monospace; box-shadow: var(--fz-ombre-creuse); }
            .fz-panneau table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: var(--fz-taille-12); }
            .fz-panneau th,
            .fz-panneau td { border-bottom: 1px solid var(--fz-bordure); padding: 6px; text-align: right; white-space: nowrap; }
            .fz-panneau th:first-child,
            .fz-panneau td:first-child { text-align: left; }
            .fz-panneau small,
            .fz-note { color: var(--fz-texte-secondaire); }
            .fz-note { margin: 8px 0; }
            .fz-alerte { color: var(--fz-alerte); }
            .fz-interieur { padding: 10px; background: var(--fz-fond); overflow-x: auto; }
            .fz-table-scroll { overflow-x: auto; }
            #fz-secours-analyse { position: fixed; top: 10px; right: 10px; z-index: 2147483645; background: linear-gradient(180deg, #f5d99b, #c99b4e); color: #38240e; border: 1px solid #88602c; border-radius: 8px; padding: 6px 10px; font: 700 12px/1.2 Arial, sans-serif; cursor: pointer; box-shadow: 0 3px 6px rgba(0,0,0,0.35); }
            @media (max-width: 650px) { .fz-panneau { top: 2vh; width: 96vw; height: 95vh; max-height: 95vh; } .fz-entete { padding: 10px 75px; } .fz-titre { width: 100%; padding: 7px; font-size: var(--fz-taille-13); } .fz-carte { padding: 6px 3px; font-size: var(--fz-taille-12); } .fz-carte strong { font-size: var(--fz-taille-14); } }
        `;
        document.head.append(style);
    }
    static details(titre, resume, contenu, id = '', classes = '') {
        return `<details${id ? ` id="${id}"` : ''} class="fz-detail${classes ? ` ${classes}` : ''}">
            <summary><strong>${titre}</strong>${resume ? ` — ${resume}` : ''}</summary>
            <div class="fz-interieur">${contenu}</div>
        </details>`;
    }
    static tableau(colonnes, lignes, id = '', classes = '') {
        return `<div class="fz-table-scroll">
            <table${id ? ` id="${id}"` : ''}${classes ? ` class="${classes}"` : ''}>
                <thead><tr>${colonnes.map(c => `<th>${c}</th>`).join('')}</tr></thead>
                <tbody>${lignes.join('')}</tbody>
            </table>
        </div>`;
    }
    static lienRC(r) {
        if (r.volTDC) return 'Vol de TdC';
        return `<a href="#rc-combat-${r.numero}" class="rc-lien-combat" data-numero="${r.numero}">RC ${r.numero}</a>`;
    }
    static referenceCourteRC(r) {
        const esc = Commun.echapper;
        if (!r) return 'Référence indisponible';
        const nom = r.volTDC || r.numero < 0 ? `Vol de TdC chez ${esc(r.cible || '—')}` : this.lienRC(r);
        return `${nom} (${esc(r.date?.texte || 'date inconnue')}${r.dateEstimee ? ' *' : ''})`;
    }
    static referenceRC(r) {
        const esc = Commun.echapper;
        return `${this.lienRC(r)} — ${esc(r.auteur || '—')} [${esc(r.dateAuteur?.texte || '—')}]<br>${esc(r.date?.texte || '—')}${r.dateEstimee ? ' *' : ''}`;
    }
}

class Boutons {
    static elements = new Map(); static observateur = null;
    static icones = {
        fz_boutonRc: ` <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><!--!Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free Copyright 2026 Fonticons, Inc.--> <path d="M208.5 192C243.8 192 272.5 163.3 272.5 128C272.5 92.7 243.8 64 208.5 64C173.2 64 144.5 92.7 144.5 128C144.5 163.3 173.2 192 208.5 192zM192.5 544L192.5 448L224.5 448L224.5 544C224.5 561.7 238.8 576 256.5 576C274.2 576 288.5 561.7 288.5 544L288.5 351.8L309.4 385C318.8 400 338.6 404.4 353.5 395C368.4 385.6 372.9 365.8 363.5 350.9L323.6 287.6C298.8 248 255.3 224 208.5 224C161.7 224 118.2 248 93.3 287.6L53.4 351C44 366 48.5 385.7 63.4 395.1C78.3 404.5 98.1 400 107.5 385.1L128.4 351.9L128.4 544.1C128.4 561.8 142.7 576.1 160.4 576.1C178.1 576.1 192.4 561.8 192.4 544.1zM480.5 64L448.5 64C439.7 64 432.5 71.2 432.5 80C432.5 88.8 439.7 96 448.5 96L448.5 196.3C438.9 201.8 432.5 212.2 432.5 224L432.5 256C414.8 256 400.5 270.3 400.5 288L400.5 432C400.5 449.7 414.8 464 432.5 464L448.5 464L448.5 560C448.5 568.8 455.7 576 464.5 576L524 576C534.4 576 542 566.2 539.5 556.1L516.5 464L560.5 464C569.3 464 576.5 456.8 576.5 448L576.5 432C576.5 423.2 569.3 416 560.5 416L512.5 416L512.5 389.3L565.6 371.6C572.1 369.4 576.5 363.3 576.5 356.4L576.5 271.9C576.5 263.1 569.3 255.9 560.5 255.9L544.5 255.9C535.7 255.9 528.5 263.1 528.5 271.9L528.5 327.9L512.5 333.2L512.5 223.9C512.5 212.1 506.1 201.7 496.5 196.2L496.5 79.9C496.5 71.1 489.3 63.9 480.5 63.9z"/></svg> `,
        fz_boutonBilanTdC: ` <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chart-no-axes-combined preview-icon"><path d="M12 16v5"/><path d="M16 14.639V21"/><path d="M20 10.656V21"/><path d="m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15"/><path d="M4 18.463V21"/><path d="M8 14.656V21"/></svg> `,
        fz_boutonChasseurs: ` <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-target preview-icon"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg> `,
        fz_boutonHorloge: ` <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clock preview-icon"> <circle cx="12" cy="12" r="10"/> <path d="M12 6v6l4 2"/></svg> `,
    };
    static icone(id, modele) {
        const dessin = this.icones[id]; const span = document.createElement('span'); if (!dessin) return span;
        const svg = dessin.trim().startsWith('<svg') ? dessin.trim() : '<svg xmlns="http://www.w3.org/2000/svg" ' + 'viewBox="0 0 24 24" fill="black" ' + 'stroke="black" stroke-width="2" ' + 'stroke-linecap="round" stroke-linejoin="round">' + dessin + '</svg>';
        const url = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
        span.style.cssText = 'background:#fff!important;' + '-webkit-mask:url("' + url + '") center/contain no-repeat;' + 'mask:url("' + url + '") center/contain no-repeat;' + 'min-width:18px;min-height:18px;';
        span.style.setProperty('background', getComputedStyle(modele).color, 'important');
        return span;
    }
    static ajouter(id, libelle, action = null, href = '#', menu = 'menuAlliance') { this.elements.set(id, { libelle, action, href, menu }); this.initialiser(); this.rendre(); }
    static initialiser() {
        if (this.observateur) return;
        this.observateur = new MutationObserver(mutations => {
            const selecteur = [...new Set([...this.elements.values()].map(d => '#' + d.menu))].join(', ');
            if (selecteur && Commun.mutationConcerne(mutations, selecteur) && !this.complet()) this.rendre();
        });
        this.observateur.observe(document.body, { childList: true, subtree: true });
    }
    static complet() { return [...this.elements.entries()].every(([id, definition]) => { const menu = document.getElementById(definition.menu); const lien = document.getElementById(id); return menu && lien && lien.parentElement?.parentElement === menu; }); }
    static rendre() {
        document.getElementById('fz_BoutonEntree')?.remove();
        document.getElementById('fz_BoutonListe')?.remove();
        document.getElementById('fz-style-menu-outils')?.remove();
        let renduDansMenu = false;
        for (const [id, definition] of this.elements) {
            const menu = document.getElementById(definition.menu);
            if (!menu) continue;
            const modele = definition.menu === 'menuAlliance' ? menu.querySelector('a.boutonMembres, a[href="alliance.php?Membres"]') : menu.querySelector('li > a');
            if (!modele) continue;
            let lien = document.getElementById(id);
            if (!lien) {
                const li = document.createElement('li');
                lien = document.createElement('a');
                lien.id = id;
                lien.href = definition.href;
                lien.className = definition.menu === 'menuAlliance' ? 'boutonMembres' : modele.className;
                lien.appendChild(this.icone(id, modele));
                lien.appendChild(document.createTextNode(definition.libelle));
                li.appendChild(lien);
                menu.appendChild(li);
            }
            if (!lien.dataset.fzActionInstallee) {
                lien.dataset.fzActionInstallee = '1';
                lien.addEventListener('click', (event) => {
                    const action = this.elements.get(id)?.action;
                    if (action) { event.preventDefault(); action(); }
                });
            }
            renduDansMenu = true;
        }
        let secours = document.getElementById('fz-secours-analyse');
        if (!renduDansMenu && document.body) {
            const defPrincipal = this.elements.get('fz_boutonAnalyses');
            if (defPrincipal) {
                if (!secours) {
                    secours = document.createElement('button');
                    secours.type = 'button';
                    secours.id = 'fz-secours-analyse';
                    secours.textContent = defPrincipal.libelle;
                    secours.addEventListener('click', () => defPrincipal.action?.());
                    document.body.appendChild(secours);
                }
            }
        } else if (secours) {
            secours.remove();
        }
    }
}

class AffichageRC {
    static corps(details) {
        return [...details.children].find(e => e.tagName !== 'SUMMARY');
    }
    static rendre(details, rendre) {
        const corps = this.corps(details);
        if (!corps) throw new Error('Contenu du RC introuvable.');
        rendre(corps);
    }
    static resume(corps, titre, lignes) {
        const dl = document.createElement('dl');
        dl.className = 'rc-resume-bilan';
        for (const [cle, valeur] of [['Niveaux', titre], ...lignes]) {
            const dt = document.createElement('dt'); dt.textContent = cle;
            const dd = document.createElement('dd'); dd.textContent = valeur;
            dl.append(dt, dd);
        }
        corps.append(dl);
        return dl;
    }
    static ouvrir(details) { if (details) details.open = true; }
    static positionner(details) { details.scrollIntoView({block: 'start'}); }
}

class CalculArmee {
    static sommeUnites(unites) {
        return unites.reduce((acc, v) => acc + Math.ceil(v), 0);
    }
    static consommation(unites, lieu) {
        return Commun.sommeStat(unites, Commun.UNITES.COUT) * 0.05 * lieu;
    }
}

class CalculLevels {
    static facteursRiposte(r) {
        const att = r.tours?.find(t => t.camp === 'att');
        const def = r.tours?.find(t => t.camp === 'def');
        if (!att || !def || !r.d?.length || !r.d.every(n => Number.isSafeInteger(n) && n >= 0) || !Number.isSafeInteger(def.base)) return [];
        const coefficients = Commun.UNITES.DEF;
        let min = 0n, max = 0n;
        for (let i = 0; i < r.d.length; i++) {
            min += BigInt(Math.max(0, r.d[i] - 1)) * BigInt(coefficients[i]);
            max += BigInt(r.d[i]) * BigInt(coefficients[i]);
        }
        const facteurs = att.pertes >= Commun.somme(r.d) ? [1, 3, 10] : [10];
        if (def.base === 0) return max === 0n ? facteurs : [];
        const lo = BigInt(def.base - 1) * 10n, hi = BigInt(def.base) * 10n;
        return facteurs.filter(f => max * BigInt(f) > lo && min * BigInt(f) < hi);
    }
    static armesCompatibles(r, camp) {
        const tours = r.tours?.filter(t => t.camp === camp) ?? [];
        const unites = camp === 'att' ? r.a : r.d;
        const coefficients = camp === 'att' ? Commun.UNITES.ATT : Commun.UNITES.DEF;
        if (!tours.length || !unites?.length || !unites.every(n => Number.isSafeInteger(n) && n >= 0)) return null;
        const facteurs = camp === 'def' ? this.facteursRiposte(r).map(BigInt) : [10n];
        let min = 0n, max = 0n;
        for (let i = 0; i < unites.length; i++) {
            min += BigInt(Math.max(0, unites[i] - 1)) * BigInt(coefficients[i]);
            max += BigInt(unites[i]) * BigInt(coefficients[i]);
        }
        const candidats = [];
        for (let A = 0; A <= Commun.NIVEAU_MAX; A++) {
            const niveau = BigInt(A);
            const compatible = tours.every((t, i) => {
                if (!Number.isSafeInteger(t.base) || !Number.isSafeInteger(t.bonus) || t.base < 0 || t.bonus < 0) return false;
                if (t.base === 0) return t.bonus === 0 && (i > 0 || max === 0n);
                let lo = BigInt(t.base - 1) * 10n, hi = BigInt(t.base) * 10n;
                const compatible = (bas, haut) => {
                    if (haut <= bas) return false;
                    if (A === 0) return t.bonus === 0;
                    if (t.bonus === 0) return false;
                    return niveau * haut > BigInt(t.bonus - 1) * 100n && niveau * bas < BigInt(t.bonus) * 100n;
                };
                if (i > 0) return compatible(lo, hi);
                return facteurs.some(f => compatible(min * f > lo ? min * f : lo, max * f < hi ? max * f : hi));
            });
            if (compatible) candidats.push(A);
        }
        return candidats.length ? candidats : null;
    }
    static bonusCompatibles(r, camp) {
        const resultat = {bouclier: null, boucliers: [], lieu: [], observation: '', fiabilite: null};
        const attaque = r.tours?.find(t => t.camp === (camp === 'att' ? 'def' : 'att'));
        const avant = camp === 'att' ? r.a : r.d;
        if (!attaque || !avant?.some(n => n > 0) || !attaque.pertes) {
            resultat.observation = 'Aucune perte au premier tour';
            return resultat;
        }
        if (attaque.pertes >= Commun.somme(avant)) {
            resultat.observation = 'Destruction totale au premier tour';
            return resultat;
        }
        if (![attaque.base, attaque.bonus, attaque.pertes, ...avant].every(n => Number.isSafeInteger(n) && n >= 0)) return resultat;
        const apres = Commun.retirerPerte(avant, attaque.pertes).unites;
        const pivot = apres.findIndex(n => n > 0);
        if (pivot < 0) return resultat;
        const V = Commun.UNITES.VIE;
        let min = 0n, max = 0n;
        let perdue = 0;
        for (let i = 0; i <= pivot; i++) {
            const delta = avant[i] - apres[i];
            if (!avant[i]) continue;
            perdue += delta * V[i];
            min += BigInt(Math.max(0, delta - 1)) * BigInt(V[i]);
            max += BigInt(delta + (i === pivot ? 1 : 0)) * BigInt(V[i]);
        }
        resultat.fiabilite = perdue / V[pivot];
        resultat.fragile = resultat.fiabilite < 100;

        if (resultat.fragile) {
            resultat.observation = `Pertes insuffisantes (${resultat.fiabilite.toFixed(2)} / 100)`;
            return resultat;
        }
        const bas = 20n * (BigInt(Math.max(0, attaque.base - 1)) + BigInt(Math.max(0, attaque.bonus - 1)));
        const haut = 20n * (BigInt(attaque.base) + BigInt(attaque.bonus));
        const compatible = p => haut >= min * BigInt(p) && bas <= max * BigInt(p);
        const lieu = camp === 'att' || r.lieu === 'Terrain de chasse' ? 0 : r.lieu === 'Fourmilière' ? 1 : r.lieu === 'Loge impériale' ? 3 : null;
        if (lieu === null) { resultat.observation = 'Lieu non reconnu'; return resultat; }
        for (let b = 0; b <= Commun.NIVEAU_MAX; b++) {
            if (!lieu) {
                if (compatible(20 + 2 * b)) resultat.boucliers.push(b);
            } else {
                for (let niveau = 0; niveau <= Commun.NIVEAU_MAX; niveau++) {
                    if (compatible(20 + 2 * b + (niveau + 2) * lieu)) resultat.lieu.push([b, niveau]);
                }
            }
        }
        if (!lieu) {
            if (resultat.boucliers.length === 1) resultat.bouclier = resultat.boucliers[0];
            else resultat.observation = resultat.boucliers.length ? `Boucliers compatibles : ${resultat.boucliers.join(', ')}` : 'Aucun bouclier compatible';
        } else if (!resultat.lieu.length) resultat.observation = 'Aucun couple compatible';
        return resultat;
    }
    static calculer(r, camp) {
        const structure = r.tours?.length && r.tours.every((t, i) => t.camp === (i % 2 ? 'def' : 'att'));
        const protection = structure ? this.bonusCompatibles(r, camp) : {bouclier: null, boucliers: [], lieu: [], observation: 'Structure du RC indéterminée', fiabilite: null};
        const A = structure ? this.armesCompatibles(r, camp) : null;
        const BD = camp === 'def' && r.lieu === 'Fourmilière' && protection.lieu.length ? protection.lieu : null;
        const BL = camp === 'def' && r.lieu === 'Loge impériale' && protection.lieu.length ? protection.lieu : null;
        const couples = BD || BL;
        const distincts = (paires, i) => paires ? [...new Set(paires.map(p => p[i]))].sort((a, b) => a - b) : null;
        const B = couples ? distincts(couples, 0) : protection.boucliers.length ? protection.boucliers : null;
        r.defenses[camp] = protection;
        r.armes[camp] = A?.length === 1 ? A[0] : null;
        return {A, B, D: distincts(BD, 1), L: distincts(BL, 1), BD, BL};
    }
    static afficher(valeurs) {
        if (!valeurs?.length) return '?';
        if (valeurs.length === 1) return String(valeurs[0]);
        return valeurs.every((v, i) => !i || v === valeurs[i - 1] + 1) ? `${valeurs[0]}–${valeurs.at(-1)}` : valeurs.join('/');
    }
}

class Analyses {
    static panneau = null; static onglets = null; static contenu = null; static modules = new Map(); static actif = null; static dernierContexte = null;
    static init() {
        InterfaceGraphique.init();
        const style = document.createElement('style');
        style.textContent = `
            #fz-analyses-onglets { display: flex; justify-content: center; gap: var(--fz-espacement); padding: 0 var(--fz-padding) var(--fz-padding); flex-shrink: 0; }
            #fz-analyses-onglets button { flex: 1; }
            #fz-analyses-onglets button.actif { background: var(--fz-gradient-titre); box-shadow: var(--fz-ombre-creuse); }
            #fz-analyses-contenu { flex: 1 1 auto; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
            #fz-analyses-contenu > section, #fz-analyses-contenu > div { flex: 1 1 auto; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
            #fz-analyses-version { display: block; flex-shrink: 0; width: 100%; text-align: center; font-size: 10px; line-height: 12px; margin: 2px 0 4px; padding: 0; color: var(--fz-texte-secondaire); }
        `;
        document.head.append(style);
        this.panneau = document.createElement('section');
        this.panneau.id = 'fz-analyses';
        this.panneau.className = 'fz-panneau';
        this.panneau.hidden = true;
        this.panneau.innerHTML = `
            <div class="fz-entete">
                <strong class="fz-titre">Analyses</strong>
                <button type="button" id="fz-analyses-fermer" class="fz-bouton fz-fermer">Fermer</button>
            </div>
            <div id="fz-analyses-onglets"></div>
            <div id="fz-analyses-contenu"></div>
            <span id="fz-analyses-version">v${VERSION_SCRIPT}</span>
        `;
        document.body.append(this.panneau);
        this.onglets = this.panneau.querySelector('#fz-analyses-onglets');
        this.contenu = this.panneau.querySelector('#fz-analyses-contenu');
        this.panneau.querySelector('#fz-analyses-fermer').onclick = () => this.fermer();
        Boutons.icones.fz_boutonAnalyses = Boutons.icones.fz_boutonBilanTdC;
        Boutons.ajouter('fz_boutonAnalyses', 'Analyse', () => this.ouvrir());
    }
    static enregistrer(id, libelle, ouvrir, reinitialiser = null) { this.modules.set(id, { libelle, ouvrir, reinitialiser }); const bouton = document.createElement('button'); bouton.type = 'button'; bouton.className = 'fz-bouton'; bouton.dataset.module = id; bouton.textContent = libelle; bouton.onclick = () => this.selectionner(id); this.onglets.append(bouton); }
    static ouvrir() { const contexte = SourceDonnees.contexte(); if (this.dernierContexte !== contexte) { for (const module of this.modules.values()) module.reinitialiser?.(); this.dernierContexte = contexte; } this.panneau.hidden = false; const id = (this.modules.has(this.actif) ? this.actif : null) || (SourceDonnees.estForum && this.modules.has('tdc') ? 'tdc' : 'rc'); this.selectionner(id); }
    static fermer() { this.panneau.hidden = true; }
    static selectionner(id) { const module = this.modules.get(id); if (!module) return; this.actif = id; for (const element of this.contenu.children) { element.hidden = true; } for (const bouton of this.onglets.children) { const actif = bouton.dataset.module === id; bouton.classList.toggle('actif', actif); bouton.setAttribute('aria-pressed', actif); } module.ouvrir(); }
}

class AnalyseRc {
    static init() {
        InterfaceGraphique.init(); const estMessagerie = SourceDonnees.estMessagerie; const NOMS = Commun.NOMS; const VIE = Commun.UNITES.VIE; const ATT = Commun.UNITES.ATT; const DEF = Commun.UNITES.DEF; const fmt = Commun.fmt; const somme = Commun.somme; const nombre = Commun.nombre; const echapper = Commun.echapper; const indexUnite = (libelle) => Commun.indexUnite(libelle); const armee = (texte) => Commun.armee(texte);
        const retirerPerte = Commun.retirerPerte.bind(Commun);
        const stat = Commun.sommeStat;

        const nettoyer = Commun.nettoyer.bind(Commun);
        function decouper(texte) {
            const s = nettoyer(texte)
                .replace(/(?:\bcopy\s*)?\[Afficher les options\]/gi, '')
                .replace(/\b(?:Modifier|Effacer|Non[\s-]*lu|Fourmizzz|ourmizzz)\b/gi, '')
                .replace(/(?:Fourmizzz|ourmizzz)(?=\d)/gi, '')
                .replace(/^\s*copy\s*$/gim, '')
                .replace(/\bVous ataquez\b/gi, 'Vous attaquez')
                .split('\n').map(l => l.trim()).filter(Boolean).join('\n');
            const titreRE = /(?:Vous attaquez\s+(?:la|le|l['’])\s+|[\w.-]+\s+attaque\s+(?:votre|une de vos colonies)|R[ée]bellion\s+(?:r[ée]ussie|[ée]chou[ée]e)\s+contre\s+)/i;
            const departs = [...s.matchAll(/Troupes en attaque\s*:/gi)].map(m => {
                const avant = s.slice(0, m.index);
                const ligne = avant.trimEnd().split('\n').at(-1) || '';
                const hCollee = /(?:^|\s)(?:[01]?\d|2[0-3])h[0-5]\d(?=[\p{L}_.-])/u.exec(ligne);
                const debutTitre = hCollee ? hCollee.index + hCollee[0].length : 0;
                const titre = titreRE.exec(ligne.slice(debutTitre));
                const debutLigne = avant.lastIndexOf(ligne);
                return {debut: titre ? debutLigne + debutTitre + titre.index : m.index, debutLigne: titre ? debutLigne : m.index};
            });
            const blocs = [];
            for (let i = 0; i < departs.length; i++) {
                const {debut, debutLigne} = departs[i];
                const fin = departs[i + 1]?.debutLigne ?? s.length;
                const bloc = s.slice(debut, fin);
                if (!/Troupes en d[eé]fense\s*:/i.test(bloc)) continue;
                const prefixe = s.slice(debutLigne, debut).trim();
                const precedentes = s.slice(0, debutLigne).trimEnd().split('\n');
                const precedente = precedentes.at(-1) || '';
                const entete = prefixe || precedente;
                const h = entete.match(/(\d{1,2})\s*[h:]\s*(\d{2})(?!\d)/);
                let date = Commun.lireDate(entete);
                const avant = prefixe ? precedente : precedentes.at(-2) || '';
                const suffixe = avant.match(/(\d{1,2}[/.]\d{1,2}[/.]\d{2,4})\s*$/);
                if (!date && h && suffixe) date = Commun.lireDate(`${suffixe[1]} ${h[0]}`);
                const horaire = h && (prefixe || /^(?:(?:hier|aujourd[’']hui)\s+)?(?:[\d/.]+\s*(?:à\s*)?)?\d{1,2}[h:]\d{2}$/i.test(entete) || date);
                blocs.push({texte: bloc, date, heureRC: horaire && h && +h[1] < 24 && +h[2] < 60 ? (+h[1] * 60 + +h[2]) * 60000 : null,
                    relatifRC: /\bhier\b/i.test(entete) ? -1 : /aujourd[’']hui/i.test(entete) ? 0 : null});
            }
            return blocs;
        }
        function decouperForum(texte) {
            const formatJourCourt = new Intl.DateTimeFormat('fr-FR', {day:'numeric', month:'short', year:'numeric'});
            const formatJour = new Intl.DateTimeFormat('fr-FR');
            const formatHeure = new Intl.DateTimeFormat('fr-FR', {hour:'2-digit', minute:'2-digit'});
            return SourceDonnees.contenusForum(texte).flatMap(p => {
                const d = p.date;
                const date = d ? {ms: SourceDonnees.dateCivile(d), texte: `${formatJourCourt.format(d)} à ${formatHeure.format(d).replace(':', 'h')}`} : null;
                const blocs = decouper(p.lines.join('\n'));
                const datePost = blocs.length && p.datePost ? {ms: SourceDonnees.dateCivile(p.datePost), texte: `${formatJour.format(p.datePost)} à ${formatHeure.format(p.datePost)}`} : null;
                return blocs.map(b => {
                    if (!b.date && date && Number.isSafeInteger(b.heureRC)) {
                        b.date = SourceDonnees.dateDepuisPublication(date.ms, b.heureRC, b.relatifRC);
                        if (b.date) b.provenanceDateRC = {origine: b.relatifRC != null ? 'date_relative_auteur' : 'jour_publication_selon_heure', references: [date.ms]};
                    } else if (b.date) { b.provenanceDateRC = {origine: 'date_explicite', references: []}; }
                    return {...b, auteurPost: p.authorPost, auteur: p.author, dateAuteur: date,
                        datePublicationPost: datePost ? {...datePost} : null,
                        date: b.date, dateEstimee: !b.date};
                });
            });
        }
        function analyserBloc(bloc, numero) {
            const titre = bloc.split(/\n|Troupes en attaque\s*:/i)[0].trim().replace(/\s+/g, ' ');
            const defense = /^([\w.-]+)\s+attaque\s+(?:votre|une de vos colonies)/i.test(titre);
            const attaquant = defense ? (titre.match(/^([\w.-]+)\s+attaque/i)?.[1] || 'Adversaire') : 'Vous';
            const cible = defense ? 'Vous' : (titre.match(/\b(?:de|contre)\s+([^,:.\n]+(?:\.[\w-]+)?)/i)?.[1]?.trim().replace(/^chasse\s+de\s+/i, '') || 'Adversaire');
            const lieu = /loge imp[eé]riale/i.test(titre) ? 'Loge impériale' : /fourmili[eè]re/i.test(titre) ? 'Fourmilière' : 'Terrain de chasse';
            const occupation = /arm[eé]e d.occupation est d[eé]j[aà] pr[eé]sente/i.test(titre);
            const aTxt = bloc.match(/Troupes en attaque\s*:\s*([^\n]*?)\.(?=\s|\n|$)/i)?.[1];
            const dTxt = bloc.match(/Troupes en d[eé]fense\s*:\s*([^\n]*?)\.(?=\s|\n|$)/i)?.[1];
            if (!aTxt || !dTxt) throw new Error('Composition initiale absente ou incomplète');
            const a = armee(aTxt); const d = armee(dTxt);
            if (a.inconnues.length || d.inconnues.length) throw new Error('Unités non reconnues : ' + [...a.inconnues, ...d.inconnues].join(', '));
            const tours = [];
            const lignes = bloc.split('\n').map((x) => x.trim()).filter(Boolean);
            const reDeg = /(?:Vous infligez|(?:L['’])?ennemie? inflige)\s*([\d ]+)\s*\(\s*\+\s*([\d ]+)\s*\)\s*d[eé]g[aâ]ts[^\n]*?\bet\s+(?:en\s+)?tue(?:z)?\s*([\d ]+)/i;
            for (const ligne of lignes) { const m = ligne.match(reDeg); if (!m) continue; const nous = /^Vous infligez/i.test(ligne); const camp = nous ? (defense ? 'def' : 'att') : (defense ? 'att' : 'def'); tours.push({camp, base: nombre(m[1]), bonus: nombre(m[2]), pertes: nombre(m[3])}); }
            if (!tours.length) throw new Error(/\bd[eé]g[aâ]ts\b/i.test(bloc) ? 'Dégâts mentionnés, aucun tour reconnu' : 'Tours de combat absents du texte');
            const pertesAtt = somme(tours.filter((t) => t.camp === 'def').map((t) => t.pertes));
            const pertesDef = somme(tours.filter((t) => t.camp === 'att').map((t) => t.pertes));
            const finAtt = retirerPerte(a.unites, pertesAtt);
            const finDef = retirerPerte(d.unites, pertesDef);
            const xp = [], xpBrute = [];
            const apresXP = defense ? finDef.unites.slice() : finAtt.unites.slice();
            const reXP = /-\s*([\d ]+)\s+([^\n]+?)\s+sont devenues?\s+des?\s+([^\n.]+)/gi;
            for (const m of bloc.matchAll(reXP)) { const source = indexUnite(m[2].trim()); const dest = indexUnite(m[3].trim()); const quantite = nombre(m[1]); xpBrute.push({ligne: m[0], sourceLibelle: m[2].trim(), destLibelle: m[3].trim(), source, dest, quantite}); if (source >= 0 && dest >= 0) { const applique = Math.min(quantite, apresXP[source]); apresXP[source] -= applique; apresXP[dest] += applique; xp.push({source, dest, quantite, applique}); } }
            const armes = {att: null, def: null};
            const attElimine = somme(finAtt.unites) === 0;
            const defElimine = somme(finDef.unites) === 0;
            const issue = attElimine ? (defense ? 'Défense gagnée' : 'Attaque perdue') : defElimine ? (defense ? 'Défense perdue' : 'Attaque gagnée') : 'Issue indéterminée';
            const rapport = {numero, titre, attaquant, cible, lieu, occupation, defense, a: a.unites, d: d.unites, finAtt: finAtt.unites, finDef: finDef.unites, pertesAtt, pertesDef, exces: finAtt.excedent + finDef.excedent, apresXP, xp, xpBrute, tours, armes, issue};
            rapport.defenses = {};
            rapport.niveaux = {att: CalculLevels.calculer(rapport, 'att'), def: CalculLevels.calculer(rapport, 'def')};
            return rapport;
        }
        function afficherArmesRC(r, camp) {
            const v = r.niveaux[camp].A;
            return `<b${v?.length === 1 ? ' class="rc-niveau-compatible"' : ''}>${CalculLevels.afficher(v)}</b>`;
        }
        function afficherDefense(d) { if (d.fragile) return `<span>${echapper(d.observation)}</span>`; if (d.bouclier !== null) return `Bouclier <b>${fmt(d.bouclier)}</b>`; if (d.lieu.length) return `Bouclier / niveau du lieu : <b>${d.lieu.map(c => c.join('/')).join(' · ')}</b>`; return `<span>Non déterminable — ${echapper(d.observation || 'Données insuffisantes')}</span>`; }
        function bilanUnites(r) { const lignes = []; for (let i = 0; i < NOMS.length; i++) { const avA = r.a[i], avD = r.d[i], apA = r.defense ? r.finAtt[i] : r.apresXP[i]; const apD = r.defense ? r.apresXP[i] : r.finDef[i]; if (!avA && !avD && !apA && !apD) continue; lignes.push(`<tr><td>${echapper(NOMS[i])}</td><td>${fmt(avA)}</td><td>${fmt(apA)}</td><td>${fmt(avD)}</td><td>${fmt(apD)}</td></tr>`); } return `<table><thead><tr><th>Unité</th><th>Att. avant</th><th>Att. après XP</th><th>Déf. avant</th><th>Déf. après XP</th></tr></thead><tbody>${lignes.join('')}</tbody></table>`; }
        function caracteristiquesArmee(r, defenses, camp, unites, bouclierImpose = null) {
            const armes = r.armes[camp];
            const protection = defenses[camp];
            const solutions = protection.fragile ? [] : protection.lieu;
            const solutionsCompatibles = bouclierImpose !== null ? solutions.filter(s => s[0] === bouclierImpose) : solutions;
            const solutionRetenue = solutionsCompatibles.length === 1 ? solutionsCompatibles[0] : null;
            const bouclier = protection.bouclier ?? bouclierImpose ?? solutionRetenue?.[0] ?? null;
            const niveauLieu = camp === 'def' ? solutionRetenue?.[1] ?? null : null;
            const lieu = Commun.lieuCourt(r.lieu);
            const nomLieu = camp === 'def' && ['Dôme', 'Loge'].includes(lieu) ? lieu : null;
            const attaqueBase = stat(unites, ATT);
            const vieBase = stat(unites, VIE);
            const defenseBase = stat(unites, DEF);
            const attaque = Commun.appliquerNiveau(attaqueBase, armes);
            const defense = Commun.appliquerNiveau(defenseBase, armes);
            const vie = Commun.appliquerProtection(vieBase, bouclier);
            const idLieu = nomLieu === 'Dôme' ? 1 : nomLieu === 'Loge' ? 2 : 0;
            const vieLieu = idLieu && niveauLieu !== null ? Commun.appliquerProtection(vieBase, bouclier, idLieu, niveauLieu) : null;
            return {armes, bouclier, niveauLieu, nomLieu, attaqueBase, vieBase, defenseBase, attaque, vie, vieLieu, defense};
        }
        function armeeApresCombat(r, camp) { if (camp === (r.defense ? 'def' : 'att')) return r.apresXP; return camp === 'att' ? r.finAtt : r.finDef; }
        function afficherArmeeRestante(r, defenses, camp = null) {
            if (camp === null) { if (r.issue === 'Issue indéterminée') return afficherArmeeRestante(r, defenses, 'att') + afficherArmeeRestante(r, defenses, 'def'); const victoireJoueur = /gagnée/i.test(r.issue); camp = (victoireJoueur ? !r.defense : r.defense) ? 'att' : 'def'; }
            const unites = armeeApresCombat(r, camp);
            const libelle = camp === 'att' ? 'Troupes en attaque' : 'Troupes en défense';
            const elements = unites.flatMap((quantite, i) => quantite > 0 ? [`${fmt(quantite)} ${echapper(quantite === 1 ? NOMS[i] : Commun.NOMS_PLURIELS[i])}`] : []);
            const {armes, bouclier, niveauLieu, nomLieu, attaque, vie, vieLieu, defense} = caracteristiquesArmee(r, defenses, camp, unites);
            const incertain = (valeur, niveau) => niveau === null ? `${fmt(valeur)} <small>(sans bonus non déterminé)</small>` : fmt(valeur);
            return `<div class="rc-armee-restante"> <div><b>${libelle} :</b> ${elements.length ? elements.join(', ') : 'Aucune troupe survivante'}.</div> <div><b>Armes :</b> ${Number.isFinite(armes) ? fmt(armes) : 'Non déterminable'}</div> ${Number.isFinite(bouclier) ? `<div><b>Bouclier :</b> ${fmt(bouclier)}</div>` : ''} ${nomLieu && niveauLieu !== null ? `<div><b>${nomLieu} :</b> ${fmt(niveauLieu)}</div>` : ''} <div><b>Attaque :</b> ${incertain(attaque, Number.isFinite(armes) ? armes : null)}</div> <div><b>Vie :</b> ${fmt(vie)}</div> ${nomLieu && niveauLieu !== null ? `<div><b>Vie en ${nomLieu} :</b> ${fmt(vieLieu)}</div>` : ''} <div><b>Défense :</b> ${incertain(defense, Number.isFinite(armes) ? armes : null)}</div> </div>`;
        }
        function afficherResultats(blocs, texteSource = '') {
            const rapports = [], erreurs = [];
            blocs.forEach((b, i) => {
                try {
                    const r = analyserBloc(b.texte, i + 1);
                    const auteur = b.auteur || Commun.pseudo || 'Vous';
                    if (r.defense) r.cible = auteur; else r.attaquant = auteur;
                    rapports.push({...r, date: b.date, dateEstimee: !!b.dateEstimee, dateAuteur: b.dateAuteur, datePublicationPost: b.datePublicationPost, heureRC: b.heureRC, relatifRC: b.relatifRC, provenanceDateRC: b.provenanceDateRC, auteurPost: b.auteurPost || '', auteur});
                } catch (e) { erreurs.push({numero: i + 1, auteur: b.auteur || 'Auteur inconnu', dateRC: b.date?.texte ?? null, datePost: b.dateAuteur?.texte ?? null, motif: e.message, texte: b.texte}); }
            });
            try { afficherRapports(rapports, erreurs, texteSource); } catch (e) { document.getElementById('rc-resultats').textContent = `Analyse impossible : ${e.message}`; console.error(e); afficherSaisie(true); }
        }
        function texteErreur(e) { return `RC ${e.numero} — ${e.auteur} — Réception : ${e.dateRC ?? 'inconnue'}${e.datePost ? ` (post : ${e.datePost})` : ''} : ${e.motif}`; }
        function cibleForum() { return document.querySelector('#forum > h2')?.textContent.trim().split(/\s+/)[0] || ''; }
        function attribuerPertes(r, cible) {
            const att = Commun.norm(r.attaquant) === Commun.norm(cible);
            const def = Commun.norm(r.cible) === Commun.norm(cible);
            if (!att && !def) return {retenu: false, allies: 0, cible: 0};
            if (r.occupation && def) return {retenu: true, allies: r.pertesAtt + (r.occupationCamp === 'allie' ? r.pertesDef : 0), cible: 0};
            if (r.occupation && att) return {retenu: true, allies: r.occupationCamp === 'allie' ? r.pertesDef : 0, cible: r.pertesAtt};
            return {retenu: true, allies: att ? r.pertesDef : r.pertesAtt, cible: att ? r.pertesAtt : r.pertesDef};
        }
        function bilanCible(rapports, cible) {
            const donnees = [];
            for (const r of rapports) {
                const camp = Commun.norm(r.attaquant) === Commun.norm(cible) ? 'att' : Commun.norm(r.cible) === Commun.norm(cible) ? 'def' : null;
                if (!camp || (camp === 'def' && r.occupation)) continue;
                donnees.push({r, camp, niveaux: r.niveaux[camp]});
            }
            donnees.sort((a, b) => (b.r.date?.ms ?? 0) - (a.r.date?.ms ?? 0) || b.r.numero - a.r.numero);
            return {donnees, rapports};
        }
        function syntheseLevels(b) {
            const dernier = b.donnees.find(d => !d.r.dateEstimee && Number.isFinite(d.r.date?.ms));
            if (!dernier) return 'A? B? D? L?';
            return ['A', 'B', 'D', 'L'].map(type => {
                const v = dernier.niveaux[type];
                const texte = type + CalculLevels.afficher(v);
                return v?.length === 1 ? `<span class="rc-niveau-compatible">${texte}</span>` : texte;
            }).join(' ');
        }
        function afficherBilanLevels(b, corps) {
            const dernier = b.donnees.find(d => !d.r.dateEstimee && Number.isFinite(d.r.date?.ms));
            const resume = AffichageRC.resume(corps, '', [
                ['Qualification', 'Calcul direct, sans rapprochement entre RC'],
                ['Dernier RC daté', dernier ? dernier.r.date.texte : 'Aucun RC daté'],
                ['RC retenus', String(b.donnees.length)]
            ]);
            resume.querySelector('dd').innerHTML = syntheseLevels(b);
            const couples = p => p?.length ? p.map(c => c.join('/')).join(' · ') : '—';
            const cellules = n => ['A', 'B', 'D', 'L'].map(type => `<td${n[type]?.length === 1 ? ' class="rc-niveau-compatible"' : ''}>${CalculLevels.afficher(n[type])}</td>`).join('');
            const lignes = b.donnees.map(({r, camp, niveaux: n}) => `<tr><td>${InterfaceGraphique.referenceCourteRC(r)}</td><td>${echapper(r.date?.texte || 'Inconnue')}</td><td>${camp === 'att' ? 'Attaque' : echapper(Commun.lieuCourt(r.lieu))}</td>${cellules(n)}<td>${couples(n.BD)}</td><td>${couples(n.BL)}</td><td>${echapper(r.defenses[camp].observation || '—')}</td></tr>`).join('');
            corps.insertAdjacentHTML('beforeend', `<p>Chaque ligne est indépendante. Les couples compatibles ne constituent pas une détermination certaine des deux niveaux.</p><div class="rc-table-scroll"><table id="rc-table-bilan-cible"><thead><tr><th>RC</th><th>Combat</th><th>Lieu</th><th>A</th><th>B</th><th>D</th><th>L</th><th>B/D</th><th>B/L</th><th>Observation</th></tr></thead><tbody>${lignes}</tbody></table></div>`);
        }
        function detecterDoublons(rapports) {
            const groupes = new Map();
            for (const r of rapports) {
                r.doublons = [];
                if (!Number.isFinite(r.date?.ms) || r.dateEstimee) continue;
                const cle = JSON.stringify([ Commun.norm(r.attaquant), Commun.norm(r.cible), Commun.norm(r.lieu), r.date.ms, r.occupation, r.a, r.d, r.tours.map(t => [t.camp, t.base, t.bonus, t.pertes]) ]);
                if (!groupes.has(cle)) groupes.set(cle, []);
                groupes.get(cle).push(r);
            }
            for (const groupe of groupes.values()) { if (groupe.length < 2) continue; for (const r of groupe) r.doublons = groupe.filter(a => a !== r).map(a => a.numero); }
        }
        function afficherRapports(rapports, erreurs = [], texteSource = '') {
            const destination = document.getElementById('rc-resultats');
            delete destination.dataset.attente;
            if (!rapports.length) { destination.innerHTML = `<p class="rc-alerte">Aucun combat exploitable. ${echapper(erreurs.map(texteErreur).join(' ; ') || 'Ouvrez un message contenant un rapport complet ou collez son texte.')}</p>`; afficherSaisie(true); return; }
            detecterDoublons(rapports);
            const cible = cibleForum();
            const pertes = cible ? rapports.map(r => attribuerPertes(r, cible)) : [];
            const retenus = cible ? rapports.filter((_, i) => pertes[i].retenu) : rapports;
            const total = champ => somme(rapports.map(r => r[champ]));
            const pertesAllies = somme(pertes.map(p => p.allies));
            const pertesCible = somme(pertes.map(p => p.cible));
            const html = [`<div class="fz-cartes rc-bilan">
                <div class="fz-carte"><span>Combats</span><strong>${retenus.length} / ${rapports.length}</strong></div>
                <div class="fz-carte"><span>${cible ? 'Pertes alliées' : 'Pertes attaquants'}</span><strong>${fmt(cible ? pertesAllies : total('pertesAtt'))}</strong></div>
                <div class="fz-carte"><span>${cible ? 'Pertes cible' : 'Pertes défenseurs'}</span><strong>${fmt(cible ? pertesCible : total('pertesDef'))}</strong></div>
            </div>`];
            const nbDoublons = rapports.filter(r => r.doublons.length).length;
            html.push(`<div class="rc-actions-bilan">
                <span id="rc-alerte-doublons" class="rc-alerte">${nbDoublons ? `${nbDoublons} RC identiques à examiner.` : ''}</span>
                <div class="rc-actions-boutons"><button type="button" class="fz-bouton" id="rc-copier-bilan">Copier le bilan</button><button type="button" class="fz-bouton" id="rc-aide" aria-label="Aide sur les sigles et les niveaux">? Aide</button></div>
            </div>`);
            const b = cible ? bilanCible(retenus, cible) : null;
            if (b) {
                html.push(`<div class="rc-synthese-cible">
                    <div><strong>${echapper(cible)}</strong> ${syntheseLevels(b)}</div>
                </div>`);
                html.push(InterfaceGraphique.details('Bilan Levels', syntheseLevels(b), '', '', 'rc-bilan-cible'));
            }
            html.push(InterfaceGraphique.details('Rapports de combat', `${rapports.length} RC`, '', 'rc-liste-combats'));
            if (erreurs.length) html.push(InterfaceGraphique.details('RC non exploités', `${erreurs.length} RC`, `<div class="fz-alerte">${erreurs.map(e => `<div>${echapper(texteErreur(e))}</div>`).join('')}</div>`, 'rc-erreurs-extraction'));
            destination.innerHTML = html.join('');
            destination.querySelector('.rc-actions-boutons').append(boutonParametres);
            document.getElementById('rc-corps').scrollTop = 0;
            const levels = destination.querySelector('.rc-bilan-cible');
            if (levels) AffichageRC.rendre(levels, corps => afficherBilanLevels(b, corps));
            const listeRC = destination.querySelector('#rc-liste-combats');
            AffichageRC.rendre(listeRC, liste => {
                liste.innerHTML = rapports.map(r => {
                    const couleur = /gagnée/i.test(r.issue) ? 'fz-succes' : /perdue/i.test(r.issue) ? 'fz-echec' : 'fz-neutre';
                    const lieuCourt = Commun.lieuCourt(r.lieu);
                    const issueCourte = {'Attaque perdue': 'Défaite', 'Défense perdue': 'Défaite', 'Attaque gagnée': 'Victoire', 'Défense gagnée': 'Victoire'}[r.issue] || r.issue;
                    return `<details id="rc-combat-${r.numero}" class="rc-combat fz-detail ${couleur}"> <summary> <strong>${echapper(issueCourte)}</strong> : ${echapper(r.attaquant)} → ${echapper(r.cible)} (${echapper(lieuCourt)}) ${r.dateAuteur?.texte ? `<span class="rc-date-auteur">[${echapper(r.dateAuteur.texte)}]</span>` : ''} </summary> <div class="rc-interieur"></div></details>`;
                }).join('');
                for (const [i, menu] of [...liste.children].entries()) {
                    const r = rapports[i];
                    AffichageRC.rendre(menu, corps => {
                        const nA = CalculArmee.sommeUnites(r.a), nD = CalculArmee.sommeUnites(r.d);
                        const defenses = r.defenses;
                        corps.innerHTML = ` <p>Auteur : ${echapper(r.auteur)}</p>
                    ${r.occupation ? `<p>Armée d’occupation : ${r.occupationCamp === 'allie' ? 'Allié' : 'Non déterminé'}</p>` : ''}
                    ${cible && !attribuerPertes(r, cible).retenu ? '<p class="rc-alerte">RC hors sujet — exclu du bilan.</p>' : ''}
                    ${r.dateEstimee ? '<p class="rc-alerte">Date ou heure de réception du RC inconnue.</p>' : ''}
                    ${r.doublons.length ? `<p class="rc-alerte rc-doublon">RC identiques à examiner : ${r.doublons.map(numero => InterfaceGraphique.lienRC({numero})).join(' · ')}</p>` : ''}
                    <div class="rc-chiffres"><div><small>Attaquants initiaux</small><b>${fmt(nA)}</b><small>Pertes : ${fmt(r.pertesAtt)} (${nA ? (r.pertesAtt * 100 / nA).toFixed(2) : 0} %)</small></div> <div><small>Défenseurs initiaux</small><b>${fmt(nD)}</b><small>Pertes : ${fmt(r.pertesDef)} (${nD ? (r.pertesDef * 100 / nD).toFixed(2) : 0} %)</small></div></div> <p>Survivants : attaquant <b>${fmt(somme(r.finAtt))}</b> · défenseur <b>${fmt(somme(r.finDef))}</b></p> <div class="rc-niveaux"> <section class="rc-niveau-camp rc-camp-att"> <h4>Niveaux de l’attaquant — ${echapper(r.attaquant)}</h4> <p>Armes : ${afficherArmesRC(r, 'att')}</p> <p>${afficherDefense(defenses.att)}</p>  </section> <section class="rc-niveau-camp rc-camp-def"> <h4>Niveaux du défenseur — ${echapper(r.cible)}</h4> <p>Armes : ${afficherArmesRC(r, 'def')}</p> <p>${afficherDefense(defenses.def)}</p> <p>Lieu : <b>${echapper(r.lieu)}</b></p>  </section> </div>  ${r.exces ? `<p class="rc-alerte">Attention : ${fmt(r.exces)} pertes dépassent les effectifs initiaux.</p>` : ''} ${bilanUnites(r)} ${r.xp.length ? `<p><b>XP :</b> ${r.xp.map((x) => `${fmt(x.quantite)} ${echapper(NOMS[x.source])} → ${echapper(NOMS[x.dest])}${x.applique !== x.quantite ? ' (quantité à vérifier)' : ''}`).join(' ; ')}</p>` : ''} ${afficherArmeeRestante(r, defenses)} <details><summary>Détail des tours (${Math.ceil(r.tours.length / 2)})</summary><table><thead><tr><th>Camp infligeant</th><th>Dégâts</th><th>Bonus</th><th>Unités tuées</th></tr></thead><tbody>${r.tours.map((t) => `<tr><td>${t.camp === 'att' ? 'Attaquant' : 'Défenseur'}</td><td>${fmt(t.base)}</td><td>${fmt(t.bonus)}</td><td>${fmt(t.pertes)}</td></tr>`).join('')}</tbody></table></details>`;
                    });
                }
            });
            destination.querySelector('#rc-aide')?.addEventListener('click', () => document.getElementById('rc-aide-dialog').showModal());
            const copierBilan = destination.querySelector('#rc-copier-bilan');
            if (copierBilan) copierBilan.onclick = async () => {
                const blocs = destination.querySelectorAll('.rc-bilan, .rc-synthese-cible, .rc-bilan-cible');
                const texte = [...blocs].map(bloc => {
                    const copie = bloc.cloneNode(true);
                    copie.querySelectorAll('details').forEach(d => d.open = true);
                    if (copie.tagName === 'DETAILS') copie.open = true;
                    copie.querySelectorAll('table').forEach(tableau => {
                        const lignes = [...tableau.rows].map(ligne => [...ligne.cells].map(cellule => cellule.textContent.trim()).join('\t'));
                        const contenu = document.createElement('pre');
                        contenu.textContent = lignes.join('\n');
                        tableau.replaceWith(contenu);
                    });
                    copie.querySelectorAll('button, .rc-statut-calcul, .rc-hors-copie').forEach(b => b.remove());
                    return copie.textContent.trim().replace(/\n[ \t]+/g, '\n');
                }).join('\n\n');
                try {
                    await navigator.clipboard.writeText(texte);
                    copierBilan.textContent = 'Bilan copié';
                } catch (e) {
                    console.error('Copie du bilan :', e);
                    copierBilan.textContent = 'Échec de la copie';
                }
            };
            destination.onclick = e => {
                const lien = e.target.closest('.rc-lien-combat');
                if (!lien) return;
                e.preventDefault();
                AffichageRC.ouvrir(listeRC, destination);
                const combat = destination.querySelector(`#rc-combat-${lien.dataset.numero}`);
                if (!combat) return;
                AffichageRC.ouvrir(combat, destination);
                AffichageRC.positionner(combat, 8, true);
            };
            afficherSaisie(false);
        }
        function afficherSaisie(visible, vider = false) { if (visible) { actualiserBoutonPage(); document.getElementById('rc-actions').append(boutonParametres); } const saisie = document.getElementById('rc-saisie'); const texte = document.getElementById('rc-texte'); const actions = document.getElementById('rc-actions-resultats'); const resultats = document.getElementById('rc-resultats'); saisie.hidden = !visible; actions.hidden = visible; if (vider) { texte.value = ''; resultats.innerHTML = ''; delete resultats.dataset.attente; } if (visible) document.getElementById('rc-corps').scrollTop = 0; }
        function actualiserBoutonPage() { const bouton = document.getElementById('rc-page'); if (bouton) bouton.hidden = !SourceDonnees.pageDisponible; }
        function ouvrir() { actualiserBoutonPage(); document.getElementById('rc-panneau').hidden = false; document.getElementById('rc-corps').focus({preventScroll: true}); }
        const style = document.createElement('style');
        style.textContent = `
            #rc-panneau .rc-resume-bilan { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 5px 10px; margin: 6px 0; }
            #rc-panneau .rc-resume-bilan dt { color: var(--fz-texte-secondaire); font-weight: bold; }
            #rc-panneau .rc-resume-bilan dd { margin: 0; overflow-wrap: anywhere; min-width: 0; }
            #rc-panneau #rc-parametres-dialog input[type="radio"] { width: auto; }
            #rc-panneau #rc-parametres-dialog fieldset { margin: 8px 0; }
            #rc-panneau #rc-parametres-dialog fieldset label { display: block; margin: 5px 0; }
            #rc-panneau .rc-actions-bilan { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 6px 0; }
            #rc-panneau .rc-actions-boutons { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
            #rc-panneau .rc-alerte { color: var(--fz-alerte); }
            #rc-panneau .rc-armee-restante { padding: var(--fz-padding); background: var(--fz-carte); border-radius: var(--fz-rayon-carte); line-height: 1.6; overflow-wrap: anywhere; }
            #rc-panneau .rc-bilan { grid-template-columns: repeat(3, minmax(0, 1fr)); }
            #rc-panneau { flex: 1 1 auto; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
            #rc-saisie, #rc-resultats { flex: 1 1 auto; }
            #rc-corps { flex: 1 1 auto; min-width: 0; min-height: 0; overflow: auto; overscroll-behavior: contain; overflow-anchor: none; scroll-behavior: auto !important; touch-action: pan-x pan-y pinch-zoom; }
            #rc-panneau details, #rc-panneau summary { position: static; float: none; clear: both; min-width: 0; }
            #rc-panneau details { display: block; }
            #rc-panneau details > summary { display: list-item; }
            #rc-panneau details:not([open]) > :not(summary) { display: none !important; }
            #rc-panneau #rc-resultats { min-width: 0; overflow-wrap: anywhere; }
            #rc-panneau .fz-detail { overflow: visible; }
            #rc-panneau .fz-interieur, #rc-panneau .fz-table-scroll { overflow: visible; min-width: 0; }
            #rc-panneau th, #rc-panneau td { white-space: normal; overflow-wrap: anywhere; }
            #rc-panneau select { max-width: 100%; }
            #rc-panneau .rc-actions-bilan { flex-wrap: wrap; }
            #rc-panneau .rc-camp-att { border-left: 4px solid var(--fz-echec); }
            #rc-panneau .rc-camp-def { border-left: 4px solid var(--fz-succes); }
            #rc-panneau .rc-chiffres { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--fz-espacement); }
            #rc-panneau .rc-chiffres > div { display: flex; flex-direction: column; gap: 4px; padding: var(--fz-padding); background: var(--fz-carte); border-radius: var(--fz-rayon-carte); }
            #rc-panneau .rc-chiffres b { font-size: var(--fz-taille-16); }
            #rc-panneau .rc-date-auteur { margin-left: 8px; font-size: 0.85em; opacity: 0.85; }
            #rc-panneau .rc-lien-combat { color: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
            #rc-panneau .rc-interieur { padding: 10px; background: var(--fz-fond); min-width: 0; }
            #rc-panneau .rc-interieur > details { margin-top: 10px; }
            #rc-panneau .rc-niveau-camp { padding: var(--fz-padding); border-radius: var(--fz-rayon-carte); background: var(--fz-carte); }
            #rc-panneau .rc-niveau-camp h4 { margin: 0 0 6px; color: var(--fz-texte); font-size: var(--fz-taille-14); }
            #rc-panneau .rc-niveau-camp p { margin: 4px 0; }
            #rc-panneau .rc-niveau-compatible { color: #176b32; font-weight: 700; }
            #rc-panneau .rc-stat-max { font-weight: 700; }
            #rc-panneau #rc-parametres { min-width: 36px; font-size: 18px; }
            #rc-panneau dialog { color: var(--fz-texte); background: var(--fz-fond); border: 1px solid var(--fz-texte-secondaire); border-radius: 8px; padding: 16px; max-width: min(520px, 85vw); max-height: 85vh; overflow: auto; }
            #rc-panneau dialog::backdrop { background: rgba(0,0,0,.55); }
            #rc-panneau dialog p { white-space: normal; margin: 6px 0; }
            #rc-panneau dialog input { width: 90px; padding: 5px; }
            #rc-panneau dialog .fz-actions { margin-top: 10px; }
            #rc-panneau .rc-niveaux { display: flex; flex-direction: column; gap: var(--fz-espacement); margin: 10px 0; }
            #rc-panneau .rc-synthese-cible { display: flex; flex-direction: column; gap: 8px; margin: 8px 0; padding: var(--fz-padding); background: var(--fz-carte); border-radius: var(--fz-rayon-carte); font-size: var(--fz-taille-14); }
            #rc-panneau #rc-actions-resultats { margin-top: 12px; margin-bottom: 0; }
            #rc-panneau #rc-copier-bilan { flex-shrink: 0; }
            @media (max-width: 800px) {
                #rc-panneau .rc-table-adaptative,
                #rc-panneau .rc-table-adaptative tbody { display: block; }
                #rc-panneau .rc-table-adaptative { position: relative; }
                #rc-panneau .rc-table-adaptative .rc-table-entete { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
                #rc-panneau .rc-table-adaptative tr:not(.rc-table-entete) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 6px; margin: 6px 0; padding: 6px; background: var(--fz-gradient-carte); border: 1px solid var(--fz-bordure); border-radius: var(--fz-rayon-carte); }
                #rc-panneau .rc-table-adaptative td { display: block; min-width: 0; text-align: left; border: 0; padding: 3px; }
                #rc-panneau .rc-table-adaptative td::before { content: attr(data-colonne); display: block; color: var(--fz-texte-secondaire); font-size: .85em; }
                #rc-panneau .rc-table-adaptative td:first-child,
                #rc-panneau .rc-table-adaptative td[data-colonne="Observation"],
                #rc-panneau .rc-table-adaptative td[data-colonne="RC décisifs"],
                #rc-panneau .rc-table-adaptative td[data-colonne="RC en accord"] { grid-column: 1 / -1; }
            }
            @media (max-width: 650px) { #rc-panneau .rc-chiffres { grid-template-columns: 1fr; } #rc-panneau .rc-bilan { grid-template-columns: repeat(auto-fit, minmax(min(100%, 130px), 1fr)); } #rc-panneau .fz-interieur, #rc-panneau .rc-interieur { padding: 6px; } }
        `;
        document.head.append(style);
        Analyses.enregistrer('rc', 'Analyse RC', ouvrir, () => afficherSaisie(true, true));
        const panneau = document.createElement('section');
        panneau.id = 'rc-panneau';
        panneau.hidden = true;
        panneau.innerHTML = ` <div id="rc-corps" class="fz-corps" tabindex="0" role="region" aria-label="Analyse RC"> <div id="rc-saisie"> <div id="rc-actions" class="fz-actions"> <button class="fz-bouton" id="rc-page">Analyser la page</button> <button type="button" class="fz-bouton" id="rc-parametres" title="Paramètres de calcul et d’affichage" aria-label="Paramètres de calcul et d’affichage">⚙</button> <button class="fz-bouton" id="rc-coller">Analyser le texte collé</button> </div> <textarea id="rc-texte" class="fz-saisie" placeholder="Collez ici un ou plusieurs rapports de combat complets…"> </textarea> ${estMessagerie ? ` <p class="fz-note"> Messagerie : ouvrez les conversations à analyser. Tous les rapports de combat visibles dans ces conversations seront récupérés, même si une conversation contient plusieurs combats. </p> ` : ''} </div> <div id="rc-resultats"></div> <div id="rc-actions-resultats" class="fz-actions" hidden> <button class="fz-bouton" id="rc-modifier"> Modifier la saisie </button> <button class="fz-bouton" id="rc-nouveau"> Nouvelle analyse </button> </div> </div> `;
        panneau.insertAdjacentHTML('beforeend', `
            <dialog id="rc-aide-dialog" aria-labelledby="rc-aide-titre">
                <h3 id="rc-aide-titre">Aide — Analyse RC</h3>
                <p><b>RC</b> : rapport de combat · <b>TdC</b> : terrain de chasse.</p>
                <p><b>A</b> : armes · <b>B</b> : bouclier · <b>D</b> : Dôme · <b>L</b> : Loge.</p>
                <p><b>XP</b> : transformations indiquées dans le rapport, sans estimation du taux.</p>
                <p><b class="rc-niveau-compatible">25 en vert</b> : niveau unique compatible à la date du RC, selon les données et le modèle ; pas nécessairement le niveau actuel.</p>
                <p><b>≥25</b> : au moins 25 · <b>≤25</b> : au plus 25 · <b>25–28</b> : intervalle · <b>25/28</b> : candidats distincts · <b>?</b> : inconnu ou estimation conditionnelle · <b>!</b> : contradiction · <b>—</b> : non déterminable ou non applicable.</p>
                <p><b>B/D, B/L</b> : couples compatibles, à lire ensemble. À bonus défensif égal, si B augmente, D ou L diminue dans les couples possibles ; cela ne signifie pas que les niveaux réels régressent.</p>
                <p><b>*</b> : date ou heure de réception du RC inconnue. Une estimation probable n’est pas une preuve certaine.</p>
                <form method="dialog" class="fz-actions"><button class="fz-bouton">Fermer</button></form>
            </dialog>
            <dialog id="rc-parametres-dialog" aria-labelledby="rc-parametres-titre">
                <h3 id="rc-parametres-titre">Paramètres de calcul et d’affichage</h3>
                <form id="rc-parametres-form">
                    <p><label for="rc-niveau-max">NIVEAU_MAX</label> <input type="number" id="rc-niveau-max" min="10" max="100" step="1" required></p>
                    <p>Valeur par défaut : ${Commun.NIVEAU_MAX_DEFAUT}. Ce paramètre détermine les domaines de recherche (armes, bouclier, Dôme, et Loge), pas un niveau établi. Une valeur élevée peut ralentir fortement l’analyse.</p>
                    <p>La modification s’applique à la prochaine analyse ; les résultats précédents seront effacés.</p>
                    <p id="rc-parametres-apercu"></p>
                    <div class="fz-actions"><button type="submit" class="fz-bouton">Enregistrer</button><button type="button" class="fz-bouton" id="rc-parametres-reset">Valeur par défaut</button><button type="button" class="fz-bouton" id="rc-parametres-annuler">Annuler</button></div>
                </form>
            </dialog>`);
        Analyses.contenu.append(panneau);
        const boutonParametres = panneau.querySelector('#rc-parametres');
        const dialogueParametres = panneau.querySelector('#rc-parametres-dialog');
        const champNiveau = panneau.querySelector('#rc-niveau-max');
        const actualiserApercu = () => {
            const n = champNiveau.valueAsNumber;
            panneau.querySelector('#rc-parametres-apercu').textContent = Commun.niveauMaxValide(n) ? `A/B/D/L max. ${n}` : 'Saisissez un entier de 10 à 100 (limites de sécurité du calcul).';
        };
        boutonParametres.onclick = () => { champNiveau.value = Commun.NIVEAU_MAX; actualiserApercu(); dialogueParametres.showModal(); };
        champNiveau.addEventListener('input', actualiserApercu);
        panneau.querySelector('#rc-parametres-reset').onclick = () => { champNiveau.value = Commun.NIVEAU_MAX_DEFAUT; actualiserApercu(); };
        panneau.querySelector('#rc-parametres-annuler').onclick = () => dialogueParametres.close();
        panneau.querySelector('#rc-parametres-form').onsubmit = e => {
            e.preventDefault();
            const n = champNiveau.valueAsNumber;
            if (!Commun.niveauMaxValide(n)) return;
            if (n !== Commun.NIVEAU_MAX) {
                Commun.NIVEAU_MAX = n;
                try { localStorage.setItem(Commun.NIVEAU_MAX_CLE, String(n)); } catch (e) { console.warn('Paramètre non persisté', e); }
                panneau.querySelector('#rc-resultats').replaceChildren();
                afficherSaisie(true);
            }
            dialogueParametres.close();
        };
        document.getElementById('rc-modifier').onclick = () => { afficherSaisie(true); };
        document.getElementById('rc-nouveau').onclick = () => { afficherSaisie(true, true); };
        document.getElementById('rc-texte').value = '';
        actualiserBoutonPage();
        document.getElementById('rc-coller').onclick = () => { const texte = document.getElementById('rc-texte').value; const blocs = decouperForum(texte); afficherResultats(blocs.length ? blocs : decouper(texte), texte); };
        document.getElementById('rc-page').onclick = () => { actualiserBoutonPage(); if (!SourceDonnees.pageDisponible) return; const texte = SourceDonnees.page(); document.getElementById('rc-texte').value = texte; afficherResultats(SourceDonnees.estForum ? decouperForum(texte) : decouper(texte), texte); };
    }
}

class BilanTdC {
    static init() {
        if (!SourceDonnees.estForum) return;
        if (!Commun.pseudo) return;
        InterfaceGraphique.init();
        const parseNum = Commun.nombre;
        function parsePosts(text, now) {
            const posts = SourceDonnees.contenusForum(text, now).map(p => ({...p, entries: [], notes: []}));
            posts.forEach(function (p) {
                var sumB = [], sumV = [], rawB = [], rawV = [];
                p.lines.forEach(function (l) {
                    var m;
                    if ((m = l.match(/Butin chez\s+([^\s:]+)\s*:\s*([\d ]+)\s*cm/i))) sumB.push({ type: 'butin', target: m[1], amount: parseNum(m[2]) });
                    else if ((m = l.match(/Vol par\s+([^\s:]+)\s*:\s*([\d ]+)\s*cm/i))) sumV.push({ type: 'vol', target: m[1], amount: parseNum(m[2]) });
                    else if ((m = l.match(/fourmis\s+ont\s+conquis\s+([\d\s\u00a0\u202f]+)\s*cm(?:²|2)?(?:.*?Ces terres appartenaient à\s+([^\s.]+))?/i))) { rawB.push({ type: 'butin', target: m[2] || '', amount: parseNum(m[1]) }); }
                    else if ((m = l.match(/(\S+)\s+vous a pris\s+([\d ]+)\s*cm/i))) rawV.push({ type: 'vol', target: m[1], amount: parseNum(m[2]) });
                });
                function pick(sum, raw, label) {
                    if (!sum.length) return raw;
                    if (!raw.length) return sum;
                    const parJoueur = entries => {
                        const resultats = new Map();
                        for (const e of entries) {
                            const cle = Commun.norm(e.target);
                            if (!cle) return null;
                            resultats.set( cle, (resultats.get(cle) || 0) + e.amount );
                        }
                        return resultats;
                    };
                    const a = parJoueur(sum);
                    const b = parJoueur(raw);
                    if ( a && b && a.size === b.size && [...a].every(([pseudo, total]) => b.get(pseudo) === total)
                    ) {
                        p.notes.push({ warn: false, text: 'Détail retenu : ' + raw.length + ' flood(s), mêmes montants par joueur.' });
                        return raw;
                    }
                    p.notes.push({ warn: true, text: 'Le détail ne correspond pas au récapitulatif pour le ' + label + '. Le récapitulatif est retenu.' });
                    return sum;
                }
                p.entries = pick(sumB, rawB, 'butin').concat(pick(sumV, rawV, 'vol'));
                if (p.entries.length && p.lines.some(function (l) { return /^Moi(\s|,|$)/.test(l) || /Participants \(messages/i.test(l); })) {
                    p.entries = [];
                    p.notes.push({ warn: false, text: 'Message privé collé dans le post : ignoré (les floods sont déjà dans leurs posts d\u2019origine).' });
                }
            });
            return posts.filter(function (p) { return p.entries.length || p.lines.length; });
        }
        function construireAuteurs(posts) { const membres = new Map(); const partage = posts.some((p) => p.tagPost); for (const p of posts) { const cle = Commun.norm(p.authorPost || p.author); if (!cle) continue; const tag = partage ? p.tagPost : Commun.alliance; if (!tag) continue; const precedent = membres.get(cle); if (precedent && precedent !== tag) membres.set(cle, null); else if (!membres.has(cle)) membres.set(cle, tag); } if (Commun.pseudo && Commun.alliance) { membres.set(Commun.norm(Commun.pseudo), Commun.alliance); } return membres; }
        function compute(posts, excluded, nous) {
            const players = {}, targets = {}, allis = {};
            const t = {butin: 0, vol: 0, net: 0, floods: 0, nButin: 0, nVol: 0, ignored: 0, used: 0, internes: 0, nInternes: 0, horsAlliance: 0};
            const allianceDe = (pseudo) => { const cle = Commun.norm(pseudo); return corrections.has(cle) ? corrections.get(cle) : auteurs.get(cle); };
            posts.forEach((p, i) => {
                if (!p.entries.length) { t.ignored++; return; }
                if (excluded.has(i)) return;
                t.used++;
                const allianceAuteur = allianceDe(p.author) || p.tag || (forumPartage ? null : nous);
                for (const e of p.entries) {
                    const allianceCible = allianceDe(e.target);
                    const gagnant = e.type === 'butin' ? allianceAuteur : allianceCible;
                    const perdant = e.type === 'butin' ? allianceCible : allianceAuteur;
                    if (gagnant === nous && perdant === nous) { t.internes += e.amount; t.nInternes++; continue; }
                    if (gagnant && perdant && gagnant !== nous && perdant !== nous) { t.horsAlliance++; continue; }
                    let eff;
                    if (gagnant === nous) eff = 'butin';
                    else if (perdant === nous) eff = 'vol';
                    else if (gagnant && gagnant !== nous) eff = 'vol';
                    else if (perdant && perdant !== nous) eff = 'butin';
                    else continue;
                    const pk = Commun.norm(p.author), tk = Commun.norm(e.target);
                    const P = players[pk] || (players[pk] = {name: p.author, tag: allianceAuteur || '', butin: 0, vol: 0, n: 0});
                    const T = targets[tk] || (targets[tk] = {name: e.target, butin: 0, vol: 0, n: 0});
                    const ak = allianceAuteur || '';
                    const A = allis[ak] || (allis[ak] = {tag: ak, butin: 0, vol: 0, n: 0});
                    [P, T, A].forEach((o) => { o[eff] += e.amount; o.n++; });
                    t[eff] += e.amount;
                    t.floods++;
                    if (eff === 'butin') t.nButin++; else t.nVol++;
                }
            });
            const list = (o) => Object.values(o).map((v) => { v.net = v.butin - v.vol; return v; }).sort((a, b) => b.net - a.net);
            t.net = t.butin - t.vol;
            return {players: list(players), targets: list(targets), alliances: list(allis), totals: t, nous};
        }
        var excluded = new Set(), posts = [], last = null;
        let auteurs = new Map(), corrections = new Map(), forumPartage = false;
        var fmt = function (n) { return n.toLocaleString('fr-FR'); };
        function signed(n) { return n === 0 ? '0' : (n > 0 ? '+' : '−') + fmt(Math.abs(n)); }
        const esc = Commun.echapper;
        var css = `
            #tdc-panel { flex: 1 1 auto; display: flex; flex-direction: column; min-height: 0; }
            #tdc-panel .tdc-body { flex: 1 1 auto; display: flex; flex-direction: column; gap: 8px; min-height: 0; overflow: auto; }
            #tdc-panel h3 { margin: 0 0 6px; font-size: var(--fz-taille-14); color: var(--fz-texte); }
            #tdc-panel .tdc-topic { text-align: center; font-weight: 700; font-size: var(--fz-taille-14); overflow-wrap: anywhere; margin-bottom: 4px; }
            #tdc-panel .tdc-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); margin-bottom: 0; }
            #tdc-panel .tdc-tile { min-width: 0; gap: 5px; }
            #tdc-panel .tdc-k { font-size: var(--fz-taille-13); font-weight: 600; }
            #tdc-panel .tdc-n { font-size: var(--fz-taille-18); font-weight: 700; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; max-width: 100%; }
            #tdc-panel .tdc-u { font-size: var(--fz-taille-12); }
            #tdc-panel .tdc-internes { text-align: center; font-size: var(--fz-taille-12); color: var(--fz-texte-secondaire); }
            #tdc-panel .tdc-scroll { overflow-x: auto; }
            #tdc-panel .tdc-exclusion { text-align: center; font-style: italic; }
            #tdc-panel .tdc-summary-copy { min-height: 28px; }
            #tdc-panel .tdc-copy-detail { float: right; padding: 3px 8px; margin-left: 10px; font-size: var(--fz-taille-12); }
            #tdc-panel table { font-variant-numeric: tabular-nums; }
            #tdc-panel th,
            #tdc-panel td { background: none; color: inherit; }
            #tdc-panel th { color: var(--fz-texte-secondaire); }
            #tdc-panel .b { color: #305e20; }
            #tdc-panel .v { color: var(--fz-alerte); }
            #tdc-panel tfoot td { font-weight: 700; border-top: 2px solid var(--fz-bordure); }
            #tdc-panel .tdc-post { display: flex; gap: var(--fz-espacement); align-items: flex-start; padding: 8px; border-bottom: 1px solid var(--fz-bordure); }
            #tdc-panel .tdc-post.off { opacity: .5; }
            #tdc-panel .tdc-note,
            #tdc-panel .tdc-muted { font-size: var(--fz-taille-12); color: var(--fz-texte-secondaire); }
            #tdc-panel .tdc-note.warn { color: var(--fz-alerte); }
            #tdc-panel .tdc-phrase { font-weight: 700; font-size: var(--fz-taille-14); text-align: center; padding: var(--fz-padding); background: var(--fz-gradient-carte); border-radius: var(--fz-rayon-carte); box-shadow: var(--fz-ombre-relief); }
            #tdc-panel .tdc-sub { font-size: var(--fz-taille-11); color: var(--fz-texte-secondaire); font-weight: 400; }
            #tdc-panel .tdc-interieur { padding: var(--fz-padding); background: var(--fz-fond); overflow-x: auto; }
            #tdc-panel .fz-detail { margin: 0; flex-shrink: 0; }
            #tdc-panel select { font: inherit; font-size: var(--fz-taille-13); margin-left: 5px; padding: 5px 8px; background: var(--fz-saisie); color: var(--fz-texte); border: 1px solid var(--fz-bordure); border-radius: var(--fz-rayon-bouton); box-shadow: var(--fz-ombre-creuse); }
            #tdc-panel input[type="checkbox"] { accent-color: var(--fz-succes); }
            #tdc-panel .tdc-actions { padding: 10px; margin: 0; flex-shrink: 0; }
            @media (max-width: 650px) { #tdc-panel .tdc-n { font-size: var(--fz-taille-13); } #tdc-panel .tdc-k, #tdc-panel .tdc-u { font-size: var(--fz-taille-11); } }
        `;
        var st = document.createElement('style');
        st.textContent = css;
        document.head.appendChild(st);
        var nous = '', groups = [], openState = {};
        var CLE_NOUS = 'fz_bilantdc_nous';
        function lireNous() { try { return localStorage.getItem(CLE_NOUS); } catch (e) { return null; } }
        function ecrireNous(v) { try { localStorage.setItem(CLE_NOUS, v); } catch (e) {} }
        function etiquette(tag) { return tag || 'Sans tag'; }
        function draw() {
            var body = document.getElementById('tdc-body');
            [].forEach.call(body.querySelectorAll('details'), function (d) { openState[d.getAttribute('data-k')] = d.open; });
            last = compute(posts, excluded, nous);
            var t = last.totals, multi = groups.length > 1;
            function table(list, label, nameFn) {
                if (!list.length) return '<p class="tdc-muted">Aucune donnée.</p>';
                var tn = 0, tf = 0;
                var rows = list.map(function (r) { tn += r.net; tf += r.n; return '<tr><td>' + nameFn(r) + '<div class="tdc-sub"><span class="b">' + signed(r.butin) + '</span> · <span class="v">' + signed(-r.vol) + '</span></div></td>' + '<td class="' + (r.net < 0 ? 'v' : 'b') + '"><strong>' + signed(r.net) + '</strong></td><td>' + r.n + '</td></tr>'; }).join('');
                return '<div class="tdc-scroll"><table><thead><tr><th>' + label + '</th><th>Net</th><th>Floods</th></tr></thead><tbody>' + rows +
                    '</tbody><tfoot><tr><td>Total</td><td class="' + (tn < 0 ? 'v' : 'b') + '">' + signed(tn) + '</td><td>' + tf + '</td></tr></tfoot></table></div>';
            }
            function det(k, titre, contenu, idCopie = '', libelleCopie = '') {
                return `
                    <details class="fz-detail" data-k="${k}"${openState[k] ? ' open' : ''}>
                        <summary${idCopie ? ' class="tdc-summary-copy"' : ''}>
                            ${titre}
                            ${idCopie ? `<button type="button" class="fz-bouton tdc-copy-detail" id="${idCopie}">${libelleCopie}</button>` : ''}
                        </summary>
                        <div class="tdc-interieur">${contenu}</div>
                    </details>
                `;
            }
            var select = multi ? '<div class="tdc-nous">Notre alliance : <select id="tdc-nous">' + groups.map(function (g) {
            return '<option value="' + esc(g) + '"' + (g === nous ? ' selected' : '') + '>' + esc(etiquette(g)) + '</option>';
            }).join('') + '</select><div class="tdc-note">Le sens des mouvements est déterminé par les alliances des joueurs identifiés.</div></div>' : '';
            const choixInconnus = (p) => {
                const dejaVus = new Set();
                return p.entries.map((e) => {
                    const cle = Commun.norm(e.target);
                    if (!cle || auteurs.has(cle) || dejaVus.has(cle)) return '';
                    dejaVus.add(cle);
                    const valeur = corrections.get(cle) || '';
                    return '<div class="tdc-note">Alliance de ' + esc(e.target) +
                        ' (non identifié parmi les auteurs) : <select class="tdc-affiliation" data-pseudo="' + esc(e.target) + '">' +
                        '<option value=""' + (!valeur ? ' selected' : '') + '>Inconnue</option>' +
                        '<option value="nous"' + (valeur === nous ? ' selected' : '') + '>Notre alliance</option>' +
                        '<option value="autre"' + (valeur === '__autre__' ? ' selected' : '') + '>Autre alliance</option>' +
                        '</select></div>';
                }).join('');
            };
            var list = posts.length ? posts.map(function (p, i) {
            var ok = p.entries.length > 0, on = ok && !excluded.has(i);
            var what = ok ? p.entries.map(function (e) {
                return '<span class="' + (e.type === 'butin' ? 'b' : 'v') + '">' + (e.type === 'butin' ? '+' : '−') + fmt(e.amount) + ' · ' + esc(e.target) + '</span>';
            }).join(' &nbsp; ') : '<span class="tdc-muted">rien de reconnu, ignoré</span>';
            var notes = p.notes.map(function (n) { return '<div class="tdc-note' + (n.warn ? ' warn' : '') + '">' + esc(n.text) + '</div>'; }).join('');
            return '<div class="tdc-post' + (on ? '' : ' off') + '"><input type="checkbox" data-i="' + i + '" id="tdc-ck' + i + '" ' + (on ? 'checked' : '') + (ok ? '' : ' disabled') + '>' +
                '<label for="tdc-ck' + i + '"><strong>' + esc(p.author) + '</strong>' + (p.tag ? ' <span class="tdc-sub">' + esc(p.tag) + '</span>' : '') + ' ' + what + notes + choixInconnus(p) + '</label></div>';
            }).join('') : '<p class="tdc-muted">Aucun post trouvé sur cette page. Ouvrez une section du forum, puis cliquez sur Actualiser.</p>';
            var autres = groups.filter(function (g) { return g !== nous; });
            var nomNous = etiquette(nous), nomAutres = autres.map(etiquette).join(', ') || 'les autres';
            var phrase = '';
            if (multi) phrase = t.net < 0 ? nomAutres + (autres.length > 1 ? ' doivent' : ' doit') + ' rendre à ' + nomNous + ' : ' + fmt(-t.net) + ' cm²'
                : (t.net > 0 ? nomNous + ' doit rendre à ' + nomAutres + ' : ' + fmt(t.net) + ' cm²' : 'Comptes à l\u2019équilibre');
            var camps = multi ? '<div><h3>Récupéré par camp</h3><div class="tdc-scroll"><table><thead><tr><th>Camp</th><th>Récupéré</th><th>Floods</th></tr></thead><tbody>' +
                '<tr><td>' + esc(nomNous) + ' <span class="tdc-sub">(nous)</span></td><td class="b"><strong>' + signed(t.butin) + '</strong></td><td>' + t.nButin + '</td></tr>' +
                '<tr><td>' + esc(nomAutres) + '</td><td class="v"><strong>' + signed(-t.vol) + '</strong></td><td>' + t.nVol + '</td></tr>' +
                '</tbody><tfoot><tr><td>Bilan</td><td class="' + (t.net < 0 ? 'v' : 'b') + '">' + signed(t.net) + '</td><td>' + t.floods + '</td></tr></tfoot></table></div></div>' : '';
            const titreTopic = document.querySelector('#forum > h2') ?.textContent.trim() || '';
            const couleurBilan = t.net < 0 ? 'v' : t.net > 0 ? 'b' : '';
            body.innerHTML = `
                <div class="tdc-topic"> Bilan du Topic : ${esc(titreTopic)} </div>
                <div class="fz-cartes tdc-tiles">
                    <div class="fz-carte tdc-tile fz-succes"> <div class="tdc-k">Terrain pris</div> <div class="tdc-n">${signed(t.butin)}</div> <div class="tdc-u"> ${t.nButin} flood${t.nButin > 1 ? 's' : ''} </div> </div>
                    <div class="fz-carte tdc-tile fz-echec"> <div class="tdc-k">Terrain perdu</div> <div class="tdc-n">${signed(-t.vol)}</div> <div class="tdc-u"> ${t.nVol} flood${t.nVol > 1 ? 's' : ''} </div> </div>
                    <div class="fz-carte tdc-tile"> <div class="tdc-k">Bilan net</div> <div class="tdc-n ${couleurBilan}"> ${signed(t.net)} </div> <div class="tdc-u"> ${t.floods} flood${t.floods > 1 ? 's' : ''} </div> </div>
                </div>
                <div class="tdc-note tdc-exclusion">
                    Attention : tous les RC d'un post contenant une conversation privée copiée sont ignorés (ligne commençant par « Moi » ou contenant « Participants (messages »).
                </div>
                ${t.nInternes > 0 ? ` <div class="tdc-internes"> Internes exclus : ${t.nInternes} (${fmt(t.internes)} cm²) </div> ` : ''}
                ` + (phrase ? '<div class="tdc-phrase">' + esc(phrase) + '</div>' : '') + select + camps +
                det(
                    'joueurs',
                    'Par auteur du post',
                    '<p class="tdc-note">Le membre qui a écrit le post (ex. Guitube).</p>' +
                    table(last.players, 'Auteur', function (r) {
                        return esc(r.name) + (multi ? ' <span class="tdc-sub">' + esc(etiquette(r.tag)) + '</span>' : '');
                    }),
                    'tdc-copy-auteurs',
                    'Copier par auteur'
                ) +
                det(
                    'cibles',
                    'Par joueur cité dans le post',
                    '<p class="tdc-note">Le joueur nommé après « Butin chez » ou « Vol par » (ex. mydolle).</p>' +
                    table(last.targets, 'Joueur cité', function (r) {
                        return esc(r.name);
                    }),
                    'tdc-copy-cibles',
                    'Copier par joueur'
                ) +
                det('posts', 'Posts lus (' + t.used + ', ' + t.ignored + ' ignoré' + (t.ignored > 1 ? 's' : '') + ')', '<p class="tdc-note">Décochez un post pour l’exclure du bilan.</p>' + list);
        }
        function refresh(texte) { excluded = new Set(); posts = parsePosts(texte, new Date()); corrections = new Map(); forumPartage = posts.some((p) => !!p.tagPost); auteurs = construireAuteurs(posts); var s = {}; posts.forEach(function (p) { if (p.entries.length) s[p.tagPost] = true; }); groups = Object.keys(s); var st = lireNous(); nous = Commun.alliance || ((st !== null && st.startsWith('t:')) ? st.slice(2) : ''); draw(); }
        function copyText(txt, btn, label) {
            function done() { btn.textContent = 'Copié'; setTimeout(function () { btn.textContent = label; }, 1800); }
            function legacy() {
            var ta = document.createElement('textarea');
            ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); done(); } catch (e) { btn.textContent = 'Copie impossible'; }
            document.body.removeChild(ta);
            }
            try { navigator.clipboard.writeText(txt).then(done, legacy); } catch (e) { legacy(); }
        }
        function copyTable() {
            if (!last) return;
            const t = last.totals;
            const lignes = [];
            const floods = n => `${n} flood${n > 1 ? 's' : ''}`;
            const formatCourt = n => {
                const valeur = Math.abs(n);
                const signe = n > 0 ? '+' : n < 0 ? '-' : '';
                const unites = [ [1e12, 'T'], [1e9, 'G'], [1e6, 'M'] ];
                for (const [seuil, unite] of unites) {
                    if (valeur >= seuil) {
                        return signe + (valeur / seuil).toLocaleString('fr-FR', {
                            maximumFractionDigits: 2
                        }) + ' ' + unite;
                    }
                }
                return `${signe}${fmt(valeur)} cm²`;
            };
            const couleur = t.net > 0 ? '#008000' : '#FF0000';
            lignes.push('[center][color=#F54927][b]Bilan des prises de TdC[/b][/color][/center]');
            if (t.butin > 0) {
                lignes.push(`Notre alliance a récupéré [b]${fmt(t.butin)} cm²[/b] en ${floods(t.nButin)}.`);
                lignes.push('');
            }
            if (t.vol > 0) {
                lignes.push(`Nos adversaires ont récupéré [b]${fmt(t.vol)} cm²[/b] en ${floods(t.nVol)}.`);
                lignes.push('');
            }
            if (t.net !== 0) {
                const nature = t.net > 0 ? 'bénéfice' : 'déficit';
                lignes.push(`Cela représente donc un ${nature} de [color=${couleur}][b]${fmt(Math.abs(t.net))} cm²[/b][/color] pour notre alliance.`);
                lignes.push(`[center][color=${couleur}][b]Bilan : ${formatCourt(t.net)}[/b][/color][/center]`);
            } else if (t.butin > 0 || t.vol > 0) {
                lignes.push('[center][b]Bilan équilibré[/b][/center]');
            } else {
                lignes.push('Aucune prise de TdC comptabilisée.');
            }
            copyText(lignes.join('\n'), document.getElementById('tdc-copy'), 'Copier Bilan');
        }
        function copyDetail(parAuteur, bouton) {
            if (!last) return;
            const t = last.totals;
            const liste = parAuteur ? last.players : last.targets;
            const titre = parAuteur
                ? 'Bilan des prises de TdC par auteur du post'
                : 'Bilan des prises de TdC par joueur cité';
            const libelle = parAuteur ? 'Copier par auteur' : 'Copier par joueur';
            const floods = n => `${n} flood${n > 1 ? 's' : ''}`;
            const bilanColore = n => {
                if (n === 0) return '[b]Bilan équilibré[/b]';
                const couleur = n > 0 ? '#008000' : '#FF0000';
                return `[color=${couleur}][b]${signed(n)} cm²[/b][/color]`;
            };
            const lignes = [ `[center][color=#F54927][b]${titre}[/b][/color][/center]`];
            for (const r of liste) {
                if (r.butin === 0 && r.vol === 0) continue;
                const nom = r.name || 'Joueur non identifié';
                const alliance = parAuteur && r.tag ? ` [${r.tag}]` : '';
                if (parAuteur) {
                    lignes.push(`[b]${nom}${alliance}[/b]`);
                    if (r.butin > 0) { lignes.push(`Terrain pris : ${fmt(r.butin)} cm²`); }
                    if (r.vol > 0) { lignes.push(`Terrain perdu : ${fmt(r.vol)} cm²`); }
                    lignes.push(`Bilan : ${bilanColore(r.net)} (${floods(r.n)})`);
                } else { lignes.push(`[b]${nom}[/b] : ${bilanColore(r.net)} (${floods(r.n)})`); }
                lignes.push('');
            }
            if (t.butin === 0 && t.vol === 0) { lignes.push('Aucune prise de TdC comptabilisée.');
            } else { lignes.push(`[center][b]Bilan total :[/b] ${bilanColore(t.net)} (${floods(t.floods)})[/center]`); }
            copyText(lignes.join('\n'), bouton, libelle);
        }
        function openPanel() {
            var p = document.getElementById('tdc-panel');
            if (!p) {
                p = document.createElement('div');
                p.id = 'tdc-panel';
                p.innerHTML = ` <div id="tdc-body" class="fz-corps tdc-body"></div> <div class="fz-actions tdc-actions"> <button class="fz-bouton" id="tdc-refresh">Actualiser</button> <button class="fz-bouton" id="tdc-copy">Copier Bilan</button> </div> `;
                Analyses.contenu.appendChild(p);
                document.getElementById('tdc-refresh').onclick = () => refresh(SourceDonnees.texteForum());
                document.getElementById('tdc-copy').onclick = copyTable;
                document.getElementById('tdc-body').addEventListener('click', function (e) {
                    const bouton = e.target.closest('.tdc-copy-detail');
                    if (!bouton) return;
                    e.preventDefault();
                    e.stopPropagation();
                    if (bouton.id === 'tdc-copy-auteurs') { copyDetail(true, bouton);
                    } else if (bouton.id === 'tdc-copy-cibles') { copyDetail(false, bouton); }
                });
                document.getElementById('tdc-body').addEventListener('change', function (e) {
                if (e.target.id === 'tdc-nous') { nous = e.target.value; ecrireNous('t:' + nous); draw(); return; }
                if (e.target.matches('.tdc-affiliation')) { const cle = Commun.norm(e.target.dataset.pseudo); if (e.target.value === 'nous') corrections.set(cle, nous); else if (e.target.value === 'autre') corrections.set(cle, '__autre__'); else corrections.delete(cle); draw(); return; }
                var i = e.target.getAttribute && e.target.getAttribute('data-i');
                if (i === null || i === undefined) return; if (e.target.checked) excluded.delete(+i); else excluded.add(+i); draw();
            });
            }
            p.hidden = false;
            if (!last) refresh(SourceDonnees.texteForum());
        }
        Analyses.enregistrer('tdc', 'Bilan TdC', openPanel, () => { last = null; posts = []; excluded = new Set(); corrections = new Map(); const corps = document.getElementById('tdc-body'); if (corps) corps.innerHTML = ''; });
    }
}

class Initialisation {
    static init() {
        if (window.top !== window.self || !document.body || window.__fzAutonome_analyse) return;
        window.__fzAutonome_analyse = true;
        Commun.initialiser();
        lancer('ANALYSE', () => { Analyses.init(); AnalyseRc.init(); BilanTdC.init(); });
    }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => Initialisation.init(), { once: true });
else Initialisation.init();
}); // fin MODULE ANALYSE-RC
