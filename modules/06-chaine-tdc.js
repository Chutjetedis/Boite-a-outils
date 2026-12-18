/* ════════════════════════════════════════════════════════════════════════════
   MODULE CHAINE-TDC — Création chaîne TdC
   Met à jour le récapitulatif du sujet de la chaîne (ID_SUJET) puis le publie.
   ════════════════════════════════════════════════════════════════════════════ */
lancer('CHAINE-TDC', function () {
    "use strict";
    if (!/\/alliance\.php$/i.test(location.pathname) || window.__fzAutonome_chaine_tdc) return;
    window.__fzAutonome_chaine_tdc = true; // évite un double envoi avec le script autonome

    class ChaineTdc {
        static ID_SUJET = '404937';
        static SEUIL_MIGRATION = 0.6;
        static JOURS_PRIORITE = 14;
        static UNITES = { k: 1e3, m: 1e6, g: 1e9, t: 1e12 };

        static clePseudo(pseudo) {
            return String(pseudo || '').trim().toLowerCase();
        }

        static normaliser(texte) {
            return String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        }

        static dateValide(annee, mois, jour, heure = 0, minute = 0) {
            if (annee < 100) annee += 2000;
            const date = new Date(annee, mois - 1, jour, heure, minute);
            return date.getFullYear() === annee && date.getMonth() === mois - 1 && date.getDate() === jour
                && date.getHours() === heure && date.getMinutes() === minute ? date : null;
        }

        static dateTexte(texte, reference, futur = true) {
            const m = String(texte || '').match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
            if (!m) return null;
            const [, j, mois, annee] = m;
            const an = annee ? Number(annee) : reference.getFullYear();
            let date = this.dateValide(an, Number(mois), Number(j));
            const jourRef = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
            if (!annee && date && futur && date < jourRef) date = this.dateValide(an + 1, Number(mois), Number(j));
            if (!annee && date && !futur && date > jourRef) date = this.dateValide(an - 1, Number(mois), Number(j));
            return date;
        }

        static formaterDate(date) {
            return [date.getDate(), date.getMonth() + 1, date.getFullYear() % 100].map(n => String(n).padStart(2, '0')).join('/');
        }

        static mois(texte) {
            const s = this.normaliser(texte).replace(/\./g, '');
            const noms = [/^(jan|janv|janvier)$/, /^(fev|fevr|fevrier)$/, /^(mar|mars)$/, /^(avr|avri|avril)$/, /^mai$/, /^(jun|juin)$/, /^(jul|jui|juil|juillet)$/, /^aout$/, /^(sep|sept|septembre)$/, /^(oct|octobre)$/, /^(nov|novembre)$/, /^(dec|decembre)$/];
            return noms.findIndex(re => re.test(s)) + 1;
        }

        static datePost(texte, maintenant) {
            const s = this.normaliser(texte).replace(/\u00a0/g, ' ');
            const heure = s.match(/\b(\d{1,2})h(\d{2})\b/);
            if (!heure) return null;
            const h = Number(heure[1]), min = Number(heure[2]);
            const numerique = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
            const litterale = s.match(/\b(\d{1,2})\s+([a-z]+)\.?(?:\s+(\d{4}|\d{2})(?!\d|h))?/);
            let j, m, an;
            if (numerique) { j = +numerique[1]; m = +numerique[2]; an = numerique[3]; }
            else if (litterale && this.mois(litterale[2])) { j = +litterale[1]; m = this.mois(litterale[2]); an = litterale[3]; }
            else if (/\bhier\b|aujourd['’]hui/.test(s) || /^\s*\d{1,2}h\d{2}\s*$/.test(s)) {
                const d = new Date(maintenant);
                if (/\bhier\b/.test(s)) d.setDate(d.getDate() - 1);
                return this.dateValide(d.getFullYear(), d.getMonth() + 1, d.getDate(), h, min);
            } else return null;
            let date = this.dateValide(an ? +an : maintenant.getFullYear(), m, j, h, min);
            if (!an && date && date > maintenant.getTime() + 300000) date = this.dateValide(maintenant.getFullYear() - 1, m, j, h, min);
            return date;
        }

        static nombre(texte) {
            const s = String(texte || '').replace(/[\u00a0\u202f]/g, ' ').trim();
            const m = s.match(/^(\d+(?:[.,]\d+)?)\s*([kmgt])$/i);
            const n = m ? Math.round(Number(m[1].replace(',', '.')) * this.UNITES[m[2].toLowerCase()])
                : /^(?:\d+|\d{1,3}(?:[ .]\d{3})+)$/.test(s) ? Number(s.replace(/[ .]/g, '')) : NaN;
            return Number.isSafeInteger(n) && n > 0 ? n : null;
        }

        static formaterNombre(n) {
            return n.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');
        }

        static htmlVersBBCode(element) {
            const convertir = node => {
                if (node.nodeType === 3) return node.nodeValue.replace(/[\r\n\t]+/g, ' ').replace(/\u00a0/g, ' ');
                if (node.nodeType !== 1) return '';
                const tag = node.tagName.toLowerCase();
                if (tag === 'br') return '\n';
                if (['script', 'style', 'textarea', 'button', 'input'].includes(tag)) return '';
                // Boutons « Modifier » / « Effacer » du forum, y compris ceux recopiés par une ancienne mise à jour.
                if (tag === 'a' && node.getAttribute('href') === '#' && node.querySelector('img[src$="images/crayon.gif"], img[src$="images/icone/supprimer.gif"]')) return '';
                const texte = Array.from(node.childNodes, convertir).join('');
                if (tag === 'b' || tag === 'strong') return `[b]${texte}[/b]`;
                if (tag === 'i' || tag === 'em') return `[i]${texte}[/i]`;
                if (tag === 'u') return `[u]${texte}[/u]`;
                if (tag === 'a' && node.getAttribute('href')) return `[url=${node.getAttribute('href')}]${texte}[/url]`;
                if (tag === 'img' && node.getAttribute('src')) return `[img]${node.getAttribute('src')}[/img]`;
                if (tag === 'font' && node.getAttribute('color')) return `[color=${node.getAttribute('color')}]${texte}[/color]`;
                if (tag === 'span' && node.style.color) return `[color=${node.style.color}]${texte}[/color]`;
                if (tag === 'center') return `[center]${texte}[/center]`;
                if (['p', 'div', 'li'].includes(tag)) return `${texte}\n`;
                return texte;
            };
            return Array.from(element.childNodes, convertir).join('').replace(/\r/g, '');
        }

        static ligneSimple(ligne) {
            return String(ligne || '').replace(/\[\/?(?:b|i|u|color|url|center)(?:=[^\]]*)?\]/gi, '').replace(/[\u00a0\u202f]/g, ' ').trim();
        }

        static lireLigne(ligne, reference, bloc) {
            const texte = this.ligneSimple(ligne);
            const m = texte.match(/^\s*(⬆️?|↑)?\s*([^:]+?)\s*:\s*([\d.,\s]+(?:[kmgt])?)\s*cm(?:²|2)\s+le\s+(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s*$/i)
                || texte.match(/^\s*(⬆️?|↑)?\s*([\wÀ-ÿ'’-]+)\s+([\d.,\s]+(?:[kmgt])?)\s*cm(?:²|2)\s+le\s+(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s*$/i);
            if (!m) return null;
            const quantite = this.nombre(m[3]);
            const date = this.dateTexte(m[4], reference, bloc === 'file');
            if (!quantite || !date) return null;
            return { pseudo: m[2].trim(), quantite, date, fleche: !!m[1], bloc };
        }

        static cle(entree) {
            return `${this.clePseudo(entree.pseudo)}|${this.formaterDate(entree.date)}`;
        }

        static parserSource(message, maintenant) {
            const lignes = this.htmlVersBBCode(message).split('\n').map(l => l.trim());
            const marqueurs = lignes.map(l => this.normaliser(this.ligneSimple(l)));
            const ch = marqueurs.findIndex(l => /^[^a-z]*chasseurs\b/.test(l));
            const ph = marqueurs.findIndex(l => /^[^a-z]*passeurs? haut\b/.test(l));
            const pb = marqueurs.findIndex(l => /^[^a-z]*passeurs? bas\b/.test(l));
            const floodez = marqueurs.findIndex(l => l.includes('floodez les personnes au-dessus de vous'));
            const retours = marqueurs.findIndex(l => /^[^a-z]*retours? postes\b/.test(l));
            const historique = marqueurs.findIndex(l => /^historique\b/.test(l));
            if (!(ch >= 0 && ch < ph && ph < pb && pb < floodez)) return null;
            if (retours >= 0 && retours <= floodez) return null;
            if (historique >= 0 && historique <= floodez) return null;
            if (retours >= 0 && historique >= 0 && retours >= historique) return null;
            const finTransition = Math.min(
                retours < 0 ? lignes.length : retours,
                historique < 0 ? lignes.length : historique
            );
            const reference = this.infosPost(message, maintenant)?.dateEnvoi || maintenant;
            const debut = lignes.findIndex((l, i) => i > pb && i < floodez && this.lireLigne(l, reference, 'file'));
            const debutChasses = debut < 0 ? floodez : debut;
            const roles = (a, b) => [this.ligneSimple(lignes[a]).replace(/^.*?\b(?:chasseurs|passeurs? (?:haut|bas))\b\s*:?\s*/i, ''), ...lignes.slice(a + 1, b).map(l => this.ligneSimple(l))]
                .flatMap(l => l.split(/[,;|]/)).map(l => l.trim()).filter(Boolean);
            const extraire = (a, b, bloc) => {
                const resultats = [];
                for (const ligne of lignes.slice(a, b)) {
                    if (!this.ligneSimple(ligne)) continue;
                    const entree = this.lireLigne(ligne, reference, bloc);
                    if (!entree) throw new Error(`Ligne non reconnue dans ${bloc} : ${this.ligneSimple(ligne)}`);
                    resultats.push(entree);
                }
                return resultats;
            };
            return {
                roles: { chasseurs: roles(ch, ph), passeursHaut: roles(ph, pb), passeursBas: roles(pb, debutChasses) },
                prefixe: lignes.slice(0, debutChasses),
                transition: lignes.slice(floodez, finTransition),
                file: extraire(debutChasses, floodez, 'file'),
                retours: retours < 0 ? [] : extraire(retours + 1, historique < 0 ? lignes.length : historique, 'retours'),
                historique: historique < 0 ? [] : extraire(historique + 1, lignes.length, 'historique')
            };
        }

        static infosPost(message, maintenant) {
            const auteur = message.previousElementSibling;
            if (!auteur?.classList.contains('auteurForum')) return null;
            const pseudo = auteur.querySelector('a[href*="Pseudo="], a')?.textContent.trim();
            if (!pseudo) return null;
            const dateEnvoi = this.datePost(auteur.querySelector('span')?.textContent || auteur.textContent, maintenant);
            return { pseudo, dateEnvoi };
        }

        static textePost(message) {
            const copie = message.cloneNode(true);
            for (const br of copie.querySelectorAll('br')) br.replaceWith('\n');
            for (const bloc of copie.querySelectorAll('p, div, li')) bloc.append('\n');
            return copie.textContent || '';
        }

        static extraireRetour(texte) {
            const s = this.normaliser(texte);
            return /\brentre(?:e|es|s)?\b/.test(s) || s.includes('vos chasseuses ont conquis');
        }

        static quantiteAnnonce(texte) {
            const s = String(texte).replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
            const suffixe = s.match(/(?:^|[^\w])((?:\d+(?:[.,]\d+)?)\s*[kmgt])\b/i);
            if (suffixe) return this.nombre(suffixe[1]);
            const produit = s.match(/chasses?\s+lanc[ée]es?\s*:?\s*(\d+)\s*[x×*]\s*(\d{1,3}(?: \d{3})+|\d+)/i);
            if (produit) {
                const n = Number(produit[1]) * this.nombre(produit[2]);
                if (Number.isSafeInteger(n) && n > 0) return n;
            }
            const egal = s.match(/=\s*(\d{1,3}(?: \d{3})+|\d+)(?![\d])/);
            if (egal) return this.nombre(egal[1]);
            const quantites = [...s.matchAll(/(?:^|[^\d])(\d{1,3}(?: \d{3})+|\d+)\s*cm(?:²|2)?(?=\s|$|[.,;])/gi)].map(m => this.nombre(m[1])).filter(Boolean);
            if (quantites.length) return Math.max(...quantites);
            const brut = s.match(/(?:^|\s)(\d{1,3}(?: \d{3})+|\d+)\s+(?:le\s+|retour\s+(?:le\s+)?|dans\s+|$)/i)
                || s.match(/chasses?\s+lanc[ée]es?\s*:?\s*(\d{1,3}(?: \d{3})+|\d+)(?=\s|$)/i)
                || s.match(/(?:^|\s)(\d{1,3}(?: \d{3})+|\d{7,})(?=\s|$)/);
            return brut ? this.nombre(brut[1]) : null;
        }

        static quantiteRetour(texte) {
            const s = String(texte).replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ');
            const m = s.match(/(?:^|\s)(\d+(?:[.,]\d+)?\s*[kmgt])\b/i)
                || s.match(/(?:^|\s)(\d{1,3}(?: \d{3})+|\d{7,})(?!\d)/);
            return m ? this.nombre(m[1]) : null;
        }

        static lancement(texte, dateEnvoi, maintenant) {
            if (this.extraireRetour(texte)) return null;
            const s = this.normaliser(texte).replace(/\s+/g, ' ');
            if (!/chasse|lanc|cm|en cours|retour|\bdans\s+\d+\s*j|\d\s*[kmgt]\b|\d{7,}|\d{1,3}(?: \d{3})+|\d+\s+le\s+\d{1,2}\//.test(s)) return null;
            let date = null;
            const relative = s.match(/\bdans\s+(\d+)\s*(?:j|jours?)\b/);
            if (relative && dateEnvoi) {
                date = new Date(dateEnvoi.getFullYear(), dateEnvoi.getMonth(), dateEnvoi.getDate());
                date.setDate(date.getDate() + Number(relative[1]));
            }
            const explicite = s.match(/(?:arrivee?\s*:?\s*|retour\s+(?:le\s+)?|\ble\s+)(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/);
            const dates = [...s.matchAll(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g)];
            if (explicite) {
                date = this.dateTexte(explicite[1], dateEnvoi || maintenant);
                if (!date) return null;
            }
            if (!date) {
                const mois = s.match(/\b(\d{1,2})\s+([a-z]+)\.?(?:\s+(\d{4}))?/);
                if (mois && this.mois(mois[2])) date = this.dateTexte(`${mois[1]}/${this.mois(mois[2])}${mois[3] ? '/' + mois[3] : ''}`, dateEnvoi || maintenant);
            }
            if (!date && dates.length) date = this.dateTexte(dates.at(-1)[0], dateEnvoi || maintenant);
            const quantite = this.quantiteAnnonce(texte);
            return quantite && date && Number.isFinite(date.getTime()) ? { quantite, date } : null;
        }

        static analyser(messages, terrainMap = new Map(), maintenant = new Date()) {
            const liste = Array.from(messages);
            let source, indexSource = -1;
            for (let i = liste.length - 1; i >= 0; i--) {
                source = this.parserSource(liste[i], maintenant);
                if (source) { indexSource = i; break; }
            }
            if (!source) throw new Error('Récapitulatif de la chaîne TdC introuvable.');
            const etat = new Map();
            const changements = { lancements: 0, retours: 0, migrations: 0, doublons: 0, archives: 0 };
            // Pour une même chasse, conserver l'état le plus avancé.
            for (const bloc of ['historique', 'retours', 'file']) {
                for (const entree of source[bloc]) {
                    const cle = this.cle(entree);
                    if (etat.has(cle)) changements.doublons++;
                    else etat.set(cle, { ...entree });
                }
            }
            const joueurs = pseudo => [...etat.values()].filter(e => this.clePseudo(e.pseudo) === this.clePseudo(pseudo));
            const autorises = new Set(Object.values(source.roles).flat().map(p => this.clePseudo(p)));
            for (const message of liste.slice(indexSource + 1)) {
                const infos = this.infosPost(message, maintenant);
                if (!infos) continue;
                const { pseudo, dateEnvoi } = infos;
                const entrees = joueurs(pseudo);
                if (!autorises.has(this.clePseudo(pseudo)) && !entrees.length) continue;
                const texte = this.textePost(message);
                const actifs = entrees.filter(e => e.bloc === 'file');
                const explicite = this.extraireRetour(texte);
                const lancement = explicite ? null : this.lancement(texte, dateEnvoi, maintenant);
                if (explicite || (actifs.length && !lancement && this.quantiteRetour(texte))) {
                    // Quantité et date initiales conservées. Retour déjà prioritaire : rien à faire.
                    for (const e of actifs) { e.bloc = 'retours'; changements.retours++; }
                    continue;
                }
                if (!lancement) continue;
                const entree = { pseudo, ...lancement, fleche: true, bloc: 'file' };
                const cle = this.cle(entree);
                if (etat.has(cle)) continue;
                for (const e of entrees.filter(e => e.bloc === 'retours')) { e.bloc = 'historique'; changements.archives++; }
                etat.set(cle, entree);
                changements.lancements++;
            }
            const seuil = new Date(maintenant.getTime() - this.JOURS_PRIORITE * 86400000);
            for (const e of etat.values()) {
                // Archiver les retours déjà présents, pas ceux détectés au cours de cette analyse.
                if (e.bloc === 'retours' && e.date < seuil && source.retours.some(r => this.cle(r) === this.cle(e))) {
                    e.bloc = 'historique'; changements.archives++;
                }
                if (e.bloc !== 'file' || e.date >= maintenant) continue;
                const terrain = terrainMap.get(this.clePseudo(e.pseudo));
                if (Number.isFinite(terrain) && terrain > e.quantite * this.SEUIL_MIGRATION) {
                    e.bloc = 'retours'; changements.migrations++;
                }
            }
            const res = { ...source, changements, indexSource, aChange: changements.lancements + changements.retours + changements.migrations + changements.doublons + changements.archives > 0 };
            for (const bloc of ['file', 'retours', 'historique']) {
                res[bloc] = [...etat.values()].filter(e => e.bloc === bloc);
                if (bloc !== 'retours') res[bloc].sort((a, b) => a.date - b.date);
            }
            return res;
        }

        static reconstruire(etat) {
            const ligne = (e, fleche, gras) => `${fleche && e.fleche ? '⬆️ ' : ''}${e.pseudo} : ${this.formaterNombre(e.quantite)} cm² le ${gras ? '[b]' : ''}${this.formaterDate(e.date)}${gras ? '[/b]' : ''}`;
            const bloc = (titre, couleur, entrees) => `[color=${couleur}][b]${titre}[/b]${entrees.length ? '\n' + entrees.map(e => ligne(e, false, false)).join('\n') : ''}[/color]`;
            return [etat.prefixe.join('\n').trimEnd(), etat.file.map(e => ligne(e, true, true)).join('\n'), etat.transition.join('\n').trim(), bloc('RETOURS POSTES :', '#c5130f', etat.retours), ...(etat.historique.length ? [bloc('HISTORIQUE :', '#808082', etat.historique)] : [])].filter(Boolean).join('\n\n');
        }

        static terrains(root) {
            const map = new Map();
            const table = root.querySelector('#tabMembresAlliance');
            if (!table) throw new Error('Tableau des membres introuvable.');
            let indexTerrain = -1;
            for (const tr of table.querySelectorAll('tr')) {
                if (tr.querySelector('a[href*="Membre.php?Pseudo="]')) break;
                let index = 0;
                for (const td of tr.cells) {
                    if (/^(?:terrain(?: de chasse)?|tdc)(?:\s*\(.*\))?$/i.test(td.textContent.trim())) indexTerrain = index;
                    index += td.colSpan || 1;
                }
                if (indexTerrain >= 0) break;
            }
            const nbColonnes = Array.from(table.rows[0]?.cells || []).reduce((n, td) => n + (td.colSpan || 1), 0);
            for (const tr of table.querySelectorAll('tr')) {
                const lien = tr.querySelector('a[href*="Membre.php?Pseudo="]');
                const cellule = lien?.closest('td');
                if (!cellule) continue;
                // À défaut d’en-tête explicite, reprendre les indices de EE-Admin v6.
                const index = indexTerrain >= 0 ? indexTerrain
                    : cellule.cellIndex === 3 ? (nbColonnes >= 11 ? 5 : 4) : cellule.cellIndex + 2;
                const td = tr.cells[index];
                if (!td) throw new Error('Colonne TdC introuvable pour ' + lien.textContent.trim() + '.');
                const n = this.nombre(td.textContent);
                if (n !== null) map.set(this.clePseudo(lien.textContent), n);
                else if (/^\s*0\s*$/.test(td.textContent)) map.set(this.clePseudo(lien.textContent), 0);
                else throw new Error('TdC illisible pour ' + lien.textContent.trim() + '.');
            }
            if (!map.size) throw new Error('Aucun TdC lisible dans le tableau des membres.');
            return map;
        }

        static async attendreTerrains(root, delai = 10000) {
            const debut = Date.now();
            let erreur;
            while (Date.now() - debut < delai) {
                try {
                    return this.terrains(root);
                } catch (e) {
                    erreur = e;
                }
                await new Promise(resolve => setTimeout(resolve, 150));
            }
            throw new Error('Page Membres : ' + (erreur?.message || 'tableau non chargé.'));
        }
    }

    class ChaineTdcForum {
        static ID_BOUTON = 'fz_boutonChaineTdc';
        static CLE_ETAT = 'fz-chaine-tdc-maj';
        static HASH_MAJ = '#fz-maj-chaine-tdc';
        static DELAI_MAX = 5 * 60 * 1000;
        static enCours = false;
        static init() {
            if (location.hostname !== 's1.fourmizzz.fr' || !this.pseudo) return;
            this.rendreBouton();
            let timer;
            new MutationObserver(mutations => {
                const concerne = mutations.some(m => (m.target.nodeType === 1 && m.target.closest('#forum, #menuAlliance'))
                    || [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches('#forum, #menuAlliance') || n.querySelector('#forum, #menuAlliance'))));
                if (!concerne) return;
                clearTimeout(timer);
                timer = setTimeout(() => this.rendreBouton(), 150);
            }).observe(document.body, {childList: true, subtree: true});
            return this.reprendre();
        }

        static get pseudo() {
            return document.getElementById('pseudo')?.textContent.trim() ?? '';
        }

        static icone(modele) {
            const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/></svg>';
            const url = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
            const span = document.createElement('span');
            span.style.cssText = `-webkit-mask:url("${url}") center/contain no-repeat;mask:url("${url}") center/contain no-repeat;min-width:18px;min-height:18px;`;
            span.style.setProperty('background', getComputedStyle(modele).color, 'important');
            return span;
        }

        static repondre(forum) {
            return Array.from(forum?.querySelectorAll('[onclick*="xajax_repondre("]') || []).find(e => {
                const m = e.getAttribute('onclick')?.match(/\bxajax_repondre\(\s*['"]?(\d+)['"]?\s*\)/);
                return m && m[1] === ChaineTdc.ID_SUJET;
            }) || null;
        }

        static rendreBouton() {
            const forum = document.getElementById('forum');
            const existant = document.getElementById(this.ID_BOUTON);
            const menu = document.getElementById('menuAlliance');
            const modele = menu?.querySelector('a.boutonMembres, a[href="alliance.php?Membres"]');
            const valide = this.pseudo && location.pathname.toLowerCase() === '/alliance.php'
                && this.repondre(forum) && forum.querySelector('.messageForum') && modele;
            if (!valide) {
                existant?.closest('li')?.remove();
                return;
            }
            let lien = existant;
            if (!lien) {
                lien = document.createElement('a');
                lien.id = this.ID_BOUTON;
                lien.href = '#';
                lien.className = modele.className;
                lien.title = 'Mettre à jour le récapitulatif de la chaîne TdC';
                lien.append(this.icone(modele), document.createTextNode('Chaîne TdC'));
                lien.addEventListener('click', event => {
                    event.preventDefault();
                    this.demarrer();
                });
                document.createElement('li').append(lien);
            }
            // Juste après « Chasseurs » s'il est présent, sinon en fin de menu.
            const chasseurs = document.getElementById('fz_boutonChasseurs');
            if (chasseurs?.parentElement === menu) {
                if (chasseurs.nextElementSibling !== lien.parentElement) chasseurs.after(lien.parentElement);
            } else if (lien.parentElement.parentElement !== menu) {
                menu.append(lien.parentElement);
            }
        }

        static lireEtat() {
            try {
                const etat = JSON.parse(sessionStorage.getItem(this.CLE_ETAT) || 'null');
                if (etat && etat.sujet === ChaineTdc.ID_SUJET && etat.pseudo === this.pseudo
                    && Number.isFinite(etat.ts) && Date.now() - etat.ts >= 0
                    && Date.now() - etat.ts <= this.DELAI_MAX) return etat;
            } catch (e) {
                console.error('Chaîne TdC : état illisible.', e);
            }
            sessionStorage.removeItem(this.CLE_ETAT);
            return null;
        }

        static sauvegarder(etat) {
            sessionStorage.setItem(this.CLE_ETAT, JSON.stringify(etat));
        }

        static demarrer() {
            if (this.enCours || !this.repondre(document.getElementById('forum'))) return;
            if (document.getElementById('message')) {
                alert('Chaîne TdC : une réponse est déjà ouverte.');
                return;
            }
            this.enCours = true;
            try {
                this.sauvegarder({ sujet: ChaineTdc.ID_SUJET, pseudo: this.pseudo, ts: Date.now(), etape: 'membres' });
                location.href = '/alliance.php?Membres' + this.HASH_MAJ;
            } catch (e) {
                this.enCours = false;
                sessionStorage.removeItem(this.CLE_ETAT);
                alert(`Chaîne TdC : ${e.message || e}`);
            }
        }

        static async reprendre() {
            if (location.hash !== this.HASH_MAJ || this.enCours) return;
            const etat = this.lireEtat();
            if (!etat) return;
            this.enCours = true;
            try {
                if (etat.etape === 'membres' && location.search === '?Membres') {
                    // Comme dans EE-Admin : attendre le tableau sur la véritable page Membres.
                    const terrains = await ChaineTdc.attendreTerrains(document);
                    this.sauvegarder({ ...etat, etape: 'forum', terrains: [...terrains] });
                    location.replace('/alliance.php?forum_menu' + this.HASH_MAJ);
                    return;
                }
                if (etat.etape !== 'forum' || location.search !== '?forum_menu' || !Array.isArray(etat.terrains)) {
                    throw new Error('Étape de mise à jour inattendue.');
                }
                // Consommer l’état avant toute publication : pas de réenvoi sur rechargement.
                sessionStorage.removeItem(this.CLE_ETAT);
                const ouvrir = await this.attendre(() => typeof window.xajax_callGetTopic === 'function' && window.xajax_callGetTopic,
                    10000, 'Impossible d’ouvrir le topic de la chaîne.');
                ouvrir.call(window, Number(ChaineTdc.ID_SUJET));
                await this.attendre(() => {
                    const forum = document.getElementById('forum');
                    return this.repondre(forum) && forum.querySelector('.messageForum');
                }, 10000, 'Le topic de la chaîne n’a pas été chargé.');
                history.replaceState(history.state, '', location.pathname + location.search);
                this.enCours = false;
                await this.mettreAJour(new Map(etat.terrains));
            } catch (e) {
                sessionStorage.removeItem(this.CLE_ETAT);
                console.error('Chaîne TdC :', e);
                alert(`Chaîne TdC : ${e.message || e}`);
            } finally {
                this.enCours = false;
                this.rendreBouton();
            }
        }

        static async attendre(condition, delai = 10000, erreur = 'Le formulaire de réponse du forum n’est pas disponible.') {
            const debut = Date.now();
            while (Date.now() - debut < delai) {
                const resultat = condition();
                if (resultat) return resultat;
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            throw new Error(erreur);
        }

        static async mettreAJour(terrains) {
            if (this.enCours) return;
            const forum = document.getElementById('forum');
            const repondre = this.repondre(forum);
            if (!repondre || document.getElementById('message')) return;
            this.enCours = true;
            try {
                if (!(terrains instanceof Map) || !terrains.size) throw new Error('Aucun TdC récupéré sur la page Membres.');
                const messages = Array.from(forum.querySelectorAll('.messageForum'));
                const etat = ChaineTdc.analyser(messages, terrains);
                if (document.getElementById('forum') !== forum || this.repondre(forum) !== repondre || document.getElementById('message')) {
                    throw new Error('Le topic a changé pendant l’analyse.');
                }
                if (!etat.aChange) {
                    alert('Chaîne TdC : aucune modification à publier.');
                    return;
                }
                const c = etat.changements;
                if (!confirm(`Publier le récapitulatif de la chaîne TdC ?\nLancements : ${c.lancements}\nRetours : ${c.retours}\nMigrations : ${c.migrations}\nDoublons : ${c.doublons}\nArchives : ${c.archives}`)) return;
                const titre = forum.querySelector('h2')?.textContent;
                const nombreAvant = forum.querySelectorAll('.messageForum').length;
                // Ouvrir la réponse native sur le topic vérifié, uniquement après le clic utilisateur.
                repondre.click();
                const formulaire = await this.attendre(() => {
                    const f = document.getElementById('forum');
                    if (f !== forum || f.querySelector('h2')?.textContent !== titre) throw new Error('Le topic a changé pendant l’ouverture de la réponse.');
                    const champ = document.querySelector('textarea#message');
                    const envoyer = document.getElementById('repondre_focus');
                    return champ && envoyer ? { champ, envoyer } : null;
                });
                if (formulaire.champ.value.trim()) throw new Error('Une réponse est déjà en cours de rédaction.');
                formulaire.champ.dataset.fzSansCouleur = '1';
                formulaire.champ.value = ChaineTdc.reconstruire(etat);
                formulaire.champ.dispatchEvent(new Event('input', { bubbles: true }));
                // Publication native, déclenchée exclusivement par le clic sur Chaîne TdC.
                formulaire.envoyer.click();
                try {
                    await this.attendre(() => {
                        const f = document.getElementById('forum');
                        if (!f || f.querySelector('h2')?.textContent !== titre) return false;
                        const posts = Array.from(f.querySelectorAll('.messageForum'));
                        if (posts.length <= nombreAvant) return false;
                        const dernier = ChaineTdc.parserSource(posts.at(-1), new Date());
                        if (!dernier) return false;
                        const signature = e => `${ChaineTdc.cle(e)}|${e.quantite}`;
                        return ['file', 'retours', 'historique'].every(bloc => {
                            const a = dernier[bloc].map(signature).sort();
                            const b = etat[bloc].map(signature).sort();
                            return a.length === b.length && a.every((v, i) => v === b[i]);
                        });
                    });
                } catch (e) {
                    throw new Error('Envoi déclenché, mais publication non confirmée. Vérifiez le topic avant de recommencer.');
                }
            } catch (e) {
                console.error('Chaîne TdC :', e);
                alert(`Chaîne TdC : ${e.message || e}`);
            } finally {
                this.enCours = false;
                this.rendreBouton();
            }
        }
    }

    ChaineTdcForum.init();
}); // fin MODULE CHAINE-TDC
