/* ════════════════════════════════════════════════════════════════════════════
   MODULE CHASSEURS — File de chasse, stats armée, synchro/flood et multiflood
   ════════════════════════════════════════════════════════════════════════════ */
lancer('CHASSEURS', function () {
    "use strict";
    /* ---------------- Reglages ---------------- */
    var ID_SUJET = "404937";                         // sujet forum "Position dans la chienne..." (ID du topic)
    var COULEUR_ROUGE = "rgba(220, 60, 60, 0.45)";   // retours postes
    var COULEUR_VERT  = "rgba(60, 180, 75, 0.45)";   // a flooder (au-dessus de moi)
    var TOUJOURS = false;                            // true = colorier la page Membres meme sans le bouton Chasseurs
    var METHODE_FLOOD_DEFAUT = 1;                    // page Attaquer : 0 Standard, 1 Optimisee, 2 Uniforme, 3 Degressive
    var UNITE_SONDE = 1;                             // page Attaquer : nombre d'unites envoyees par le bouton "Sonder" (1re unite disponible)
    /* ---------------- Analyse du message (fonctions pures) ---------------- */
    class AnalyseChasseurs {
        static analyser(texte){
            var res = {file: [], retours: []}, section = "file";
            var re = /^\s*(⬆️?|↑)?\s*(.+?)\s*:\s*([\d ]+?)\s*cm\s*(?:²|2)\s*le\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i;
            String(texte).replace(/[   ]/g, " ").split(/\r?\n/).forEach(function(ligne){
                if (/retours?\s+post/i.test(ligne)){ section = "retours"; return; }
                if (/historique/i.test(ligne)){ section = "historique"; return; }
                var m = ligne.match(re);
                if (!m || !res[section]) return;
                res[section].push({pseudo: m[2].trim(), fleche: !!m[1]});
            });
            return res;
        }
        static classer(donnees, moi){
            var rouge = {}, vert = {}, rangs = {}, numero = 0, me = String(moi).trim().toLowerCase();
            donnees.retours.forEach(function(j){ rouge[j.pseudo.toLowerCase()] = true; });
            var idx = -1;
            donnees.file.forEach(function(j, i){ if (idx < 0 && j.pseudo.toLowerCase() == me) idx = i; });
            var fin = idx >= 0 ? idx : donnees.file.length;   // pas dans la liste = virtuellement tout en bas
            donnees.file.slice(0, fin).forEach(function(j){
                var p = j.pseudo.toLowerCase();
                if (j.fleche && !rouge[p] && !vert[p]) {
                    vert[p] = true;
                    rangs[p] = ++numero;
                }
            });
            return {rouge: rouge, vert: vert, rangs: rangs, trouve: idx >= 0};
        }
    }
    const analyser = AnalyseChasseurs.analyser.bind(AnalyseChasseurs);
    const classer = AnalyseChasseurs.classer.bind(AnalyseChasseurs);
    /* ---------------- fin fonctions pures ---------------- */
    var pseudoEl = document.querySelector("#pseudo");
    if (!pseudoEl) return;   // pas connecte
    var MOI = pseudoEl.textContent.trim();
    /* ---------------- Bouton dans le menu Alliance ---------------- */
    var ICONE_CHASSEURS_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-target preview-icon"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>';
    var ICONE_CHASSEURS = "data:image/svg+xml;utf8," + encodeURIComponent(ICONE_CHASSEURS_SVG);
    function ajouterBouton(){
        var menu = document.getElementById("menuAlliance");
        if (!menu || document.getElementById("fz_boutonChasseurs") || document.getElementById("o_boutonChasseurs")) return;
        var a = menu.querySelector("a.boutonMembres, a[href='alliance.php?Membres']");
        var li = document.createElement("li");
        li.id = "fz_boutonChasseurs";
        li.innerHTML = '<a class="boutonMembres" href="alliance.php?Membres#chasseurs"><span style="background:#fff!important;-webkit-mask:url(' + ICONE_CHASSEURS + ') center/contain no-repeat;mask:url(' + ICONE_CHASSEURS + ') center/contain no-repeat;min-width:18px;min-height:18px"></span>Chasseurs</a>';
        var dernierLi = menu.querySelector("li:last-child");
        if (dernierLi && dernierLi.parentNode === menu) {
            menu.appendChild(li);
        } else if (a && a.parentNode && a.parentNode.parentNode) {
            a.parentNode.parentNode.insertBefore(li, a.parentNode.nextSibling);
        } else {
            menu.appendChild(li);
        }
        if (a) couleurBouton(a, li.querySelector("span"));
    }
    /* Couleur de l'icone = couleur moyenne de l'icone du bouton Membres voisin (repli : couleur du texte) */
    function couleurBouton(modele, cible){
        function appliquer(c){ if (c) cible.style.setProperty("background", c, "important"); }
        function repli(){ appliquer(getComputedStyle(modele).color); }
        try{
            var sp = modele.querySelector("span"), cs = getComputedStyle(sp || modele);
            var m = cs.backgroundImage.match(/url\(["']?(.+?)["']?\)/);
            if (!m) return repli();
            var img = new Image();
            img.onload = function(){
                try{
                    var w = Math.max(1, Math.round(sp ? sp.offsetWidth : 0)) , h = Math.max(1, Math.round(sp ? sp.offsetHeight : 0));
                    var pos = cs.backgroundPosition.split(" ").map(parseFloat);
                    var ox = isNaN(pos[0]) ? 0 : pos[0], oy = isNaN(pos[1]) ? 0 : pos[1];
                    if (w < 4 || h < 4 || w > img.width || h > img.height){ w = img.width; h = img.height; ox = 0; oy = 0; }
                    var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
                    var cx = cv.getContext("2d"); cx.drawImage(img, ox, oy);
                    var d = cx.getImageData(0, 0, w, h).data, r = 0, g = 0, b = 0, n = 0;
                    for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 200){ r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
                    if (!n) return repli();
                    appliquer("rgb(" + Math.round(r / n) + "," + Math.round(g / n) + "," + Math.round(b / n) + ")");
                }catch(e){ repli(); }
            };
            img.onerror = repli;
            img.src = m[1];
        }catch(e){ repli(); }
    }
    ajouterBouton();
    var tBtn = null;
    new MutationObserver(function(){ clearTimeout(tBtn); tBtn = setTimeout(ajouterBouton, 100); })
        .observe(document.body, {childList: true, subtree: true});
    /* ---------------- Page Armee : total des troupes + stats (reprise d'Outiiil) ----------------
    - Total des unites dans le titre "Troupes en Garnison (...)"
    - Lignes Vie / Degats en Attaque / Degats en Defense (avec bonus), Consommation journaliere
        (clic sur une ligne = bascule avec/sans bonus : AB / HB)
    - Temps HOF et temps relatif
    Les niveaux (bouclier, armes, ponte) sont lus sur laboratoire.php et construction.php (cache 10 min). */
    var COUT_UNITE  = [16, 20, 26, 30, 36, 70, 100, 30, 34, 44, 100, 150, 80, 90];       // JSN ... TE
    var VIE_UNITE   = [8, 10, 13, 16, 20, 30, 40, 10, 12, 27, 35, 50, 50, 55];
    var ATT_UNITE   = [3, 5, 7, 10, 15, 1, 1, 30, 35, 24, 55, 80, 50, 55];
    var DEF_UNITE   = [2, 4, 6, 9, 14, 25, 35, 15, 18, 23, 1, 1, 50, 55];
    var TEMPS_UNITE = [300, 450, 570, 740, 1000, 1410, 1410, 1440, 1520, 1450, 1860, 1860, 2740, 2740];
    var NOMS_METHODE = ["Standard", "Optimisée", "Uniforme", "Dégressive"];
    var ORDRE_POST = [1, 2, 3, 4, 5, 6, 14, 7, 8, 9, 10, 13, 11, 12];   // rang interne de l'unite -> champ uniteN du formulaire
    var NOMS_UNITE = [
        "Jeune Soldate Naine",    // 0
        "Soldate Naine",          // 1
        "Naine d’Élite",          // 2
        "Jeune Soldate",          // 3
        "Soldate",                // 4
        "Concierge",              // 5
        "Concierge d’Élite",      // 6
        "Artilleuse",             // 7
        "Artilleuse d’Élite",     // 8
        "Soldate d’Élite",        // 9
        "Tank",                   // 10
        "Tank d’Élite",           // 11
        "Tueuse",                 // 12
        "Tueuse d’Élite"          // 13
    ];
    var MOIS_FR = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
    var IMG_VIE    = "<img src='images/icone/icone_coeur.gif' height='18' width='18' style='vertical-align:middle'>";
    var IMG_POMME  = "<img src='images/icone/icone_pomme.gif' alt='Nourriture' title='Consommation Journalière' height='18' style='vertical-align:middle'>";
    var IMG_ATT_A  = "<img src='images/icone/icone_degat_attaque.gif' alt='Dégâts en attaque :' title='Dégâts en attaque :' height='18' style='vertical-align:middle'>";
    var IMG_DEF_A  = "<img src='images/icone/icone_degat_defense.gif' alt='Dégâts en défense :' title='Dégâts en défense :' height='18' style='vertical-align:middle'>";
    class CalculArmee {
        static formater(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
        static sommeStat(unites, tab){ return unites.reduce(function(acc, v, i){ return acc + v * tab[i]; }, 0); }
        static sommeUnites(unites){ return unites.reduce(function(acc, v){ return acc + Math.ceil(v); }, 0); }
        static tempsPonte(unites, tdp){ return unites.reduce(function(acc, v, i){ return acc + v * TEMPS_UNITE[i] * Math.pow(0.9, tdp); }, 0); }
        static consommation(unites, lieu){ return sommeStat(unites, COUT_UNITE) * 0.05 * lieu; }
        static vieTotale(unites, bouclier, lieu, niveauLieu){
            var base = sommeStat(unites, VIE_UNITE), v = base + Math.round(base * bouclier / 10);
            if (lieu == 1) v += Math.round(base * ((niveauLieu + 2) / 20));        // Dome
            else if (lieu == 2) v += Math.round(base * (((niveauLieu + 2) * 3) / 20)); // Loge
            return v;
        }
        static statTotale(unites, tab, armes){ var base = sommeStat(unites, tab); return base + Math.round(base * armes / 10); }
        static dureeCourte(sec){
            sec = Math.floor(sec);
            if (!(sec > 0)) return "0 sec";
            var a = Math.floor(sec / 31556952); sec -= a * 31556952;
            var j = Math.floor(sec / 86400);    sec -= j * 86400;
            var h = Math.floor(sec / 3600);     sec -= h * 3600;
            var m = Math.floor(sec / 60);       sec -= m * 60;
            var p = [];
            if (a) p.push(a + "A"); if (j) p.push(j + "J"); if (h) p.push(h + "h"); if (m) p.push(m + "m"); if (sec) p.push(sec + "s");
            if (p.length > 4) return p.slice(0, p.length - 3).join(" ");
            if (p.length > 3) return p.slice(0, p.length - 2).join(" ");
            if (p.length > 2) return p.slice(0, p.length - 1).join(" ");
            return p.join(" ");
        }
    }
    const formater = CalculArmee.formater.bind(CalculArmee);
    const sommeStat = CalculArmee.sommeStat.bind(CalculArmee);
    const sommeUnites = CalculArmee.sommeUnites.bind(CalculArmee);
    const tempsPonte = CalculArmee.tempsPonte.bind(CalculArmee);
    const consommation = CalculArmee.consommation.bind(CalculArmee);
    const vieTotale = CalculArmee.vieTotale.bind(CalculArmee);
    const statTotale = CalculArmee.statTotale.bind(CalculArmee);
    const dureeCourte = CalculArmee.dureeCourte.bind(CalculArmee);
    /* Duree facon Outiiil : "3015193A 197J" (annees de 365,2425 j, on garde au plus les 2 plus grosses unites) */
    function lireNiveauxPage(url){
        return fetch(location.origin + url, {credentials: "same-origin"}).then(function(r){ return r.text(); }).then(function(html){
            var doc = new DOMParser().parseFromString(html, "text/html");
            return Array.prototype.map.call(doc.querySelectorAll(".ligneAmelioration"), function(el){
                var n = el.querySelector(".niveau_amelioration"), m = n && n.textContent.match(/(\d+)/);
                return m ? parseInt(m[1], 10) : 0;
            });
        });
    }
    function lireNiveaux(){
        var cle = "fz_chasseurs_niveaux";
        try{
            var c = JSON.parse(localStorage.getItem(cle));
            if (c && Date.now() - c.t < 600000 && c.constr && c.rech) return Promise.resolve(c);
        }catch(e){}
        return Promise.all([lireNiveauxPage("/construction.php"), lireNiveauxPage("/laboratoire.php")]).then(function(r){
            var res = {t: Date.now(), constr: r[0], rech: r[1]};
            try{ localStorage.setItem(cle, JSON.stringify(res)); }catch(e){}
            return res;
        });
    }
    function pageArmee(){
        var rows = Array.prototype.slice.call(document.querySelectorAll(".simulateur tr[align=center]"), 0, 14);
        if (rows.length < 14 || document.getElementById("fz_statsArmee")) return;
        var tdc = [], dome = [], loge = [];
        rows.forEach(function(tr, i){
            var tds = Array.prototype.slice.call(tr.children);
            var sp = tr.querySelector("td:nth-child(3) span");
            tdc[i] = sp ? nombre(sp.textContent) : 0;
            var d = 0;
            tds.slice(3, tds.length - 2).forEach(function(td){ var v = nombre(td.textContent); if (v) d = v; });
            dome[i] = d;
            loge[i] = tds.length >= 2 ? nombre(tds[tds.length - 2].textContent) : 0;
        });
        /* 1. Total dans le titre */
        var h3 = document.querySelector("h3");
        if (h3 && !h3.getAttribute("data-fz-total")){
            h3.setAttribute("data-fz-total", "1");
            h3.appendChild(document.createTextNode(" (" + formater(sommeUnites(tdc) + sommeUnites(dome) + sommeUnites(loge)) + ")"));
        }
        /* 2. Lignes de stats */
        var plus = document.querySelector("#menuComptePlus a.boutonStatJoueur");
        var estPlus = plus && plus.textContent.trim() == "Stat";
        var texte = (document.querySelector(".simulateur") || document.body).textContent;
        var mD = texte.match(/D[ôo]me\s*\((\d+)\)/i), mL = texte.match(/Loge\s*\((\d+)\)/i);
        var nivDome = mD ? parseInt(mD[1], 10) : 0, nivLoge = mL ? parseInt(mL[1], 10) : 0;
        lireNiveaux().then(function(n){
            if (document.getElementById("fz_statsArmee")) return;
            var bouclier = n.rech[1] || 0, armes = n.rech[2] || 0, tdp = (n.constr[3] || 0) + (n.constr[4] || 0) + (n.rech[0] || 0);
            var dernier = rows[rows.length - 1];
            function ligne(html, cache){
                var tr = document.createElement("tr");
                tr.setAttribute("align", "center");
                tr.className = "fz_statsArmee";
                if (cache) tr.style.display = "none";
                tr.innerHTML = html;
                dernier.parentNode.insertBefore(tr, dernier.nextSibling);
                dernier = tr;
                return tr;
            }
            function bloc(titre, img, calcAB, calcHB){
                var ab = ligne("<td>" + titre + " (AB)</td>" + [0, 1, 2].map(function(l){ return "<td colspan=3>" + img + " " + formater(calcAB(l)) + "</td>"; }).join(""));
                var hb = ligne("<td>" + titre + " (HB)</td>" + [0, 1, 2].map(function(l){ return "<td colspan=3>" + img + " " + formater(calcHB(l)) + "</td>"; }).join(""), true);
                [ab, hb].forEach(function(tr){ tr.style.cursor = "pointer"; tr.addEventListener("click", function(){
                    ab.style.display = ab.style.display == "none" ? "" : "none";
                    hb.style.display = hb.style.display == "none" ? "" : "none";
                }); });
            }
            var arm = [tdc, dome, loge], niv = [0, nivDome, nivLoge];
            if (!estPlus){
                bloc("Vie", IMG_VIE, function(l){ return vieTotale(arm[l], bouclier, l, niv[l]); }, function(l){ return sommeStat(arm[l], VIE_UNITE); });
                bloc("Dégâts en Attaque", IMG_ATT_A, function(l){ return statTotale(arm[l], ATT_UNITE, armes); }, function(l){ return sommeStat(arm[l], ATT_UNITE); });
                bloc("Dégâts en Défense", IMG_DEF_A, function(l){ return statTotale(arm[l], DEF_UNITE, armes); }, function(l){ return sommeStat(arm[l], DEF_UNITE); });
                ligne("<td>Consommation Journalière</td>" + [0, 1, 2].map(function(l){ return "<td colspan=3>" + IMG_POMME + " " + formater(consommation(arm[l], l + 1)) + "</td>"; }).join(""));
            }
            var tous = tdc.map(function(v, i){ return v + dome[i] + loge[i]; });
            var tr = ligne("<td colspan=10>Temps <span style='font-weight:bold' title='Hall Of Fame'>HOF : " + dureeCourte(tempsPonte(tous, 0))
                + "</span>, Temps relatif : <span style='font-weight:bold'>" + dureeCourte(tempsPonte(tous, tdp)) + "</span></td>");
            tr.id = "fz_statsArmee";
            tr.removeAttribute("align");
        }).catch(function(e){ console.error("Chasseurs : stats armée", e); });

    }
    /* ---------------- Page Attaquer : Synchroniser / Sonder / Lanceur de Flood (reprise d'Outiiil) ----------------
    Page : ennemie.php?Attaquer=ID
    - Boutons Synchroniser et Sonder : attend la seconde 00 de l'arrivee (rapport de combat a la minute pile)
    - Heure de retour de l'armee (+ heure du RC arrondie a la minute)
    - Lanceur de Flood : methodes Standard / Optimisee / Uniforme / Degressive, antisonde, "Supp." (place le reste)
    Aucune dependance : pas besoin d'Outiiil ni de jQuery. Si Outiiil est actif sur la page, on ne fait rien. */
    class CalculFlood {
        static pad2(n){ return (n < 10 ? "0" : "") + n; }
        static dateCourte(d, secondes){
            return d.getDate() + " " + MOIS_FR[d.getMonth()] + " à " + pad2(d.getHours()) + "h" + pad2(d.getMinutes()) + (secondes ? "m" + pad2(d.getSeconds()) + "s" : "");
        }
        static dateRC(sec){   /* arrondi a la minute superieure, comme Outiiil */
            var d = new Date(Date.now() + sec * 1000 + 60000); d.setSeconds(0, 0); return dateCourte(d, false);
        }
        static dureeComplete(sec){
            sec = Math.floor(sec);
            if (!(sec > 0)) return "0 sec";
            var a = Math.floor(sec / 31556952); sec -= a * 31556952;
            var j = Math.floor(sec / 86400);    sec -= j * 86400;
            var h = Math.floor(sec / 3600);     sec -= h * 3600;
            var m = Math.floor(sec / 60);       sec -= m * 60;
            var p = [];
            if (a) p.push(a + "A"); if (j) p.push(j + "J"); if (h) p.push(h + "h"); if (m) p.push(m + "m"); if (sec) p.push(sec + "s");
            return p.join(" ");
        }
        static tempsTrajet(vitesseAttaque, a, b){
            var dist = Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
            return Math.ceil(Math.pow(0.9, vitesseAttaque) * 637200 * (1 - Math.exp(-(dist / 350))));
        }
        static attenteSynchro(trajet){ return 60 - (new Date(Date.now() + trajet * 1000).getSeconds() % 60); }
        static attaqueAutorisee(attaquant, cible) {
            return attaquant >= Math.floor(cible / 3) + 1
                && attaquant <= cible * 2;
        }
        static simulerFlood(unites, tdcAtt, tdcCible, methode, attaques, tdcUniforme, reste, indSupp){
            var floods = [], d = {att: tdcAtt, cible: tdcCible, unite: sommeUnites(unites), reste: reste};
            function poser(prise, priseMax) { if (!attaqueAutorisee(d.att, d.cible)) { return false; } floods.push(prise); d.att += priseMax; d.cible -= priseMax; d.unite -= prise; d.reste--; return true; } /* antisonde (toujours presente pour garder l'ordre) */
            if (attaques[0]){
                var pm = Math.min(attaques[0], Math.floor(d.cible * 0.2));
                d.att += pm; d.cible -= pm; d.unite -= attaques[0]; d.reste--;
            }
            floods.push(attaques[0]);
            if (d.unite > 0){
                var prise, i, n;
                if (methode == 0){          /* standard : valeurs saisies */
                    for (i = 1; i < attaques.length; i++){
                        prise = Math.min(d.unite, attaques[i]);
                        poser(prise, Math.min(prise, Math.floor(d.cible * 0.2)));
                        if (d.unite <= 0 || d.reste == 0) break;
                    }
                }else if (methode == 1){    /* optimisee : -20% -20% -20% puis limite puis dernier */
                    while(d.att < Math.floor(d.cible * 1.4) && d.reste > 0){
                        prise = Math.min(d.unite, Math.floor(d.cible * 0.2));
                        if (!poser(prise, prise)) break;
                        if (d.unite <= 0) break;
                    }
                    if (d.unite > 0 && d.reste > 1){
                        var limite = Math.floor((d.cible * 2 - d.att) / 3) - 1;
                        limite = limite && d.unite >= limite ? limite : d.unite;
                        poser(limite, limite);
                    }
                    if (d.unite > 0 && d.reste > 0){
                        prise = Math.min(d.unite, Math.floor(d.cible * 0.2));
                        poser(prise, prise);
                    }
                }else if (methode == 2){    /* uniforme */
                    for (i = 0, n = d.reste; i < n; i++){
                        prise = Math.min(d.unite, tdcUniforme);
                        poser(prise, Math.min(prise, Math.floor(d.cible * 0.2)));
                        if (d.unite <= 0) break;
                    }
                }else if (methode == 3){    /* degressive */
                    for (i = 0, n = d.reste; i < n; i++){
                        prise = Math.min(d.unite, Math.floor(d.cible * 0.2));
                        poser(prise, prise);
                        if (d.unite <= 0) break;
                    }
                }
            }
            /* unites restantes placees sur l'attaque cochee */
            if (indSupp > 0 && d.unite > 0 && indSupp < floods.length) floods[indSupp] += d.unite;
            return floods;
        }
        static repartirFlood(unites, floods){
            var dispo = unites.slice(), rep = [];
            floods.forEach(function(f, i){
                var reste = f; rep[i] = [];
                for (var j = 0; j < 14; j++){
                    var t = (reste > 0 && dispo[j] > 0) ? Math.min(dispo[j], reste) : 0;
                    rep[i][j] = t; reste -= t; dispo[j] -= t;
                }
            });
            return rep;
        }
    }
    const pad2 = CalculFlood.pad2.bind(CalculFlood);
    const dateCourte = CalculFlood.dateCourte.bind(CalculFlood);
    const dateRC = CalculFlood.dateRC.bind(CalculFlood);
    const dureeComplete = CalculFlood.dureeComplete.bind(CalculFlood);
    const tempsTrajet = CalculFlood.tempsTrajet.bind(CalculFlood);
    const attenteSynchro = CalculFlood.attenteSynchro.bind(CalculFlood);
    const attaqueAutorisee = CalculFlood.attaqueAutorisee.bind(CalculFlood);
    const simulerFlood = CalculFlood.simulerFlood.bind(CalculFlood);
    const repartirFlood = CalculFlood.repartirFlood.bind(CalculFlood);
    /* --- Simulation de flood (fonctions pures, reprises d'Outiiil) ---
    unites : tableau de 14 quantites dans l'ordre interne (voir ORDRE_POST)
    attaques[0] = antisonde, puis les attaques saisies (utilisees seulement par la methode Standard) */
    /* --- Profils (position + terrain) --- */
    class ProfilsFourmizzz {
        static extraireProfil(html){
            var doc = new DOMParser().parseFromString(html, "text/html");
            var lien = doc.querySelector(".boite_membre a[href^='carte2.php?']") || doc.querySelector("a[href*='carte2.php']");
            var m = lien && lien.textContent.match(/x\s*=\s*(\d+)\D+?y\s*=\s*(\d+)/);
            if (!m && lien) m = (lien.getAttribute("href") || "").match(/x=(\d+)\D+?y=(\d+)/);
            if (!m) m = doc.body.textContent.match(/x\s*=\s*(\d+)\s*et\s*y\s*=\s*(\d+)/i);
            if (!m) m = html.match(/x\s*=\s*(\d+)\s*(?:et|&|&)\s*y\s*=\s*(\d+)/i);
            if (!m) return null;
            var tds = doc.querySelectorAll(".tableau_score tr");
            var tdTer = tds[1] && tds[1].querySelectorAll("td")[1];
            var com = doc.querySelector("a[href^='commerce.php?ID=']"), idm = com && com.getAttribute("href").match(/\d+/);
            return {x: parseInt(m[1], 10), y: parseInt(m[2], 10), terrain: tdTer ? nombre(tdTer.textContent) : 0, id: idm ? idm[0] : null};
        }
        static lireProfil(pseudo){
            return fetch(location.origin + "/Membre.php?Pseudo=" + encodeURIComponent(pseudo), {credentials: "same-origin"}).then(function(r){ return r.text(); }).then(function(html){
                if (html.indexOf("Aucun joueurs avec le pseudo") >= 0) throw "profil";
                var p = extraireProfil(html);
                if (!p) throw "profil";
                return p;
            });
        }
        static lireMaPosition(){
            var cle = "fz_chasseurs_moi";
            try{
                var c = JSON.parse(localStorage.getItem(cle));
                if (c && c.pseudo === MOI && typeof c.x == "number" && typeof c.y == "number") return Promise.resolve(c);
            }catch(e){}
            function sauver(p){
                var res = {pseudo: MOI, x: p.x, y: p.y};
                try{ localStorage.setItem(cle, JSON.stringify(res)); }catch(e){}
                return res;
            }
            return lireProfil(MOI).then(sauver).catch(function(){
                /* secours 1 : profil sans parametre, secours 2 : donnees d'Outiiil, secours 3 : saisie manuelle */
                return fetch(location.origin + "/Membre.php", {credentials: "same-origin"}).then(function(r){ return r.text(); }).then(function(h){
                    var p = extraireProfil(h);
                    if (!p) throw "profil";
                    return sauver(p);
                });
            }).catch(function(){
                try{
                    var o = JSON.parse(localStorage.getItem("outiiil_joueur"));
                    if (o && typeof o.x == "number" && typeof o.y == "number") return sauver(o);
                }catch(e){}
                var saisie = prompt("Chasseurs : position de votre compte introuvable.\nEntrez-la sous la forme x,y (ex : 120,345). Elle sera mémorisée.");
                var m = saisie && saisie.match(/(\d+)\D+(\d+)/);
                if (!m) throw "profil";
                return sauver({x: parseInt(m[1], 10), y: parseInt(m[2], 10)});
            });
        }
    }
    const extraireProfil = ProfilsFourmizzz.extraireProfil.bind(ProfilsFourmizzz);
    const lireProfil = ProfilsFourmizzz.lireProfil.bind(ProfilsFourmizzz);
    const lireMaPosition = ProfilsFourmizzz.lireMaPosition.bind(ProfilsFourmizzz);
    function pageAttaquer(){
        function erreur(msg){
            console.error("Chasseurs : page attaque -", msg);
            var d = document.createElement("div");
            d.style.cssText = "color:#a94442;background:#f2dede;font:12px Arial,sans-serif;padding:4px 8px;margin:4px;text-align:center";
            d.textContent = "Chasseurs (flood) : " + msg;
            var c = document.getElementById("centre") || document.body;
            c.insertBefore(d, c.firstChild);
        }
        if (document.getElementById("o_btnSynchro") || document.getElementById("o_prepaFlood") || document.getElementById("fz_prepaFlood")){
            if (!document.getElementById("fz_prepaFlood")) erreur("Outiiil est actif sur cette page : désactivez-le pour utiliser le lanceur de ce script.");
            return;
        }
        var tab = document.getElementById("tabChoixArmee"), form = document.getElementById("formulaireChoixArmee");
        var champCible = document.querySelector("input[name=pseudoCible]");
        var btn = document.querySelector("input[name='ChoixArmee']");
        var simulateur = document.querySelector(".simulateur");
        var manque = [!tab && "#tabChoixArmee", !form && "#formulaireChoixArmee", !champCible && "pseudoCible", !btn && "bouton ChoixArmee", !simulateur && ".simulateur"].filter(Boolean);
        if (manque.length){ erreur("éléments introuvables : " + manque.join(", ")); return; }
        var pseudoCible = champCible.value;
        var champUnite = function(i){ return document.getElementById("unite" + i); };
        /* armee dans l'ordre interne */
        function lireArmee(){
            return ORDRE_POST.map(function(p){ var el = champUnite(p); return el ? nombre(el.value) : 0; });
        }
        var armee = lireArmee();
        /* nombre d'attaques encore possibles (vitesse d'attaque + 1 - attaques deja en route) */
        var enRoute = (document.getElementById("centre") || document.body).textContent.split(/- Vous allez attaquer|- Des renforts arrivent/g).length;
        Promise.all([
            lireNiveaux().catch(function(){ return {rech: []}; }),
            lireMaPosition().catch(function(){ throw "position de votre compte introuvable (profil)"; }),
            lireProfil(pseudoCible).catch(function(){ throw "profil de la cible introuvable (" + pseudoCible + ")"; })
        ]).then(function(r){
            if (document.getElementById("o_prepaFlood") || document.getElementById("o_btnSynchro") || document.getElementById("fz_prepaFlood")){
                erreur("Outiiil est actif sur cette page : désactivez-le pour utiliser le lanceur de ce script.");
                return;
            }
            construireAttaque(r[0].rech[6] || 0, r[1], r[2], pseudoCible, armee, lireArmee, champUnite, btn, form, simulateur, enRoute);
        }).catch(function(e){ erreur(typeof e == "string" ? e : "erreur " + (e && e.message || e)); });
    }
    function construireAttaque(va, moi, cible, pseudoCible, armee, lireArmee, champUnite, btn, form, simulateur, enRoute){
        var nbAttaque = va + 2 - enRoute;                      // nombre d'etapes possibles + 1 (rang 0 = antisonde)
        var trajet = tempsTrajet(va, moi, cible);
        var mienTdc = nombre((document.getElementById("quantite_tdc") || {}).textContent);
        var idCible = (location.search.match(/Attaquer=(\d+)/) || [])[1] || cible.id;
        var methodeInit = METHODE_FLOOD_DEFAUT;
        /* ---- styles ---- */
        var st = document.createElement("style");
        st.textContent = "#fz_btnSynchro,#fz_btnLancer{display:inline-block}#fz_btnLancer{float:right}"
            + ".fz_btn{cursor:pointer;font-size:1.1em;padding:6px 20px;border:0;transition:box-shadow .5s ease-in-out}.fz_btn:hover{box-shadow:inset 0 0 10px 0 #aba}"
            + ".fz_ok{color:#3c763d;background:#dff0d8}.fz_ko{color:#a94442;background:#f2dede}.fz_info{color:#31708f;background:#d9edf7}"
            + "#fz_synchro{margin-top:10px}#fz_sonder{margin-left:10px}"
            + "#fz_simulationFlood{width:100%;border-collapse:collapse}#fz_simulationFlood tr{height:22px}#fz_simulationFlood input,#fz_simulationFlood select{max-width:100%;box-sizing:border-box}"
            + "#fz_simulationFlood input[type=number]{width:100%;min-width:0}.fz_lien{text-decoration:underline;cursor:pointer}"
            + "#fz_simulationFlood tr.fz_vert td{color:green!important}#fz_simulationFlood tr.fz_rouge td{color:#c5130f!important}"
            + "#fz_msgFlood{font-size:.9em;color:#a94442;min-height:1em}";
        document.head.appendChild(st);
        /* ---- Synchroniser / Sonder + heure de retour ---- */
        var parent = btn.parentNode;
        if (parent && /^(P|CENTER|DIV)$/.test(parent.tagName) && parent !== form && parent.querySelectorAll("input[type=text],textarea,select").length == 0){
            while(parent.firstChild) parent.parentNode.insertBefore(parent.firstChild, parent);   // equivalent de jQuery unwrap
            parent.parentNode.removeChild(parent);
        }
        var wrapLancer = document.createElement("div");
        wrapLancer.id = "fz_btnLancer";
        btn.parentNode.insertBefore(wrapLancer, btn);
        wrapLancer.appendChild(btn);
        var wrapSynchro = document.createElement("div");
        wrapSynchro.id = "fz_btnSynchro";
        wrapSynchro.innerHTML = '<button id="fz_synchro" type="button" class="fz_btn fz_info">Synchroniser</button><button id="fz_sonder" type="button" class="fz_btn fz_ko">Sonder</button>';
        wrapLancer.parentNode.insertBefore(wrapSynchro, wrapLancer);
        var retour = document.createElement("p");
        retour.className = "centre reduce ligne_paire";
        retour.style.textAlign = "center";
        retour.innerHTML = 'Votre armée rentrera le <span id="fz_retourArmee" class="gras" style="font-weight:bold"></span> (RC : <span id="fz_retourArmeeRC" class="gras" style="font-weight:bold"></span>).';
        wrapLancer.parentNode.insertBefore(retour, wrapLancer.nextSibling);
        function majRetour(){
            document.getElementById("fz_retourArmee").textContent = dateCourte(new Date(Date.now() + trajet * 1000), true);
            document.getElementById("fz_retourArmeeRC").textContent = dateRC(trajet);
        }
        majRetour(); setInterval(majRetour, 1000);
        var synchroEnCours = false;
        function lancerSynchro(attente){
            if (synchroEnCours) return;
            synchroEnCours = true;
            var fs = form.querySelectorAll("fieldset")[1] || form;
            var p = document.createElement("p");
            p.style.textAlign = "center";
            p.innerHTML = "Synchronisation en cours, veuillez attendre : <span id='fz_decSync'></span>.";
            fs.appendChild(p);
            var reste = attente;
            (function tick(){
                document.getElementById("fz_decSync").textContent = dureeComplete(reste);
                if (reste-- > 0) setTimeout(tick, 1000);
            })();
            setTimeout(function(){ btn.click(); }, attente * 1000);
        }
        document.getElementById("fz_synchro").addEventListener("click", function(e){
            e.preventDefault();
            lancerSynchro(attenteSynchro(trajet));
        });
        document.getElementById("fz_sonder").addEventListener("click", function(e){
            e.preventDefault();
            var premiere = true, lieu = document.getElementById("lieu");
            if (lieu) lieu.value = 3;
            for (var i = 1; i < 15; i++){
                var el = champUnite(i);
                if (el){ el.value = premiere ? UNITE_SONDE : 0; premiere = false; }
            }
            lancerSynchro(attenteSynchro(trajet));
        });
        /* ---- Lanceur de Flood ---- */
        var opts = NOMS_METHODE.map(function(n, i){ return "<option value='" + i + "'" + (i == methodeInit ? " selected" : "") + ">" + n + "</option>"; }).join("");
        var fs = document.createElement("fieldset");
        fs.id = "fz_prepaFlood";
        fs.style.textAlign = "center";
        fs.innerHTML = "<legend><span class='titre'>Lanceur de Flood</span></legend>"
            + "<table id='fz_simulationFlood' cellspacing=0>"
            + "<tr class='gras' style='font-weight:bold'><td>Etape</td><td>Troupes</td><td>Supp.*</td><td>Mon Terrain</td><td id='fz_nomCible'></td></tr>"
            + "<tr><td><select id='fz_methodeFlood'>" + opts + "</select></td><td colspan='2'></td>"
            +   "<td><input type='number' min='0' step='1' inputmode='numeric' id='fz_floodTDCA' value='" + mienTdc + "'/></td>"
            +   "<td><input type='number' min='0' step='1' inputmode='numeric' id='fz_floodTDCB' value='" + cible.terrain + "'/></td></tr>"
            + "<tr><td>Antisonde (<span id='fz_pourcent0'>0</span>%)</td><td><input type='number' min='0' step='1' inputmode='numeric' id='fz_floodAntiSonde' value='0'/></td><td></td>"
            +   "<td id='fz_a0'>" + formater(mienTdc) + "</td><td id='fz_b0'>" + formater(cible.terrain) + "</td></tr>"
            + "<tr class='gras reduce'><td colspan='3'></td><td><span id='fz_supprimeAttaque' class='fz_lien'>Supprimer une attaque</span></td><td><span id='fz_ajouteAttaque' class='fz_lien'>Ajouter une attaque</span></td></tr>"
            + "</table>"
            + "<button id='fz_lanceFlood' type='button' class='fz_btn fz_ok' style='margin-top:15px'>Flooder</button>"
            + "<p class='reduce' style='text-align:left;font-size:.9em'>* : place les unités restantes sur l'attaque selectionnée.</p>"
            + "<div id='fz_msgFlood'></div>";
        simulateur.appendChild(fs);
        document.getElementById("fz_nomCible").textContent = pseudoCible + " (" + dureeComplete(trajet) + ")";
        var table = document.getElementById("fz_simulationFlood");
        function nbLignesAttaque(){ return table.querySelectorAll("input[id^='fz_attaque']").length; }
        function zebre(){
            Array.prototype.forEach.call(table.rows, function(tr, i){ tr.classList.toggle("ligne_paire", i % 2 === 0); });
        }
        function avertir(txt){
            var m = document.getElementById("fz_msgFlood");
            m.textContent = txt;
            setTimeout(function(){ if (m.textContent === txt) m.textContent = ""; }, 3500);
        }
        function val(id){ var el = document.getElementById(id); return el ? Math.max(0, nombre(el.value)) : 0; }
        function methode(){ return document.getElementById("fz_methodeFlood").value; }
        var etat = {floods: [], rep: []};
        function ajouterAttaque(sansSimulation){
            var n = nbLignesAttaque() + 1;
            if (n >= nbAttaque){ avertir("Votre vitesse d'attaque ne vous permet pas d'envoyer plus d'attaques"); return false; }
            var tr = table.insertRow(table.rows.length - 1);
            tr.innerHTML = "<td>Attaque " + n + " (<span id='fz_pourcent" + n + "'>0</span>%)</td>"
                + "<td><input type='number' min='0' step='1' inputmode='numeric' value='0' id='fz_attaque" + n + "'/></td>"
                + "<td><input type='checkbox' id='fz_suppAttaque" + n + "' name='fz_suppAttaque'/></td>"
                + "<td>" + formater(mienTdc) + "</td><td>" + formater(cible.terrain) + "</td>";
            zebre();
            document.getElementById("fz_attaque" + n).addEventListener("input", function(){ preparer(true); });
            document.getElementById("fz_suppAttaque" + n).addEventListener("change", function(e){
                Array.prototype.forEach.call(table.querySelectorAll("input[name='fz_suppAttaque']"), function(c){ if (c !== e.currentTarget) c.checked = false; });
                preparer(false);
            });
            if (sansSimulation !== true && (methode() == "2" || methode() == "3")) preparer(false);
            return true;
        }
        function supprimerAttaque(){
            var n = nbLignesAttaque();
            if (n == 0){ avertir("Vous ne pouvez plus supprimer d'attaque"); return; }
            table.deleteRow(n + 2);   // lignes : titre, methode, antisonde, attaques..., liens
            zebre();
        }
        function preparer(recup){
            var tdcAtt = val("fz_floodTDCA"), tdcCible = val("fz_floodTDCB");
            if (!attaqueAutorisee(tdcAtt, tdcCible)) { etat.floods = []; etat.rep = []; avertir("Cible hors de portée"); return; } var m = methode(), attaques = [val("fz_floodAntiSonde")];
            if (recup || m == "0"){
                for (var i = 1; i < nbAttaque; i++) if (document.getElementById("fz_attaque" + i)) attaques.push(val("fz_attaque" + i));
            }
            var coche = table.querySelector("input[name='fz_suppAttaque']:checked");
            var indSupp = coche ? parseInt(coche.id.replace("fz_suppAttaque", ""), 10) : -1;
            var uniforme = val("fz_attaque1");
            var reste = (m == "2" || m == "3") ? Math.min(nbLignesAttaque(), nbAttaque) : nbAttaque;
            armee = lireArmee();
            var sim = simulerFlood(armee, tdcAtt, tdcCible, m, attaques, uniforme, reste, indSupp);
            etat.floods = sim; etat.rep = repartirFlood(armee, sim);
            /* antisonde */
            var priseMax = Math.floor(tdcCible * 0.2), pct = 0;
            if (sim[0]){
                priseMax = Math.min(sim[0], priseMax);
                pct = Math.round(priseMax * 100 / tdcCible);
                tdcAtt += priseMax; tdcCible -= priseMax;
            }
            document.getElementById("fz_pourcent0").textContent = pct;
            document.getElementById("fz_a0").textContent = formater(tdcAtt);
            document.getElementById("fz_b0").textContent = formater(tdcCible);
            /* attaques */
            for (var k = 1; k < sim.length; k++){
                if (!document.getElementById("fz_attaque" + k) && !ajouterAttaque(true)) break;
                document.getElementById("fz_attaque" + k).value = sim[k];
                pct = 0;
                if (attaqueAutorisee(tdcAtt, tdcCible)) {
                    priseMax = Math.min(sim[k], Math.floor(tdcCible * 0.2));
                    pct = Math.round(priseMax * 100 / tdcCible);
                    tdcAtt += priseMax; tdcCible -= priseMax;
                }
                document.getElementById("fz_pourcent" + k).textContent = pct;
                var tr = table.rows[k + 2];
                tr.cells[3].textContent = formater(tdcAtt);
                tr.cells[4].textContent = formater(tdcCible);
            }
            while(nbLignesAttaque() > Math.max(0, sim.length - 1)) supprimerAttaque();
        }
        for (var i = 1; i < Math.min(4, nbAttaque); i++) ajouterAttaque();
        if (methodeInit != 0) preparer(false);
        document.getElementById("fz_methodeFlood").addEventListener("change", function(e){
            preparer(false);
            var cache = e.currentTarget.value == "1" ? "none" : "";
            document.getElementById("fz_ajouteAttaque").style.display = cache;
            document.getElementById("fz_supprimeAttaque").style.display = cache;
        });
        if (methodeInit == 1){
            document.getElementById("fz_ajouteAttaque").style.display = "none";
            document.getElementById("fz_supprimeAttaque").style.display = "none";
        }
        ["fz_floodTDCA", "fz_floodTDCB", "fz_floodAntiSonde"].forEach(function(id){
            document.getElementById(id).addEventListener("input", function(){ preparer(false); });
        });
        document.getElementById("fz_ajouteAttaque").addEventListener("click", function(){ ajouterAttaque(); });
        document.getElementById("fz_supprimeAttaque").addEventListener("click", supprimerAttaque);
        /* ---- envoi du flood ---- */
        var enCours = false;
        document.getElementById("fz_lanceFlood").addEventListener("click", function(){
            if (enCours) return;
            preparer(true);
            if (!etat.floods.length){ avertir("Cible hors de portée : impossible de lancer le flood"); return; }
            enCours = true;
            var jetons = document.querySelectorAll("#t"), jeton = jetons[jetons.length - 1];
            function envoyer(i){
                if (i >= etat.floods.length){ location.reload(); return; }
                if (!etat.floods[i]){ envoyer(i + 1); return; }
                var p = new URLSearchParams();
                if (jeton) p.set(jeton.getAttribute("name"), jeton.getAttribute("value"));
                p.set("ChoixArmee", "1");
                p.set("lieu", "1");
                p.set("pseudoCible", pseudoCible);
                ORDRE_POST.forEach(function(post, j){ p.set("unite" + post, etat.rep[i][j]); });
                fetch(location.origin + "/ennemie.php?Attaquer=" + idCible, {
                    method: "POST", credentials: "same-origin",
                    headers: {"Content-Type": "application/x-www-form-urlencoded"}, body: p.toString()
                }).then(function(r){ return r.text(); }).then(function(html){
                    var doc = new DOMParser().parseFromString(html, "text/html"), cs = doc.querySelectorAll("center");
                    var ok = cs.length && cs[cs.length - 1].textContent.indexOf("Vos troupes sont en marche") >= 0;
                    table.rows[i + 2].classList.add(ok ? "fz_vert" : "fz_rouge");
                }).catch(function(){
                    table.rows[i + 2].classList.add("fz_rouge");
                }).then(function(){ setTimeout(function(){ envoyer(i + 1); }, 1000); });
            }
            envoyer(0);
        });
    }
    /* ---------------- fin page Attaquer ---------------- */
    if (/\/armee\.php$/i.test(location.pathname)){ pageArmee(); return; }
    if (/\/ennemie\.php$/i.test(location.pathname) && /Attaquer|annuler/.test(location.search)){ pageAttaquer(); return; }
    /* Page Membres uniquement */
    if (location.pathname !== "/alliance.php" || location.search.indexOf("Membres") < 0) return;
    function actif (){ return TOUJOURS || location.hash === "#chasseurs"; }
    var donnees = null, tColor = null;
    /* ---------------- Epees bleues / rouges (reprise d'Outiiil) ----------------
    Rouge (colonne apres le terrain)  : je peux attaquer ce joueur (terrain entre 50% et 300% du mien)
    Bleue (colonne avant le terrain)  : ce joueur peut m'attaquer
    Sans effet si compte Plus (le jeu les affiche deja) ou si la case contient deja une icone. */
    var IMG_ATT = "<img src='images/icone/icone_degat_attaque.gif' alt='Dégâts en attaque :' title='Dégâts en attaque :' height='18' style='vertical-align:middle'>";
    var IMG_DEF = "<img src='images/icone/icone_degat_defense.gif' alt='Dégâts en défense :' title='Dégâts en défense :' height='18' style='vertical-align:middle'>";
    function nombre(t){ return parseInt(String(t).replace(/\D/g, ""), 10) || 0; }
    function ajouterEpees(){
        var table = document.getElementById("tabMembresAlliance");
        var tdc = document.getElementById("quantite_tdc");
        if (!table || !tdc) return;
        var cp = document.querySelector("#menuComptePlus a.boutonStatJoueur");
        if (cp && cp.textContent.trim() == "Stat") return;
        var mien = nombre(tdc.textContent);
        if (!mien) return;
        Array.prototype.forEach.call(table.querySelectorAll("tr"), function(tr){
            if (tr.getAttribute("data-fz-epees")) return;
            var a = tr.querySelector("a[href^='Membre.php?Pseudo=']");
            if (!a) return;
            var tdPseudo = a.closest("td");
            if (!tdPseudo) return;
            var i = tdPseudo.cellIndex;
            var tdDef = tr.cells[i + 1], tdTer = tr.cells[i + 2], tdAtt = tr.cells[i + 3];
            if (!tdDef || !tdTer || !tdAtt) return;
            tr.setAttribute("data-fz-epees", "1");
            if (a.textContent.trim().toLowerCase() == MOI.toLowerCase()) return;
            var t = nombre(tdTer.textContent);
            if (!t) return;
            if (t >= mien * 0.5 + 1 && t <= mien * 3 - 1 && !tdAtt.querySelector("img")) tdAtt.innerHTML = IMG_ATT;
            if (t * 0.5 + 1 <= mien && t * 3 - 1 >= mien && !tdDef.querySelector("img")) tdDef.innerHTML = IMG_DEF;
        });
    }
    /* ---------------- fin epees ---------------- */
    function lireSujet(){
        var corps = "xajax=callGetTopic&xajaxargs%5B%5D=" + encodeURIComponent(ID_SUJET) + "&xajaxr=" + Date.now();
        return fetch(location.origin + "/alliance.php?forum_menu", {
            method: "POST", credentials: "same-origin",
            headers: {"Content-Type": "application/x-www-form-urlencoded"},
            body: corps
        }).then(function(r){ return r.text(); }).then(function(brut){
            var html = brut;
            try{
                var xml = new DOMParser().parseFromString(brut, "text/xml");
                var cmds = xml.getElementsByTagName("cmd");
                if (cmds.length){
                    html = "";
                    for (var i = 0; i < cmds.length; i++) html += cmds[i].textContent;
                }
            }catch(e){}
            if (html.indexOf("Vous n'avez pas accès à ce forum.") >= 0) throw "acces";
            var doc = new DOMParser().parseFromString(html, "text/html");
            var msgs = Array.prototype.slice.call(doc.querySelectorAll(".messageForum")).reverse();
            for (var k = 0; k < msgs.length; k++){
                var c = msgs[k].cloneNode(true);
                Array.prototype.forEach.call(c.querySelectorAll("br"), function(b){ b.replaceWith("\n"); });
                Array.prototype.forEach.call(c.querySelectorAll("p,div,li"), function(b){ b.append("\n"); });
                var r = analyser(c.textContent);
                if (r.file.length + r.retours.length > 0) return r;
            }
            throw "vide";
        });
    }
    function colorier(){
        if (!donnees || !actif ()) return;
        var table = document.getElementById("tabMembresAlliance");
        if (!table) return;
        var c = classer(donnees, MOI);
        Array.prototype.forEach.call(table.querySelectorAll("tr"), function(tr){
            var a = tr.querySelector("a[href^='Membre.php?Pseudo=']");
            if (!a) return;
            var p = a.textContent.trim().toLowerCase();
            var cellulePseudo = a.closest("td");
            if (cellulePseudo) {
                var etiquette = cellulePseudo.querySelector(".fz_rangChasseurs");
                var numero = c.rangs[p];
                if (numero) {
                    if (!etiquette) {
                        etiquette = document.createElement("span");
                        etiquette.className = "fz_rangChasseurs";
                        cellulePseudo.insertBefore(etiquette, a);
                    }
                    var libelle = "[" + numero + "] ";
                    if (etiquette.textContent !== libelle) etiquette.textContent = libelle;
                } else if (etiquette) {
                    etiquette.remove();
                }
            }
            var couleur = c.rouge[p] ? COULEUR_ROUGE : (c.vert[p] ? COULEUR_VERT : "");
            Array.prototype.forEach.call(tr.children, function(td){
                if (couleur) {
                    if (td.style.getPropertyValue("background-color") !== couleur || td.style.getPropertyPriority("background-color") !== "important") td.style.setProperty("background-color", couleur, "important");
                } else if (td.style.getPropertyValue("background-color")) {
                    td.style.removeProperty("background-color");
                }
            });
            var titre = c.rouge[p] ? "Rentré de chasse" : (c.vert[p] ? "Retour avant le mien" : "");
            if (tr.title !== titre) tr.title = titre;
        });
        if (!document.getElementById("fz_legendeChasseurs")){
            var d = document.createElement("div");
            d.id = "fz_legendeChasseurs";
            d.style.cssText = "font:12px/1.3 Arial,sans-serif;font-weight:normal;text-align:left;margin:4px 0;display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-start;max-width:100%;";
            var S = "font:15px/1.3 Arial,sans-serif;padding:2px 6px;border-radius:3px;";
            d.innerHTML = '<span style="background:' + COULEUR_ROUGE + ';' + S + '">Rentré de chasse</span>'
                + '<span style="background:' + COULEUR_VERT + ';' + S + '">Retour avant le mien</span>';
            var titreMembres = Array.prototype.find.call(document.querySelectorAll(".simulateur h2"), function(h){ return h.textContent.trim().indexOf("Les membres de l") === 0; });
            if (titreMembres) titreMembres.insertAdjacentElement("afterend", d);
            else table.parentNode.insertBefore(d, table);
        }
        construireMultifloodChasseurs(donnees);
    }

    /* ==================== DEBUT BLOC MULTIFLOOD CHASSEURS (EXTRACTION FACILE) ==================== */
    function extraireMembresTableauMultiflood() {
        var map = {};
        var table = document.getElementById("tabMembresAlliance");
        if (!table) return map;
        Array.prototype.forEach.call(table.querySelectorAll("tr"), function (tr) {
            var a = tr.querySelector("a[href^='Membre.php?Pseudo=']");
            if (!a) return;
            var pseudo = a.textContent.trim();
            var cle = pseudo.toLowerCase();
            var tdPseudo = a.closest("td");
            var idx = tdPseudo ? tdPseudo.cellIndex : -1;
            var tdTer = (idx >= 0 && tr.cells[idx + 2]) ? tr.cells[idx + 2] : null;
            var lienAtt = tr.querySelector("a[href*='Attaquer=']");
            var idAtt = lienAtt ? (lienAtt.getAttribute("href").match(/Attaquer=(\d+)/) || [])[1] : null;
            var terVal = tdTer ? nombre(tdTer.textContent) : 0;
            map[cle] = {
                pseudo: pseudo,
                cle: cle,
                terrain: terVal,
                idAttaque: idAtt || null
            };
        });
        return map;
    }

    function simulerPriseMultiflood(tdcAtt, tdcCible, methode) {
        if (!attaqueAutorisee(tdcAtt, tdcCible)) return { ok: false, prise: 0, newAtt: tdcAtt, newCible: tdcCible };
        var priseMax = Math.floor(tdcCible * 0.2);
        var prise = (methode == 2) ? Math.min(priseMax, Math.max(0, Math.floor(priseMax * 0.5))) : priseMax;
        return {
            ok: true,
            prise: prise,
            newAtt: tdcAtt + prise,
            newCible: Math.max(0, tdcCible - prise)
        };
    }

    function evaluerSequenceMultiflood(ciblesSelectionnees, tdcDepart, methode) {
        var ordonnees = ciblesSelectionnees.slice().sort(function (a, b) {
            return a.trajetSec - b.trajetSec;
        });
        var curAtt = tdcDepart;
        var etats = {};
        var precedent = null;

        ordonnees.forEach(function (c) {
            var enPortee = attaqueAutorisee(curAtt, c.terrain);
            if (!enPortee) {
                etats[c.cle] = {
                    valide: false,
                    raison: precedent
                        ? ("Plus à portée après " + precedent + " (mon TdC : " + formater(curAtt) + " / cible : " + formater(c.terrain) + ")")
                        : ("Hors de portée (mon TdC : " + formater(curAtt) + " / cible : " + formater(c.terrain) + ")")
                };
                return;
            }
            var sim = simulerPriseMultiflood(curAtt, c.terrain, methode);
            etats[c.cle] = {
                valide: true,
                raison: "À portée (TdC estimé après : " + formater(sim.newAtt) + ")",
                tdcApres: sim.newAtt
            };
            curAtt = sim.newAtt;
            precedent = c.pseudo;
        });

        return { etats: etats, ordonnees: ordonnees };
    }

    function lireVitesseAttaqueMultiflood() {
        var cleCache = "fz_chasseurs_va";
        try {
            var c = JSON.parse(localStorage.getItem(cleCache));
            if (c && Date.now() - c.t < 600000 && typeof c.va == "number") return Promise.resolve(c.va);
        } catch (e) {}

        function extraireVA(html) {
            var doc = new DOMParser().parseFromString(html, "text/html");
            var lignes = doc.querySelectorAll(".ligneAmelioration");
            for (var i = 0; i < lignes.length; i++) {
                var txt = (lignes[i].textContent || "").toLowerCase();
                if (txt.indexOf("vitesse d'attaque") >= 0 || txt.indexOf("vitesse d’attaque") >= 0 || txt.indexOf("vitesse attaque") >= 0) {
                    var nivEl = lignes[i].querySelector(".niveau_amelioration");
                    var m = nivEl && nivEl.textContent.match(/(\d+)/);
                    if (m) return parseInt(m[1], 10);
                    var m2 = lignes[i].textContent.match(/niveau\s*(\d+)/i);
                    if (m2) return parseInt(m2[1], 10);
                }
            }
            return null;
        }

        function sauverVA(va) {
            try { localStorage.setItem(cleCache, JSON.stringify({ t: Date.now(), va: va })); } catch (e) {}
            return va;
        }

        return lireNiveaux().then(function (niv) {
            if (niv && niv.rech && typeof niv.rech[6] == "number" && niv.rech[6] > 0) {
                return sauverVA(niv.rech[6]);
            }
            return fetch(location.origin + "/laboratoire.php", { credentials: "same-origin" })
                .then(function (r) { return r.text(); })
                .then(function (html) {
                    var vaLab = extraireVA(html);
                    if (typeof vaLab == "number") return sauverVA(vaLab);
                    return fetch(location.origin + "/construction.php", { credentials: "same-origin" })
                        .then(function (r2) { return r2.text(); })
                        .then(function (html2) {
                            var vaCon = extraireVA(html2);
                            if (typeof vaCon == "number") return sauverVA(vaCon);
                            return (niv && niv.rech && niv.rech[6]) || 0;
                        });
                });
        }).catch(function () { return 0; });
    }

    function construireMultifloodChasseurs(donnees) {
        if (!actif() || document.getElementById("fz_multifloodChasseurs")) return;
        var table = document.getElementById("tabMembresAlliance");
        var tdcEl = document.getElementById("quantite_tdc");
        if (!table || !tdcEl) return;

        var monTerrainInit = nombre(tdcEl.textContent);
        var classement = classer(donnees, MOI);
        var membresMap = extraireMembresTableauMultiflood();

        var candidatsBruts = [];
        Object.keys(membresMap).forEach(function (cle) {
            if (cle === MOI.toLowerCase()) return;
            var estRouge = !!classement.rouge[cle];
            var estVert = !!classement.vert[cle];
            if (!estRouge && !estVert) return;
            var m = membresMap[cle];
            if (!m.terrain) return;
            if (!attaqueAutorisee(monTerrainInit, m.terrain)) return;
            candidatsBruts.push({
                cle: cle,
                pseudo: m.pseudo,
                type: estRouge ? "rouge" : "vert",
                labelType: estRouge ? "Rouge (Retour)" : "Vert (À flooder)",
                rang: classement.rangs[cle] || null,
                terrain: m.terrain,
                idAttaque: m.idAttaque,
                profil: null,
                trajetSec: 999999
            });
        });

        var box = document.createElement("fieldset");
        box.id = "fz_multifloodChasseurs";
        box.style.cssText = "margin-bottom:14px;padding:10px;border:1px solid #888;border-radius:4px;font:12px/1.4 Arial,sans-serif;";
        box.innerHTML =
            '<legend><span class="titre">Multiflood Chasseurs à portée</span></legend>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px;">' +
                '<label>Mon TdC : <input type="number" id="fz_mf_tdc" min="0" step="1" value="' + monTerrainInit + '" style="width:95px;"></label>' +
                '<label>Vitesse attaque : <input type="number" id="fz_mf_va" min="0" step="1" value="0" style="width:60px;"></label>' +
                '<button type="button" id="fz_mf_refreshVa" class="fz_btn fz_info" style="padding:3px 8px;font-size:11px;" title="Relire la vitesse d\'attaque">↻ VA</button>' +
                '<label>Méthode : <select id="fz_mf_methode">' +
                    NOMS_METHODE.map(function (n, idx) {
                        return '<option value="' + idx + '"' + (idx == METHODE_FLOOD_DEFAUT ? ' selected' : '') + '>' + n + '</option>';
                    }).join("") +
                '</select></label>' +
                '<button type="button" id="fz_mf_toutDecocher" class="fz_btn fz_ko" style="padding:3px 10px;font-size:11px;">Tout décocher</button>' +
            '</div>' +
            '<div id="fz_mf_liste" style="max-height:260px;overflow:auto;border:1px solid #ccc;padding:6px;background:rgba(255,255,255,0.6);">Chargement des distances et de la vitesse d\'attaque...</div>' +
            '<div style="margin-top:8px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;">' +
                '<button type="button" id="fz_mf_lancer" class="fz_btn fz_ok" style="padding:5px 16px;font-size:12px;">Lancer le multiflood</button>' +
                '<button type="button" id="fz_mf_reprendre" class="fz_btn fz_info" style="padding:5px 14px;font-size:12px;display:none;">Reprendre</button>' +
                '<button type="button" id="fz_mf_recap_btn" class="fz_btn fz_info" style="padding:5px 12px;font-size:12px;display:none;">Récapitulatif</button>' +
                '<span id="fz_mf_statut" style="font-weight:bold;"></span>' +
            '</div>';

        table.parentNode.insertBefore(box, table);

        var etatSelection = {};
        candidatsBruts.forEach(function (c) { etatSelection[c.cle] = true; });
        var moiPosCache = null;

        function recalculerTrajets() {
            var vaInput = document.getElementById("fz_mf_va");
            var vaCourante = vaInput ? Math.max(0, parseInt(vaInput.value, 10) || 0) : 0;
            if (!moiPosCache) return;
            candidatsBruts.forEach(function (c) {
                if (c.profil) {
                    c.trajetSec = tempsTrajet(vaCourante, moiPosCache, c.profil);
                }
            });
        }

        function rendreListe() {
            var listeEl = document.getElementById("fz_mf_liste");
            var tdcCourant = Math.max(0, nombre(document.getElementById("fz_mf_tdc").value));
            var methCourante = parseInt(document.getElementById("fz_mf_methode").value, 10) || 0;
            if (!listeEl) return;

            recalculerTrajets();

            if (!candidatsBruts.length) {
                listeEl.innerHTML = "Aucun chasseur vert ou rouge à portée actuellement.";
                return;
            }

            var selectionActive = candidatsBruts.filter(function (c) { return !!etatSelection[c.cle]; });
            var sim = evaluerSequenceMultiflood(selectionActive, tdcCourant, methCourante);

            var html = '<table style="width:100%;border-collapse:collapse;">' +
                '<tr style="font-weight:bold;border-bottom:1px solid #999;">' +
                    '<td style="width:26px;">Sel.</td>' +
                    '<td>Chasseur</td>' +
                    '<td>Statut</td>' +
                    '<td>Terrain</td>' +
                    '<td>Trajet</td>' +
                    '<td>Portée séquentielle</td>' +
                '</tr>';

            var triees = candidatsBruts.slice().sort(function (a, b) { return a.trajetSec - b.trajetSec; });
            triees.forEach(function (c) {
                var coche = !!etatSelection[c.cle];
                var infoSeq = sim.etats[c.cle];
                var bloqueeParSequence = coche && infoSeq && !infoSeq.valide;
                var bg = c.type === "rouge" ? COULEUR_ROUGE : COULEUR_VERT;
                var trajetTxt = (c.trajetSec < 999999) ? dureeCourte(c.trajetSec) : "?";
                var porteeTxt = !coche
                    ? '<span style="color:#666;">Non sélectionné</span>'
                    : (infoSeq && infoSeq.valide
                        ? '<span style="color:#2e6f2e;font-weight:bold;">✓ ' + infoSeq.raison + '</span>'
                        : '<span style="color:#b31212;font-weight:bold;">⚠ ' + (infoSeq ? infoSeq.raison : "Hors de portée") + '</span>');

                html += '<tr style="background:' + bg + ';border-bottom:1px solid rgba(0,0,0,0.08);">' +
                    '<td><input type="checkbox" class="fz_mf_chk" data-cle="' + c.cle + '"' + (coche ? ' checked' : '') + '></td>' +
                    '<td><strong>' + (c.rang ? ("[" + c.rang + "] ") : "") + c.pseudo + '</strong></td>' +
                    '<td>' + c.labelType + '</td>' +
                    '<td>' + formater(c.terrain) + '</td>' +
                    '<td>' + trajetTxt + '</td>' +
                    '<td style="' + (bloqueeParSequence ? 'background:rgba(255,255,255,0.85);' : '') + '">' + porteeTxt + '</td>' +
                '</tr>';
            });

            html += "</table>";
            listeEl.innerHTML = html;

            Array.prototype.forEach.call(listeEl.querySelectorAll(".fz_mf_chk"), function (chk) {
                chk.addEventListener("change", function () {
                    var k = chk.getAttribute("data-cle");
                    etatSelection[k] = chk.checked;
                    rendreListe();
                });
            });
        }

        function chargerDonneesEtTrajets(forceRefreshVa) {
            if (forceRefreshVa) {
                try { localStorage.removeItem("fz_chasseurs_va"); } catch (e) {}
                try { localStorage.removeItem("fz_chasseurs_niveaux"); } catch (e) {}
            }
            Promise.all([
                lireVitesseAttaqueMultiflood(),
                lireMaPosition().catch(function () { return null; })
            ]).then(function (res) {
                var vaVal = (typeof res[0] == "number") ? res[0] : 0;
                var vaInput = document.getElementById("fz_mf_va");
                if (vaInput) vaInput.value = vaVal;
                moiPosCache = res[1];

                if (!moiPosCache) return;
                return Promise.all(candidatsBruts.map(function (c) {
                    if (c.profil) {
                        c.trajetSec = tempsTrajet(vaVal, moiPosCache, c.profil);
                        return Promise.resolve();
                    }
                    return lireProfil(c.pseudo).then(function (p) {
                        c.profil = p;
                        if (p.terrain) c.terrain = p.terrain;
                        if (!c.idAttaque && p.id) c.idAttaque = p.id;
                        c.trajetSec = tempsTrajet(vaVal, moiPosCache, p);
                    }).catch(function () {});
                }));
            }).catch(function () {}).then(function () {
                rendreListe();
            });
        }

        chargerDonneesEtTrajets(false);

        document.getElementById("fz_mf_refreshVa").addEventListener("click", function () {
            chargerDonneesEtTrajets(true);
        });
        document.getElementById("fz_mf_va").addEventListener("input", rendreListe);
        document.getElementById("fz_mf_va").addEventListener("change", rendreListe);
        document.getElementById("fz_mf_tdc").addEventListener("input", rendreListe);
        document.getElementById("fz_mf_methode").addEventListener("change", rendreListe);

        

        document.getElementById("fz_mf_toutDecocher").addEventListener("click", function () {
            candidatsBruts.forEach(function (c) { etatSelection[c.cle] = false; });
            rendreListe();
        });



        function lireFormulaireAttaqueMultiflood(idAttaque) {
            return fetch(location.origin + "/ennemie.php?Attaquer=" + encodeURIComponent(idAttaque), {
                credentials: "same-origin"
            }).then(function (r) { return r.text(); }).then(function (html) {
                var doc = new DOMParser().parseFromString(html, "text/html");
                var jetons = doc.querySelectorAll("#t");
                var jeton = jetons[jetons.length - 1];
                var dispo = ORDRE_POST.map(function (postIdx) {
                    var el = doc.getElementById("unite" + postIdx);
                    return el ? Math.max(0, nombre(el.value)) : 0;
                });
                var centreTxt = (doc.getElementById("centre") || doc.body).textContent || "";
                var enRoute = centreTxt.split(/- Vous allez attaquer|- Des renforts arrivent/g).length;
                return {
                    tokenName: jeton ? jeton.getAttribute("name") : null,
                    tokenVal: jeton ? jeton.getAttribute("value") : null,
                    dispo: dispo,
                    enRoute: enRoute
                };
            });
        }

        document.getElementById("fz_mf_lancer").addEventListener("click", function () {
            var statutEl = document.getElementById("fz_mf_statut");
            var tdcCourant = Math.max(0, nombre(document.getElementById("fz_mf_tdc").value));
            var methCourante = parseInt(document.getElementById("fz_mf_methode").value, 10) || 0;
            var vaCourante = Math.max(0, parseInt((document.getElementById("fz_mf_va") || {}).value, 10) || 0);
            recalculerTrajets();
            var selection = candidatsBruts.filter(function (c) { return !!etatSelection[c.cle]; });
            var sim = evaluerSequenceMultiflood(selection, tdcCourant, methCourante);

            var aEnvoyer = sim.ordonnees.filter(function (c) {
                return sim.etats[c.cle] && sim.etats[c.cle].valide && c.idAttaque;
            });

            var bloques = sim.ordonnees.filter(function (c) {
                return !(sim.etats[c.cle] && sim.etats[c.cle].valide);
            });

            if (bloques.length) {
                bloques.forEach(function (b) { etatSelection[b.cle] = false; });
                rendreListe();
                statutEl.style.color = "#b31212";
                statutEl.textContent = "Cible(s) hors de portée après arrivée précédente décochée(s) : vérifiez avant envoi (" + aEnvoyer.length + " prête(s)).";
                return;
            }

            if (!aEnvoyer.length) {
                statutEl.style.color = "#b31212";
                statutEl.textContent = "Aucune cible valide avec ID d'attaque disponible.";
                return;
            }

            var idxEnvoi = 0;
            var envoyesOk = 0;
            var envoyesKo = 0;
            var logsRecap = [];
            var enPause = false;
            var repriseCallback = null;
            var btnReprendre = document.getElementById("fz_mf_reprendre");
            var btnRecap = document.getElementById("fz_mf_recap_btn");

            function escHtml(str) {
                return String(str || "")
                    .replace(/&/g, "&amp;")
                    .replace(/</g, "&lt;")
                    .replace(/>/g, "&gt;")
                    .replace(/"/g, "&quot;");
            }

            function ouvrirFenetreRecap() {
                var existante = document.getElementById("fz_mf_recap_modal");
                if (existante) existante.remove();

                var okItems = logsRecap.filter(function (x) { return x.statut === "ok"; });
                var koItems = logsRecap.filter(function (x) { return x.statut === "ko"; });

                var overlay = document.createElement("div");
                overlay.id = "fz_mf_recap_modal";
                overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;padding:12px;font:13px/1.45 Arial,sans-serif;";

                var modal = document.createElement("div");
                modal.style.cssText = "background:#fff;color:#222;max-width:640px;width:100%;max-height:85vh;overflow:auto;border-radius:6px;padding:16px;box-shadow:0 8px 30px rgba(0,0,0,0.35);";

                var rowsHtml = logsRecap.map(function (item) {
                    var estOk = item.statut === "ok";
                    var bgRow = estOk ? "rgba(60,180,75,0.16)" : "rgba(220,60,60,0.16)";
                    var badge = estOk
                        ? '<span style="color:#1f6f26;font-weight:bold;">✓ Succès</span>'
                        : '<span style="color:#b31212;font-weight:bold;">✗ Échec</span>';
                    return '<tr style="background:' + bgRow + ';border-bottom:1px solid #ddd;">' +
                        '<td style="padding:6px 8px;">' + badge + '</td>' +
                        '<td style="padding:6px 8px;font-weight:bold;">' + escHtml(item.pseudo) + '</td>' +
                        '<td style="padding:6px 8px;">' + escHtml(item.detail) + '</td>' +
                    '</tr>';
                }).join("");

                modal.innerHTML =
                    '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #ccc;padding-bottom:8px;margin-bottom:10px;">' +
                        '<h3 style="margin:0;font-size:16px;">Récapitulatif Multiflood (' + okItems.length + ' succès / ' + koItems.length + ' échec(s))</h3>' +
                        '<button type="button" id="fz_mf_recap_close" class="fz_btn fz_ko" style="padding:4px 10px;font-size:12px;">Fermer</button>' +
                    '</div>' +
                    '<div style="margin-bottom:10px;display:flex;gap:12px;flex-wrap:wrap;">' +
                        '<span style="color:#1f6f26;font-weight:bold;">Envois réussis : ' + okItems.length + '</span>' +
                        '<span style="color:#b31212;font-weight:bold;">Échecs : ' + koItems.length + '</span>' +
                    '</div>' +
                    '<table style="width:100%;border-collapse:collapse;">' +
                        '<tr style="background:#f2f2f2;font-weight:bold;border-bottom:2px solid #bbb;">' +
                            '<td style="padding:6px 8px;">État</td>' +
                            '<td style="padding:6px 8px;">Cible</td>' +
                            '<td style="padding:6px 8px;">Détail</td>' +
                        '</tr>' +
                        (rowsHtml || '<tr><td colspan="3" style="padding:10px;text-align:center;">Aucune donnée enregistrée.</td></tr>') +
                    '</table>';

                overlay.appendChild(modal);
                document.body.appendChild(overlay);

                document.getElementById("fz_mf_recap_close").onclick = function () { overlay.remove(); };
                overlay.addEventListener("click", function (ev) {
                    if (ev.target === overlay) overlay.remove();
                });
            }

            if (btnRecap) {
                btnRecap.style.display = "none";
                btnRecap.onclick = ouvrirFenetreRecap;
            }

            function mettreEnPause(message, cb) {
                enPause = true;
                repriseCallback = cb;
                statutEl.style.color = "#b31212";
                statutEl.textContent = message + " (EN PAUSE — cliquez sur Reprendre)";
                if (btnReprendre) btnReprendre.style.display = "";
                if (btnRecap && logsRecap.length) btnRecap.style.display = "";
            }

            if (btnReprendre) {
                btnReprendre.style.display = "none";
                btnReprendre.onclick = function () {
                    if (!enPause) return;
                    enPause = false;
                    btnReprendre.style.display = "none";
                    var nextCb = repriseCallback;
                    repriseCallback = null;
                    if (typeof nextCb === "function") nextCb();
                };
            }

            function envoyerSuivant() {
                if (enPause) return;
                if (idxEnvoi >= aEnvoyer.length) {
                    if (btnReprendre) btnReprendre.style.display = "none";
                    if (btnRecap && logsRecap.length) btnRecap.style.display = "";
                    statutEl.style.color = envoyesKo ? "#b31212" : "#2e6f2e";
                    statutEl.textContent = "Multiflood terminé : " + envoyesOk + " envoyé(s), " + envoyesKo + " échec(s).";
                    ouvrirFenetreRecap();
                    return;
                }
                var cible = aEnvoyer[idxEnvoi++];
                statutEl.style.color = "#2e6f2e";
                statutEl.textContent = "Préparation " + idxEnvoi + "/" + aEnvoyer.length + " : " + cible.pseudo + "...";

                lireFormulaireAttaqueMultiflood(cible.idAttaque).then(function (infoForm) {
                    var baseUnites = infoForm.dispo.slice();

                    var totalDispo = sommeUnites(baseUnites);
                    if (!totalDispo) {
                        envoyesKo++;
                        logsRecap.push({
                            statut: "ko",
                            pseudo: cible.pseudo,
                            detail: "Aucune unité disponible"
                        });
                        statutEl.style.color = "#b31212";
                        statutEl.textContent = "Aucune unité disponible pour " + cible.pseudo + " (" + (idxEnvoi) + "/" + aEnvoyer.length + ").";
                        setTimeout(envoyerSuivant, 600);
                        return;
                    }

                    var nbVaguesMax = Math.max(1, vaCourante + 2 - infoForm.enRoute);
                    var prises = [];
                    var resteTroupes = totalDispo;
                    var curA = tdcCourant;
                    var curB = cible.terrain;

                    if (methCourante == 1) {
                        while (curA < Math.floor(curB * 1.4) && prises.length < nbVaguesMax && resteTroupes > 0 && attaqueAutorisee(curA, curB)) {
                            var pOpt = Math.min(resteTroupes, Math.floor(curB * 0.2));
                            if (pOpt <= 0) break;
                            prises.push(pOpt);
                            resteTroupes -= pOpt;
                            curA += pOpt;
                            curB = Math.max(0, curB - pOpt);
                        }
                        if (resteTroupes > 0 && prises.length < nbVaguesMax - 1 && attaqueAutorisee(curA, curB)) {
                            var limite = Math.floor((curB * 2 - curA) / 3) - 1;
                            var pLim = (limite > 0 && resteTroupes >= limite) ? limite : resteTroupes;
                            pLim = Math.min(resteTroupes, pLim);
                            if (pLim > 0) {
                                prises.push(pLim);
                                resteTroupes -= pLim;
                                var gainLim = Math.min(pLim, Math.floor(curB * 0.2));
                                curA += gainLim;
                                curB = Math.max(0, curB - gainLim);
                            }
                        }
                        if (resteTroupes > 0 && prises.length < nbVaguesMax && attaqueAutorisee(curA, curB)) {
                            var pLast = Math.min(resteTroupes, Math.floor(curB * 0.2));
                            if (pLast > 0) {
                                prises.push(pLast);
                                resteTroupes -= pLast;
                                curA += pLast;
                                curB = Math.max(0, curB - pLast);
                            }
                        }
                    } else if (methCourante == 2) {
                        var part = Math.max(1, Math.floor(totalDispo / nbVaguesMax));
                        for (var v = 0; v < nbVaguesMax && resteTroupes > 0 && attaqueAutorisee(curA, curB); v++) {
                            var cap = Math.floor(curB * 0.2);
                            var pVal = Math.min(resteTroupes, part, cap);
                            if (pVal <= 0) break;
                            prises.push(pVal);
                            resteTroupes -= pVal;
                            curA += pVal;
                            curB = Math.max(0, curB - pVal);
                        }
                    } else {
                        for (var v2 = 0; v2 < nbVaguesMax && resteTroupes > 0 && attaqueAutorisee(curA, curB); v2++) {
                            var pm = Math.min(resteTroupes, Math.floor(curB * 0.2));
                            if (pm <= 0) break;
                            prises.push(pm);
                            resteTroupes -= pm;
                            curA += pm;
                            curB = Math.max(0, curB - pm);
                        }
                    }

                    if (!prises.length) {
                        envoyesKo++;
                        logsRecap.push({
                            statut: "ko",
                            pseudo: cible.pseudo,
                            detail: "Cible hors de portée lors de l'envoi"
                        });
                        statutEl.style.color = "#b31212";
                        statutEl.textContent = "Cible hors de portée lors de l'envoi : " + cible.pseudo + ".";
                        setTimeout(envoyerSuivant, 600);
                        return;
                    }

                    var rep = repartirFlood(baseUnites, prises);
                    var vagueIndex = 0;

                    var totalCibleEnvoyees = rep.reduce(function (acc, vag) { return acc + sommeUnites(vag); }, 0);
                    var typesUtilises = [];
                    var vuType = {};
                    rep.forEach(function (vag) {
                        vag.forEach(function (q, idxU) {
                            if (q > 0 && !vuType[idxU]) {
                                vuType[idxU] = true;
                                typesUtilises.push(NOMS_UNITE[idxU] || ("Unité " + (idxU + 1)));
                            }
                        });
                    });
                    var plageUnites = typesUtilises.length
                        ? (" [" + typesUtilises.join(", ") + "]")
                        : "";

                    var cibleEchecs = 0;
                    var cibleReponses = [];

                    function envoyerVague() {
                        if (vagueIndex >= rep.length) {
                            if (cibleEchecs > 0) {
                                envoyesKo++;
                                var detailKo = cibleEchecs + " vague(s) refusée(s) : " + cibleReponses.join(" | ");
                                logsRecap.push({
                                    statut: "ko",
                                    pseudo: cible.pseudo,
                                    detail: detailKo
                                });
                                mettreEnPause(
                                    "ÉCHEC sur " + cible.pseudo + " (" + detailKo + ") [" + idxEnvoi + "/" + aEnvoyer.length + "]",
                                    envoyerSuivant
                                );
                                return;
                            } else {
                                envoyesOk++;
                                var detailOk = formater(totalCibleEnvoyees) + " unité(s)" + plageUnites + " (" + rep.length + " vague(s))";
                                logsRecap.push({
                                    statut: "ok",
                                    pseudo: cible.pseudo,
                                    detail: detailOk
                                });
                                statutEl.style.color = "#2e6f2e";
                                statutEl.textContent = "Envoyé sur " + cible.pseudo + " : " + detailOk + " (" + idxEnvoi + "/" + aEnvoyer.length + ").";
                            }
                            setTimeout(envoyerSuivant, 1600);
                            return;
                        }
                        var troupeVague = rep[vagueIndex++];
                        if (!sommeUnites(troupeVague)) {
                            envoyerVague();
                            return;
                        }
                        var p = new URLSearchParams();
                        if (infoForm.tokenName && infoForm.tokenVal) {
                            p.set(infoForm.tokenName, infoForm.tokenVal);
                        }
                        p.set("ChoixArmee", "1");
                        p.set("lieu", "1");
                        p.set("pseudoCible", cible.pseudo);
                        ORDRE_POST.forEach(function (postIdx, j) {
                            p.set("unite" + postIdx, troupeVague[j] || 0);
                        });

                        fetch(location.origin + "/ennemie.php?Attaquer=" + encodeURIComponent(cible.idAttaque), {
                            method: "POST",
                            credentials: "same-origin",
                            headers: { "Content-Type": "application/x-www-form-urlencoded" },
                            body: p.toString()
                        }).then(function (r) { return r.text(); }).then(function (html) {
                            var doc = new DOMParser().parseFromString(html, "text/html");
                            var cs = doc.querySelectorAll("center");
                            var txtCentre = cs.length ? cs[cs.length - 1].textContent.replace(/\s+/g, " ").trim() : "";
                            var ok = txtCentre.indexOf("Vos troupes sont en marche") >= 0;
                            if (!ok) {
                                cibleEchecs++;
                                cibleReponses.push(txtCentre.slice(0, 90) || "réponse inattendue");
                            }
                        }).catch(function () {
                            cibleEchecs++;
                            cibleReponses.push("erreur réseau");
                        }).then(function () {
                            setTimeout(envoyerVague, 1600);
                        });
                    }

                    envoyerVague();
                }).catch(function () {
                    envoyesKo++;
                    logsRecap.push({
                        statut: "ko",
                        pseudo: cible.pseudo,
                        detail: "Impossible de lire le formulaire d'attaque"
                    });
                    setTimeout(envoyerSuivant, 900);
                });
            }

            envoyerSuivant();
        });
    }
    /* ==================== FIN BLOC MULTIFLOOD CHASSEURS (EXTRACTION FACILE) ==================== */

    function planifier(){ clearTimeout(tColor); tColor = setTimeout(function(){ ajouterEpees(); colorier(); }, 150); }
    function demarrer(){
        ajouterEpees();
        if (!actif () || donnees) { planifier(); return; }
        lireSujet().then(function(r){ donnees = r; colorier(); }, function(e){
            var msg = e === "acces" ? "acces refuse au sujet (verifiez ID_SUJET)"
                    : e === "vide" ? "aucune ligne 'pseudo : N cm² le jj/mm/aa' trouvee dans le sujet"
                    : "erreur reseau";
            console.error("Chasseurs :", msg, e);
            alert("Chasseurs : " + msg);
        });
    }
    new MutationObserver(planifier).observe(document.body, {childList: true, subtree: true});
    window.addEventListener("hashchange", demarrer);
    demarrer();
});
