import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const modules = JSON.parse(readFileSync('modules.json', 'utf8'));
if (!Array.isArray(modules) || modules[0] !== '00-base.js') throw new Error('00-base.js doit être le premier module.');
if (new Set(modules).size !== modules.length) throw new Error('Module déclaré deux fois.');

const sources = modules.map((nom) => {
    const source = readFileSync('modules/' + nom, 'utf8');
    if (!source.trim()) throw new Error('Module vide : ' + nom);
    try { new Function(source); } catch (e) { throw new Error(nom + ' : ' + e.message); }
    console.log('Module validé : ' + nom);
    return source;
});

const bundle = sources.join('\n');
const version = bundle.match(/^\/\/\s*@version\s+(\S+)/m)?.[1];
if (!version) throw new Error('Version introuvable.');
try { new Function('"use strict";\n' + bundle); } catch (e) { throw new Error('Bundle invalide : ' + e.message); }

mkdirSync('dist', { recursive: true });
writeFileSync('dist/boite-outils.bundle.js', bundle);
console.log('Bundle ' + version + ' généré (' + modules.length + ' modules)');
