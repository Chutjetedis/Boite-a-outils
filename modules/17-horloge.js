/* ════════════════════════════════════════════════════════════════════════════
   HORLOGE — Sous-fonction du module TABLEAU-BORD
   ════════════════════════════════════════════════════════════════════════════ */
lancer('TABLEAU-BORD', function () {
    "use strict";

const WIDGET_ID = 'fz-horloge-autonome';
    const POPOVER_ID = 'fz-horloge-params';
    const RESHOW_ID = 'fz-horloge-reshow';
    const STORAGE_OFFSET_KEY = 'fz_horloge_offset_ms';
    const STORAGE_HIDDEN_KEY = 'fz_horloge_masquee';
    const PAS_MS = 100;

    function lireOffsetMs() {
        const val = parseInt(localStorage.getItem(STORAGE_OFFSET_KEY) || '0', 10);
        return Number.isFinite(val) ? val : 0;
    }

    function enregistrerOffsetMs(ms) {
        const propre = Number.isFinite(ms) ? Math.trunc(ms) : 0;
        localStorage.setItem(STORAGE_OFFSET_KEY, String(propre));
    }

    function estMasquee() {
        return localStorage.getItem(STORAGE_HIDDEN_KEY) === '1';
    }

    function enregistrerMasquee(masquee) {
        localStorage.setItem(STORAGE_HIDDEN_KEY, masquee ? '1' : '0');
    }

    function formaterHeure(date) {
        const h = String(date.getHours()).padStart(2, '0');
        const m = String(date.getMinutes()).padStart(2, '0');
        const s = String(date.getSeconds()).padStart(2, '0');
        return `${h}:${m}:${s}`;
    }

    function creerEngrenageSvg() {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '12');
        svg.setAttribute('height', '12');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'currentColor');
        svg.style.display = 'block';
        svg.style.pointerEvents = 'none';

        const outer = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        outer.setAttribute(
            'd',
            'M10 2h4v2.35c.78.18 1.51.49 2.16.9l1.66-1.66 2.83 2.83-1.66 1.66c.41.65.72 1.38.9 2.16H22v4h-2.35c-.18.78-.49 1.51-.9 2.16l1.66 1.66-2.83 2.83-1.66-1.66c-.65.41-1.38.72-2.16.9V22h-4v-2.35c-.78-.18-1.51-.49-2.16-.9l-1.66 1.66-2.83-2.83 1.66-1.66a7.96 7.96 0 0 1-.9-2.16H2v-4h2.35c.18-.78.49-1.51.9-2.16L3.69 5.68l2.83-2.83 1.66 1.66c.65-.41 1.38-.72 2.16-.9V2z'
        );

        const hole = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        hole.setAttribute('cx', '12');
        hole.setAttribute('cy', '12');
        hole.setAttribute('r', '3.3');
        hole.setAttribute('fill', '#dfc28a');

        svg.append(outer, hole);
        return svg;
    }

    function creerPopover() {
        const pop = document.createElement('div');
        pop.id = POPOVER_ID;
        pop.style.cssText = [
            'display:none',
            'position:fixed',
            'padding:7px 8px',
            'border:1px solid #88602c',
            'border-radius:3px',
            'background:#f7ebd2',
            'color:#38240e',
            'font:11px/1.3 Arial,sans-serif',
            'box-shadow:0 2px 6px rgba(0,0,0,0.35)',
            'z-index:2147483647',
            'min-width:170px',
            'user-select:none'
        ].join(';');

        const btnMiniStyle = [
            'padding:1px 6px',
            'border:1px solid #88602c',
            'border-radius:2px',
            'background:#dfc28a',
            'color:#38240e',
            'font:bold 10px Arial,sans-serif',
            'cursor:pointer'
        ].join(';');

        const ligneMs = document.createElement('div');
        ligneMs.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:4px;margin-bottom:6px;';

        const labelMs = document.createElement('span');
        labelMs.textContent = 'Décalage (ms) :';
        labelMs.style.fontWeight = 'bold';

        const inputMs = document.createElement('input');
        inputMs.type = 'number';
        inputMs.step = '50';
        inputMs.value = String(lireOffsetMs());
        inputMs.style.cssText = [
            'width:64px',
            'padding:1px 4px',
            'border:1px solid #88602c',
            'border-radius:2px',
            'background:#fffdf7',
            'color:#38240e',
            'font:11px Arial,sans-serif',
            'text-align:right'
        ].join(';');

        ligneMs.append(labelMs, inputMs);

        const ligneRapide = document.createElement('div');
        ligneRapide.style.cssText = 'display:flex;align-items:center;gap:4px;margin-bottom:6px;';

        const btnMoins = document.createElement('button');
        btnMoins.type = 'button';
        btnMoins.textContent = `-${PAS_MS}`;
        btnMoins.style.cssText = btnMiniStyle;

        const btnPlus = document.createElement('button');
        btnPlus.type = 'button';
        btnPlus.textContent = `+${PAS_MS}`;
        btnPlus.style.cssText = btnMiniStyle;

        const btnZero = document.createElement('button');
        btnZero.type = 'button';
        btnZero.textContent = '0 ms';
        btnZero.style.cssText = btnMiniStyle;

        ligneRapide.append(btnMoins, btnPlus, btnZero);

        const ligneMasquer = document.createElement('label');
        ligneMasquer.style.cssText = 'display:flex;align-items:center;gap:5px;cursor:pointer;font-size:11px;';

        const chkMasquer = document.createElement('input');
        chkMasquer.type = 'checkbox';
        chkMasquer.checked = estMasquee();
        chkMasquer.style.margin = '0';
        chkMasquer.style.cursor = 'pointer';

        const txtMasquer = document.createElement('span');
        txtMasquer.textContent = 'Masquer l’horloge';

        ligneMasquer.append(chkMasquer, txtMasquer);
        pop.append(ligneMs, ligneRapide, ligneMasquer);

        function appliquerOffset(nouveauMs) {
            enregistrerOffsetMs(nouveauMs);
            inputMs.value = String(lireOffsetMs());
            majAffichage();
        }

        inputMs.addEventListener('change', () => {
            const parsed = parseInt(inputMs.value, 10);
            appliquerOffset(Number.isFinite(parsed) ? parsed : 0);
        });

        btnMoins.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            appliquerOffset(lireOffsetMs() - PAS_MS);
        });

        btnPlus.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            appliquerOffset(lireOffsetMs() + PAS_MS);
        });

        btnZero.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            appliquerOffset(0);
        });

        chkMasquer.addEventListener('change', () => {
            enregistrerMasquee(chkMasquer.checked);
            pop.style.display = 'none';
            synchroniser();
        });

        pop.addEventListener('click', e => e.stopPropagation());

        return pop;
    }

    function creerBoutonReafficher() {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = RESHOW_ID;
        btn.title = 'Réafficher l’horloge';
        btn.style.cssText = [
            'display:inline-flex',
            'align-items:center',
            'gap:3px',
            'position:fixed',
            'height:18px',
            'padding:0 5px',
            'border:1px solid #88602c',
            'border-radius:3px',
            'background:#dfc28a',
            'color:#38240e',
            'font:bold 10px/16px Arial,sans-serif',
            'cursor:pointer',
            'box-shadow:0 1px 2px rgba(0,0,0,0.35)',
            'z-index:2147483647'
        ].join(';');
        btn.append(creerEngrenageSvg(), document.createTextNode('Horloge'));

        btn.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            enregistrerMasquee(false);
            const pop = document.getElementById(POPOVER_ID);
            const chk = pop?.querySelector('input[type="checkbox"]');
            if (chk) chk.checked = false;
            synchroniser();
        });

        return btn;
    }

    function creerHorloge() {
        const wrap = document.createElement('div');
        wrap.id = WIDGET_ID;
        wrap.style.cssText = [
            'display:inline-flex',
            'align-items:center',
            'gap:4px',
            'position:fixed',
            'height:19px',
            'padding:0 5px',
            'border:1px solid #88602c',
            'border-radius:3px',
            'background:#dfc28a',
            'color:#38240e',
            'font:bold 10px/17px Arial,sans-serif',
            'box-shadow:0 1px 2px rgba(0,0,0,0.35)',
            'user-select:none',
            'z-index:2147483647'
        ].join(';');

        const affichageHeure = document.createElement('span');
        affichageHeure.id = 'fz-horloge-heure';
        affichageHeure.style.cssText = 'font-variant-numeric:tabular-nums;';

        const btnGear = document.createElement('button');
        btnGear.type = 'button';
        btnGear.title = 'Paramètres de l’horloge';
        btnGear.style.cssText = [
            'display:inline-flex',
            'align-items:center',
            'justify-content:center',
            'width:15px',
            'height:15px',
            'padding:0',
            'border:1px solid #88602c',
            'border-radius:2px',
            'background:rgba(255,255,255,0.55)',
            'color:#38240e',
            'cursor:pointer'
        ].join(';');
        btnGear.appendChild(creerEngrenageSvg());

        btnGear.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            const pop = document.getElementById(POPOVER_ID);
            if (!pop) return;
            const visible = pop.style.display === 'block';
            pop.style.display = visible ? 'none' : 'block';
            if (!visible) {
                const inp = pop.querySelector('input[type="number"]');
                const chk = pop.querySelector('input[type="checkbox"]');
                if (inp) inp.value = String(lireOffsetMs());
                if (chk) chk.checked = estMasquee();
                positionnerElements();
            }
        });

        wrap.append(affichageHeure, btnGear);
        return wrap;
    }

    function majAffichage() {
        const elHeure = document.getElementById('fz-horloge-heure');
        if (!elHeure) return;
        const dateAjustee = new Date(Date.now() + lireOffsetMs());
        elHeure.textContent = formaterHeure(dateAjustee);
    }

    function calculerAncrageSousBandeau() {
        const menu = document.getElementById('menu') || document.querySelector('nav, header');
        if (menu) {
            const rect = menu.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0 && rect.bottom > 0) {
                const top = Math.min(window.innerHeight - 26, Math.round(rect.bottom + 4));
                const right = Math.max(8, Math.round(window.innerWidth - rect.right));
                return { top, right };
            }
        }
        return { top: 44, right: 10 };
    }

    function appliquerPosition(el, pos, extraTop = 0) {
        if (!el) return;
        el.style.position = 'fixed';
        el.style.top = `${pos.top + extraTop}px`;
        el.style.right = `${pos.right}px`;
        el.style.left = 'auto';
        if (el.parentElement !== document.body) {
            document.body.appendChild(el);
        }
    }

    function positionnerElements() {
        const pos = calculerAncrageSousBandeau();
        const wrap = document.getElementById(WIDGET_ID);
        const pop = document.getElementById(POPOVER_ID);
        const reshow = document.getElementById(RESHOW_ID);

        if (wrap) appliquerPosition(wrap, pos, 0);
        if (reshow) appliquerPosition(reshow, pos, 0);
        if (pop && pop.style.display === 'block') {
            const h = wrap ? wrap.offsetHeight : 19;
            appliquerPosition(pop, pos, h + 3);
        }
    }

    function synchroniser() {
        if (!document.body) return;

        let wrap = document.getElementById(WIDGET_ID);
        if (!wrap) {
            wrap = creerHorloge();
            document.body.appendChild(wrap);
        }

        let pop = document.getElementById(POPOVER_ID);
        if (!pop) {
            pop = creerPopover();
            document.body.appendChild(pop);
        }

        let reshow = document.getElementById(RESHOW_ID);
        if (!reshow) {
            reshow = creerBoutonReafficher();
            document.body.appendChild(reshow);
        }

        const masquee = estMasquee();
        wrap.style.display = masquee ? 'none' : 'inline-flex';
        reshow.style.display = masquee ? 'inline-flex' : 'none';
        if (masquee) pop.style.display = 'none';

        majAffichage();
        positionnerElements();
    }

    if (!document.body) return;

    document.addEventListener('click', () => {
        const pop = document.getElementById(POPOVER_ID);
        if (pop) pop.style.display = 'none';
    });

    window.addEventListener('resize', positionnerElements);
    window.addEventListener('scroll', positionnerElements, { passive: true });
    setInterval(majAffichage, 250);

    let timer;
    const observer = new MutationObserver(mutations => {
        const uniquementInterne = mutations.every(m => {
            const target = m.target;
            if (!target || !target.closest) return false;
            return Boolean(
                target.closest('#' + WIDGET_ID) ||
                target.closest('#' + POPOVER_ID) ||
                target.closest('#' + RESHOW_ID)
            );
        });
        if (uniquementInterne) return;

        clearTimeout(timer);
        timer = setTimeout(synchroniser, 120);
    });

    observer.observe(document.body, { childList: true, subtree: true });
    synchroniser();

}); // fin MODULE HORLOGE
