/* ════════════════════════════════════════════════════════════════════════════
   MODULE 3/10 · BARRE-OUTILS — Barre d'outils chat & messagerie
   ════════════════════════════════════════════════════════════════════════════ */
lancer('BARRE-OUTILS', function () {
    "use strict";

    const SELECTEUR_CHAMPS = "#message, #message_envoi, textarea[id^='champ_reponse_']";

    function compteDejaEquipe() {
        const plus = document.querySelector("#menuComptePlus a.boutonStatJoueur");
        return !!(plus && plus.textContent.trim() === "Stat");
    }
    const outiiilActif = () => !!document.querySelector("#o_msgB, [id^='o_colorMess'], #o_toolbarOutiiil");

    const ICONES = "images/BBCode/";
    const COULEUR_DEFAUT = "#cc0000";

    function inserer(champ, texte, curseurDans) {
        champ.focus();
        const debut = champ.selectionStart;
        let fait = false;
        try { fait = document.execCommand("insertText", false, texte); } catch (e) {}
        if (!fait) {
            champ.setRangeText(texte, debut, champ.selectionEnd, "end");
            champ.dispatchEvent(new Event("input", {bubbles: true}));
        }
        if (curseurDans !== undefined) champ.setSelectionRange(debut + curseurDans, debut + curseurDans);
    }
    function selection(champ) { return champ.value.slice(champ.selectionStart, champ.selectionEnd); }

    function envelopper(champ, ouvrante, fermante) {
        const sel = selection(champ);
        inserer(champ, ouvrante + sel + fermante, sel ? undefined : ouvrante.length);
    }
    function avecSaisie(champ, ouvrante, fermante, question) {
        let sel = selection(champ);
        if (!sel) {
            sel = (prompt(question) || "").trim();
            if (!sel) return;
        }
        inserer(champ, ouvrante + sel + fermante);
    }
    function lien(champ) {
        const sel = selection(champ);
        const url = (prompt("Adresse du lien :") || "").trim();
        if (!url) return;
        inserer(champ, "[url=" + url + "]" + (sel || url) + "[/url]");
    }
    function miseEnForme(champ, type) {
        switch (type) {
            case "gras": return envelopper(champ, "[b]", "[/b]");
            case "italic": return envelopper(champ, "[i]", "[/i]");
            case "souligne": return envelopper(champ, "[u]", "[/u]");
            case "img": return avecSaisie(champ, "[img]", "[/img]", "Adresse de l'image :");
            case "url": return lien(champ);
            case "player": return avecSaisie(champ, "[player]", "[/player]", "Pseudo du joueur :");
            case "ally": return avecSaisie(champ, "[ally]", "[/ally]", "Tag de l'alliance :");
            case "quote": return envelopper(champ, "[quote]", "[/quote]");
            case "center": return envelopper(champ, "[center]", "[/center]");
        }
    }

    /* ---- Bouton « Premier post », à droite de « Répondre » (forum d'alliance) ---- */
    const ID_PREMIER_POST = "fz-premier-post-fleche";
    const surAlliance = /\/alliance\.php$/i.test(location.pathname);
    const visible = (el) => el.getClientRects().length > 0;

    function remonterPremierPost() {
        const forum = document.getElementById("forum");
        if (!forum) return;
        const premier = [...forum.querySelectorAll("[id^='editTopic'], [id^='editMessage']")]
            .find((el) => visible(el) && el.textContent.trim());
        (premier || forum.querySelector(":scope > h2") || forum).scrollIntoView({behavior: "smooth", block: "start"});
    }
    function boutonPremierPost() {
        const b = document.createElement("div");
        b.id = ID_PREMIER_POST;
        b.className = "fz-premier";
        b.title = "Remonter au premier post";
        b.innerHTML = '<span class="fz-pp-pointe"><img src="images/bouton/nouveau_sujet_droite.png" alt="">'
            + '<svg width="14" height="24" viewBox="0 0 16 26" aria-hidden="true"><path d="M8 2L14 9.5H10.5V22.5H5.5V9.5H2Z" fill="#2563eb" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg></span>'
            + '<span class="fz-pp-texte">Premier post</span>'
            + '<img src="images/bouton/nouveau_sujet_droite.png" alt="">';
        b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); remonterPremierPost(); });
        return b;
    }
    function placerPremierPost() {
        if (!surAlliance) return;
        const repondre = [...document.querySelectorAll("#forum div[onclick*='xajax_repondre']")].filter(visible).pop();
        const existant = document.getElementById(ID_PREMIER_POST);
        if (!repondre) { existant?.remove(); return; }
        if (existant && repondre.nextElementSibling === existant) return;
        existant?.remove();
        repondre.insertAdjacentElement("afterend", boutonPremierPost());
    }

    const style = document.createElement("style");
    style.textContent = `
        .fz-premier{display:inline-flex;align-items:center;height:23px;margin-left:105px;vertical-align:top;white-space:nowrap;cursor:pointer;user-select:none}
        .fz-premier:hover{filter:brightness(1.06)}
        .fz-premier img{display:block;height:23px;width:auto}
        .fz-premier .fz-pp-pointe{position:relative;display:inline-flex;height:23px}
        .fz-premier .fz-pp-pointe img{transform:scaleX(-1)}
        .fz-premier svg{position:absolute;left:65%;top:50%;transform:translate(-50%,-62%);overflow:visible;pointer-events:none}
        .fz-premier .fz-pp-texte{height:23px;line-height:23px;padding:0 2px 0 4px;background:url(images/bouton/nouveau_sujet_milieu.png) repeat-x center}
        .fz-barre{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:3px 0;text-align:left}
        .fz-barre .fz-b{all:unset;box-sizing:border-box;cursor:pointer;min-width:24px;height:24px;padding:0 4px;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;color:#30200d;font:700 14px Arial,sans-serif}
        .fz-barre .fz-b:hover{background:rgba(0,0,0,.15)}
        .fz-barre .fz-b img{height:16px;vertical-align:middle}
        .fz-barre .fz-i{font-style:italic;font-family:Georgia,serif}
        .fz-barre .fz-u{text-decoration:underline}
        .fz-barre input[type=color]{width:26px;height:24px;padding:0;border:0;background:none;cursor:pointer}
    `;
    document.head.appendChild(style);

    function bouton(contenu, titre, action, classe) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "fz-b" + (classe ? " " + classe : "");
        b.title = titre;
        if (typeof contenu === "string") b.textContent = contenu;
        else b.appendChild(contenu);
        b.addEventListener("mousedown", (e) => e.preventDefault());
        b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); action(); });
        return b;
    }
    function icone(fichier, hauteur) {
        const i = document.createElement("img");
        i.src = ICONES + fichier;
        if (hauteur) i.height = hauteur;
        return i;
    }

    const CLE_COULEUR = "fz_barre_couleur", CLE_AUTO = "fz_barre_auto";
    function chatAlliance() {
        const titre = document.querySelector(".titre");
        return !!titre && /alliance/i.test(titre.textContent);
    }
    function installerCouleurAuto(champ, couleurActive) {
        const colorier = () => {
            const c = couleurActive();
            const v = champ.value;
            if (!c || champ.dataset.fzSansCouleur || !v.trim() || /^\[color=/i.test(v.trim())) return;
            champ.value = "[color=" + c + "]" + v + "[/color]";
        };
        champ.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) colorier(); }, true);
        const formulaire = champ.form;
        if (formulaire) {
            formulaire.addEventListener("submit", colorier, true);
            formulaire.addEventListener("click", (e) => {
                if (e.target.closest("input[name='Envoyer'], input[type=submit], button[type=submit]")) colorier();
            }, true);
        }
    }

    function creerBarre(champ) {
        const barre = document.createElement("div");
        barre.className = "fz-barre";

        const couleur = document.createElement("input");
        couleur.type = "color";
        couleur.title = "Couleur du texte";
        try { couleur.value = localStorage.getItem(CLE_COULEUR) || COULEUR_DEFAUT; } catch (e) { couleur.value = COULEUR_DEFAUT; }

        const modeAuto = champ.id === "message" && chatAlliance();
        let auto = null;
        if (modeAuto) {
            auto = document.createElement("label");
            auto.title = "Colorier automatiquement chaque message envoyé";
            auto.style.cssText = "font:12px Arial,sans-serif;color:#30200d;cursor:pointer;white-space:nowrap";
            const coche = document.createElement("input");
            coche.type = "checkbox";
            try { coche.checked = localStorage.getItem(CLE_AUTO) !== "0"; } catch (e) { coche.checked = true; }
            coche.addEventListener("change", () => { try { localStorage.setItem(CLE_AUTO, coche.checked ? "1" : "0"); } catch (e) {} });
            auto.append(coche, " auto");
            auto.coche = coche;
            installerCouleurAuto(champ, () => (auto.coche.checked ? couleur.value : null));
        }
        couleur.addEventListener("change", () => {
            try { localStorage.setItem(CLE_COULEUR, couleur.value); } catch (e) {}
            if (!(auto && auto.coche.checked)) envelopper(champ, "[color=" + couleur.value + "]", "[/color]");
        });

        barre.append(
            couleur,
            ...(auto ? [auto] : []),
            bouton("B", "Gras (Ctrl+B)", () => miseEnForme(champ, "gras")),
            bouton("I", "Italique (Ctrl+I)", () => miseEnForme(champ, "italic"), "fz-i"),
            bouton("U", "Souligné (Ctrl+U)", () => miseEnForme(champ, "souligne"), "fz-u"),
            bouton(icone("picture.png"), "Image", () => miseEnForme(champ, "img")),
            bouton(icone("link.png"), "Lien", () => miseEnForme(champ, "url")),
            bouton(icone("membre.gif", 15), "Pseudo", () => miseEnForme(champ, "player")),
            bouton(icone("groupe.gif", 15), "Alliance", () => miseEnForme(champ, "ally")),
            bouton("\u275D", "Citation", () => miseEnForme(champ, "quote")),
            bouton("\u2261", "Centrer", () => miseEnForme(champ, "center"))
        );
        return barre;
    }

    function raccourcis(champ) {
        champ.addEventListener("keydown", (e) => {
            if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
            const type = {b: "gras", i: "italic", u: "souligne"}[e.key.toLowerCase()];
            if (!type) return;
            e.preventDefault();
            miseEnForme(champ, type);
        });
    }

    function equiper(champ) {
        if (champ.dataset.fzBarre) return;
        champ.dataset.fzBarre = "1";
        champ.parentNode.insertBefore(creerBarre(champ), champ);
        raccourcis(champ);
    }

    function balayer() {
        if (compteDejaEquipe() || outiiilActif()) return;
        document.querySelectorAll(SELECTEUR_CHAMPS).forEach(equiper);
    }

    function actualiser() { balayer(); placerPremierPost(); }

    // Une seule passe toutes les 200 ms au plus, même si la page change sans arrêt (horloge).
    let minuteur = null;
    new MutationObserver(() => { if (!minuteur) minuteur = setTimeout(() => { minuteur = null; actualiser(); }, 200); })
        .observe(document.body, {childList: true, subtree: true});
    actualiser();
}); // fin MODULE 3 · BARRE-OUTILS
